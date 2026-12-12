/** B9/B7c 排障：完整复现 e2e 浏览器流程，抓 pageerror 堆栈 + 处罚页渲染文本 */
const { chromium } = require('playwright');
const { getDb } = require('coze-coding-dev-sdk');
const BASE = 'http://localhost:5000';
const TOKEN = process.env.DEBUG_TOKEN || '';

(async () => {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('[pageerror]', String(e).split('\n').slice(0, 6).join(' ⏎ ')));
  page.on('console', (m) => { if (m.type() === 'error') console.log('[console.error]', m.text().slice(0, 160)); });

  await page.goto(`${BASE}/games`, { waitUntil: 'domcontentloaded' });
  await page.evaluate((t) => {
    localStorage.setItem('token', t);
    const u = JSON.parse(localStorage.getItem('user') || '{}');
    u.token = t; u.email = 'game-dev-test@example.com';
    localStorage.setItem('user', JSON.stringify(u));
  }, TOKEN);

  // ===== snake 全流程（死亡→上报→restart→2048 按键）=====
  await page.goto(`${BASE}/games/snake-official-v2/play`, { waitUntil: 'domcontentloaded' });
  const frame = page.frameLocator('iframe[title="游戏运行时"]');
  await frame.locator('#overlay.show').waitFor({ state: 'visible', timeout: 25000 }).catch(() => {});
  console.log('[step] snake 死亡面板出现, report =', await frame.locator('#report').innerText().catch(() => 'N/A'));
  await page.waitForTimeout(2000);
  await frame.locator('#restart').click().catch((e) => console.log('[step] restart fail', String(e).slice(0, 80)));
  console.log('[step] restarted');
  await page.goto(`${BASE}/games/puzzle2048-official/play`, { waitUntil: 'domcontentloaded' });
  await page.locator('button:has-text("开始游戏")').first().click().catch(() => {});
  await page.waitForSelector('iframe[title="游戏运行时"]', { timeout: 15000 });
  const f2 = page.frameLocator('iframe[title="游戏运行时"]');
  await f2.locator('#grid').waitFor({ timeout: 10000 }).catch(() => {});
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(1200);
  console.log('[step] 2048 按键后（观察上方 pageerror）');

  // ===== 处罚页渲染文本 =====
  const db = await getDb();
  await db.execute(`DELETE FROM aegis_punishments WHERE user_id = 37 AND reason LIKE 'e2e-play%'`);
  await db.execute(`INSERT INTO aegis_punishments (user_id, punishment_type, feature_key, reason, source, rule_code, confidence, risk_level, started_at, expires_at, status)
    VALUES (37, 'restrict', 'game_play', 'e2e-play 探针：游玩功能限制（B7）', 'e2e', 'e2e_b7', 1.0, 'medium', NOW(), NOW() + INTERVAL '30 minutes', 'active')`);
  await page.goto(`${BASE}/games/snake-official-v2/play`, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('text=已被禁止游玩', { timeout: 15000 });
  await page.waitForTimeout(2500);
  const bodyText = await page.locator('body').innerText();
  console.log('===== 处罚页全文 =====');
  console.log(bodyText.slice(0, 500));
  await db.execute(`UPDATE aegis_punishments SET status='revoked', revoked_at=NOW() WHERE user_id = 37 AND reason LIKE 'e2e-play%'`);
  console.log('[step] 处罚已 revoke');
  await browser.close();
})().catch((e) => { console.error('ERR:', String(e).slice(0, 300)); process.exit(1); });
