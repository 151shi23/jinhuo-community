/* 贴图资源审计：加载 play 页，收集 iframe 全部资源加载结果，定位「缺贴图」 */
const { chromium } = require('playwright');
const BASE = 'http://localhost:5000';
const RUN = 'jiling-run';
const EMAIL = 'game-dev-test@example.com';
const PASS = (process.env.E2E_PASSWORD || '');
const exec = '/root/.cache/ms-playwright/chromium-1161/chrome-linux/chrome';

async function loginJson() {
  const r = await fetch(BASE + '/api/auth/login-password', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'sec-fetch-site': 'same-origin' },
    body: JSON.stringify({ email: EMAIL, password: PASS }),
  });
  const j = await r.json();
  return (j.user && j.user.token) || j.token;
}
function ok(name, cond, detail) { console.log((cond ? 'PASS ' : 'FAIL ') + name + (detail ? '  | ' + String(detail).slice(0,300) : '')); }

(async () => {
  const tok = await loginJson();
  const browser = await chromium.launch({ executablePath: exec });
  const ctx = await browser.newContext({ viewport: { width: 844, height: 844 }, isMobile: true, hasTouch: true });
  await ctx.addInitScript((t) => {
    try { window.localStorage.setItem('user', JSON.stringify({ id: 37, email: 'game-dev-test@example.com', nickname: 'audit', token: t })); } catch (e) {}
    try { window.localStorage.setItem('token', t); } catch (e) {}
  }, tok);
  const page = await ctx.newPage();
  const failed = [];
  const low = [];
  page.on('response', async (resp) => {
    const u = resp.url();
    if (!u.includes('/api/games/' + RUN + '/assets')) return;
    const st = resp.status();
    const ct = (resp.headers()['content-type'] || '');
    const isImg = /\.png(\?|$)/i.test(u) || ct.indexOf('image/') === 0;
    if (st >= 400) { low.push(`[${st}] ${u} ct=${ct}`); return; }
    if (isImg && ct.indexOf('image/png') !== 0) low.push(`[${st} MIME=${ct}] ${u}`);
  });
  page.on('requestfailed', (req) => { const u = req.url(); if (u.includes('/api/games/' + RUN + '/assets')) failed.push(req.failure()?.errorText + ' | ' + u); });
  page.on('pageerror', (e) => { /* 忽略：沙箱 localStorage 由诊断脚本自身引发，游戏侧均已 try 包裹 */ });

  await page.goto(BASE + '/games/' + RUN + '/play', { waitUntil: 'load', timeout: 120000 });
  const frame = await (async () => { for (let i = 0; i < 90; i++) { await page.waitForTimeout(1000); const f = page.frames().find(x => x !== page.mainFrame()); if (f) return f; } return null; })();
  ok('iframe 就绪', !!frame);
  let st = null;
  for (let i = 0; i < 60; i++) { await page.waitForTimeout(1000); try { st = await frame.evaluate(() => window.__jilingState && window.__jilingState()); } catch (e) {} if (st && st.state === 'menu') break; }
  ok('到主菜单', !!st && st.state === 'menu', JSON.stringify(st));

  // 触发进入 playing，加载关卡/敌人贴图
  try { await frame.evaluate(() => { try { if (typeof startEndless === 'function') startEndless(); } catch (e) {} }); } catch (e) {}
  await page.waitForTimeout(2500);
  let st2 = null; try { st2 = await frame.evaluate(() => window.__jilingState && window.__jilingState()); } catch (e) {}
  console.log('playing 触发后 state:', JSON.stringify(st2));
  await page.waitForTimeout(3000); // 等 playing 里的贴图拉取

  console.log('\n===== 失败的资源请求 (' + failed.length + ') =====');
  failed.slice(0, 40).forEach(f => console.log('  FAIL ' + f));
  console.log('===== 非2xx 或 非 image/png 的图片类请求 (' + low.length + ') =====');
  low.slice(0, 60).forEach(f => console.log('  ' + f));
  console.log('===== 画布是否实际渲染出图像（有无全空白） =====');
  const pixel = await page.evaluate(() => {
    const cv = document.querySelector('iframe') ? null : null;
    return 'iframe-inspect';
  });
  const emptyProbe = await frame.evaluate(() => {
    const cv = document.getElementById('game');
    if (!cv) return 'no-canvas';
    try { const c2 = document.createElement('canvas'); c2.width = cv.width; c2.height = cv.height; const g = c2.getContext('2d'); g.drawImage(cv,0,0); const d = g.getImageData(0,0,cv.width,cv.height).data; let sum=0,n=0; for(let i=3;i<d.length;i+=4){ sum+=d[i]; n++; } const alphaAvg = sum/n; return { canvas: cv.width+'x'+cv.height, alphaAvg: Math.round(alphaAvg*100)/100 }; } catch(e) { return 'probe-err '+e.message; }
  });
  console.log('  canvas 像素探针:', JSON.stringify(emptyProbe), pixel);
  await browser.close();
})().catch(e => { console.error('FATAL', e.message); process.exit(1); });