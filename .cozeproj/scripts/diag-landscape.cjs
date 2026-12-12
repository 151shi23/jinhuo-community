/* 横屏布局诊断：844x390 视口（手机横屏），检查主菜单/竞速/社区按钮位置与可视性 */
const fs = require('fs');
const { chromium } = require('playwright');

const BASE = 'http://localhost:5000';
const RUN = 'jiling-run';
const EMAIL = 'game-dev-test@example.com';
const PASS = (process.env.E2E_PASSWORD || '');
const SHOT_DIR = '/tmp/diag-shots-ls';
fs.mkdirSync(SHOT_DIR, { recursive: true });

async function loginJson() {
  const r = await fetch(BASE + '/api/auth/login-password', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'sec-fetch-site': 'same-origin' },
    body: JSON.stringify({ email: EMAIL, password: PASS }),
  });
  const j = await r.json();
  return (j.user && j.user.token) || j.token;
}
function ok(name, cond, detail) {
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (detail ? '  | ' + String(detail).slice(0, 200) : ''));
}

(async () => {
  const tok = await loginJson();
  const browser = await chromium.launch({ executablePath: '/root/.cache/ms-playwright/chromium-1161/chrome-linux/chrome' });
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }); // 横屏
  await ctx.addInitScript((t) => {
    window.localStorage.setItem('user', JSON.stringify({ id: 37, email: 'game-dev-test@example.com', nickname: 'diag', token: t }));
    window.localStorage.setItem('token', t);
  }, tok);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('PE: ' + String(e && e.message).slice(0, 100) + ' @ ' + String(e && e.stack || '').split('\n')[1].trim().slice(0, 120)));

  await page.goto(BASE + '/games/' + RUN + '/play', { waitUntil: 'commit', timeout: 60000 });
  const frame = await (async () => { for (let i = 0; i < 60; i++) { await page.waitForTimeout(1000); const f = page.frames().find(x => x !== page.mainFrame()); if (f) return f; } return null; })();
  let st = null;
  for (let i = 0; i < 60; i++) {
    await page.waitForTimeout(1000);
    try { st = await frame.evaluate(() => window.__jilingState && window.__jilingState()); } catch (e) { st = null; }
    if (st && st.state === 'menu') break;
  }
  ok('横屏启动到 menu', !!st && st.state === 'menu', JSON.stringify(st));

  const geo = await frame.evaluate(() => {
    const cv = document.getElementById('game');
    const r = cv.getBoundingClientRect();
    return { left: r.left, top: r.top, width: r.width, height: r.height, lw: cv.width, lh: cv.height };
  });
  const iframeOff = await page.evaluate(() => { const f = document.querySelector('iframe'); const r = f ? f.getBoundingClientRect() : { left: 0, top: 0 }; return { left: r.left, top: r.top }; });
  console.log('iframe偏移:', JSON.stringify(iframeOff), 'canvas几何:', JSON.stringify(geo), '逻辑宽 W=', geo.lw);
  const sx = (lx) => Math.round(iframeOff.left + geo.left + lx * geo.width / geo.lw);
  const sy = (ly) => Math.round(iframeOff.top + geo.top + ly * geo.height / geo.lh);

  async function tapBtn(b) {
    const x = sx(b.x + b.w / 2), y = sy(b.y + b.h / 2);
    await page.touchscreen.tap(x, y).catch(() => page.mouse.click(x, y));
    await page.waitForTimeout(1200);
  }
  const btns = () => frame.evaluate(() => { try { return (getUIButtons().list || []).map(b => ({ id: b.id, label: b.label || '', x: b.x, y: b.y, w: b.w, h: b.h })); } catch (e) { return []; } });
  const state = () => frame.evaluate(() => window.__jilingState && window.__jilingState());

  let m = await btns();
  console.log('横屏主菜单按钮:', JSON.stringify(m.map(b => ({ id: b.id, x: b.x, y: b.y, w: b.w, h: b.h }))));
  // 可视性分析：屏幕坐标范围
  m.forEach(b => {
    const l = sx(b.x), r = sx(b.x + b.w), t = sy(b.y), bo = sy(b.y + b.h);
    const vis = r > 0 && l < geo.left + geo.width && bo > 0 && t < geo.top + geo.height;
    ok('按钮可视 ' + b.id + (b.label ? '(' + b.label + ')' : ''), vis, `屏幕区域 x[${l},${r}] y[${t},${bo}]`);
  });
  await page.screenshot({ path: SHOT_DIR + '/1-menu-landscape.png' });

  // 点多人竞速
  const raceBtn = m.find(b => (b.label || '').indexOf('多人') >= 0);
  if (raceBtn) {
    await tapBtn(raceBtn);
    const rs = await state();
    ok('横屏 race 屏打开', rs && rs.state === 'race', JSON.stringify(rs));
    const rb = await btns();
    rb.forEach(b => {
      const l = sx(b.x), r = sx(b.x + b.w), t = sy(b.y), bo = sy(b.y + b.h);
      const vis = r > 0 && l < geo.left + geo.width && bo > 0 && t < geo.top + geo.height;
      ok('race 按钮可视 ' + b.id, vis, `x[${l},${r}] y[${t},${bo}]`);
    });
    await page.screenshot({ path: SHOT_DIR + '/2-race-landscape.png' });
    const createBtn = rb.find(b => b.id === 'racecreate');
    if (createBtn) {
      await tapBtn(createBtn);
      await page.waitForTimeout(3000);
      ok('横屏创建房间', (await state()).state === 'race' && (await btns()).some(b => b.id === 'racestart'), JSON.stringify(await state()));
      await page.screenshot({ path: SHOT_DIR + '/3-created-landscape.png' });
    }
    // 回菜单
    let bk = (await btns()).find(b => b.id === 'raceraceleave');
    if (bk) await tapBtn(bk);
    bk = (await btns()).find(b => b.id === 'back');
    if (bk) await tapBtn(bk);
    await page.waitForTimeout(600);
  }

  // 创造中心 → 社区（横屏下）
  m = await btns();
  const crBtn = m.find(b => (b.label || '').indexOf('创造') >= 0);
  if (crBtn) {
    await tapBtn(crBtn);
    const cb = await btns();
    console.log('横屏创造中心按钮:', cb.map(b => b.id + '@y' + b.y).join(' | ').slice(0, 500));
    cb.forEach(b => {
      const t = sy(b.y), bo = sy(b.y + b.h);
      ok('创造按钮可视 ' + b.id, bo > 0 && t < geo.top + geo.height, `y[${t},${bo}]`);
    });
    await page.screenshot({ path: SHOT_DIR + '/4-creative-landscape.png' });
  }

  console.log('页面错误:', errors.length ? errors.join('\n') : '无');
  await browser.close();
})().catch(e => { console.error('FATAL', e.message); process.exit(1); });
