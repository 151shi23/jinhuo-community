/** B3 排障：进 snake play 页，打印游戏 iframe 内 console/pageerror/关键 DOM 状态 */
const { chromium } = require('playwright');
const BASE = 'http://localhost:5000';
const TOKEN = process.env.DEBUG_TOKEN || '';

(async () => {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  page.on('console', (m) => console.log(`[console.${m.type()}]`, m.text().slice(0, 200)));
  page.on('pageerror', (e) => console.log('[pageerror]', String(e).slice(0, 300)));
  page.on('requestfailed', (r) => console.log('[reqfail]', r.url().slice(-70), r.failure()?.errorText));

  await page.goto(`${BASE}/games`, { waitUntil: 'domcontentloaded' });
  await page.evaluate((t) => {
    localStorage.setItem('token', t);
    const u = JSON.parse(localStorage.getItem('user') || '{}');
    u.token = t; u.email = 'game-dev-test@example.com';
    localStorage.setItem('user', JSON.stringify(u));
  }, TOKEN);
  await page.goto(`${BASE}/games/snake-official-v2/play`, { waitUntil: 'domcontentloaded' });
  await page.waitForTimeout(6000);

  const frames = page.frames().map((f) => f.url().slice(0, 90));
  console.log('FRAMES:', JSON.stringify(frames, null, 1));
  const gf = page.frames().find((f) => f.url().includes('/assets/index.html'));
  if (!gf) { console.log('NO GAME FRAME'); await browser.close(); return; }
  const info = await gf.evaluate(() => ({
    readyState: document.readyState,
    hasCv: !!document.getElementById('cv'),
    hasScore: !!document.getElementById('score'),
    hasOver: !!document.getElementById('over'),
    bodyChildren: document.body ? document.body.children.length : -1,
    title: document.title,
    scriptCount: document.scripts.length,
    inlineScriptErr: window.__bootErr || null,
  }));
  console.log('GAME INFO:', JSON.stringify(info));
  await page.waitForTimeout(8000);
  const info2 = await gf.evaluate(() => ({
    score: document.getElementById('score')?.textContent,
    cvW: document.getElementById('cv')?.width,
    cvH: document.getElementById('cv')?.height,
    overVisible: document.getElementById('over')?.style?.display,
    report2: document.getElementById('report2')?.textContent,
  }));
  console.log('GAME INFO2:', JSON.stringify(info2));
  await browser.close();
})().catch((e) => { console.error('ERR:', String(e).slice(0, 300)); process.exit(1); });
