/* 探针诊断：记录 pointerdown 的真实 clientX/Y、游戏换算结果、命中的按钮 */
const { chromium } = require('playwright');

const BASE = 'http://localhost:5000';
const RUN = 'jiling-run';
const EMAIL = 'game-dev-test@example.com';
const PASS = (process.env.E2E_PASSWORD || '');

async function loginJson() {
  const r = await fetch(BASE + '/api/auth/login-password', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'sec-fetch-site': 'same-origin' },
    body: JSON.stringify({ email: EMAIL, password: PASS }),
  });
  const j = await r.json();
  return (j.user && j.user.token) || j.token;
}

(async () => {
  const tok = await loginJson();
  const VP = { width: 844, height: 390 };
  const browser = await chromium.launch({ executablePath: '/root/.cache/ms-playwright/chromium-1161/chrome-linux/chrome' });
  const ctx = await browser.newContext({ viewport: VP, isMobile: true, hasTouch: true });
  await ctx.addInitScript((t) => {
    window.localStorage.setItem('user', JSON.stringify({ id: 37, email: 'game-dev-test@example.com', nickname: 'probe', token: t }));
    window.localStorage.setItem('token', t);
  }, tok);
  const page = await ctx.newPage();
  await page.goto(BASE + '/games/' + RUN + '/play', { waitUntil: 'commit', timeout: 60000 });
  const frame = await (async () => { for (let i = 0; i < 60; i++) { await page.waitForTimeout(1000); const f = page.frames().find(x => x !== page.mainFrame()); if (f) return f; } return null; })();
  for (let i = 0; i < 60; i++) {
    await page.waitForTimeout(1000);
    try { const s = await frame.evaluate(() => window.__jilingState && window.__jilingState()); if (s && s.state === 'menu') break; } catch (e) {}
  }
  console.log('menu 就绪');

  // 注入探针：canvas 捕获阶段记录事件 + W + getUIButtons 命中
  await frame.evaluate(() => {
    const cv = document.getElementById('game');
    window.__probe = [];
    cv.addEventListener('pointerdown', (e) => {
      const r = cv.getBoundingClientRect();
      const lx = (e.clientX - r.left) * (window.__getW() / r.width);
      const ly = (e.clientY - r.top) * (960 / r.height);
      let hit = 'none';
      try {
        for (const b of getUIButtons().list) {
          if (lx >= b.x && lx <= b.x + b.w && ly >= b.y && ly <= b.y + b.h) { hit = b.id + '(' + (b.label || '') + ')'; break; }
        }
      } catch (x) { hit = 'ERR ' + x.message; }
      window.__probe.push({ cx: e.clientX, cy: e.clientY, rectW: r.width, rectH: r.height, rectT: r.top, W: window.__getW(), lx: Math.round(lx), ly: Math.round(ly), hit, st: window.__jilingState().state });
    }, true);
  });
  // __getW：游戏内 W 不挂 window，用 canvas.width 属性
  await frame.evaluate(() => { window.__getW = () => document.getElementById('game').width; });

  const geo = await frame.evaluate(() => {
    const cv = document.getElementById('game');
    const r = cv.getBoundingClientRect();
    return { left: r.left, top: r.top, width: r.width, height: r.height, lw: cv.width, lh: cv.height };
  });
  console.log('几何:', JSON.stringify(geo));

  const btns = await frame.evaluate(() => (getUIButtons().list || []).map(b => ({ id: b.id, label: b.label || '', x: b.x, y: b.y, w: b.w, h: b.h })));
  const raceBtn = btns.find(b => (b.label || '').indexOf('多人') >= 0);
  console.log('race 按钮:', JSON.stringify(raceBtn));

  // 计算 tap 屏幕坐标：iframe 在主文档的偏移 + iframe 内 canvas 换算
  const iframeOff = await page.evaluate(() => { const f = document.querySelector('iframe'); const r = f ? f.getBoundingClientRect() : { left: 0, top: 0 }; return { left: r.left, top: r.top }; });
  console.log('iframe偏移:', JSON.stringify(iframeOff));
  const tx = Math.round(iframeOff.left + geo.left + (raceBtn.x + raceBtn.w / 2) * geo.width / geo.lw);
  const ty = Math.round(iframeOff.top + geo.top + (raceBtn.y + raceBtn.h / 2) * geo.height / geo.lh);
  console.log('tap 屏幕坐标:', tx, ty);

  await page.touchscreen.tap(tx, ty).catch(async () => { console.log('touch 失败 fallback mouse'); await page.mouse.click(tx, ty); });
  await page.waitForTimeout(1500);

  const probe = await frame.evaluate(() => window.__probe);
  console.log('探针记录:', JSON.stringify(probe, null, 1).slice(0, 900));
  console.log('tap 后 state:', JSON.stringify(await frame.evaluate(() => window.__jilingState())));
  await browser.close();
})().catch(e => { console.error('FATAL', e.message); process.exit(1); });
