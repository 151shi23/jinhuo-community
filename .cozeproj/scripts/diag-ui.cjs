/* 真实触屏交互诊断 v2：canvas 逻辑坐标 → 屏幕坐标换算 + mouse/touch 真实点击 */
const fs = require('fs');
const { chromium } = require('playwright');

const BASE = 'http://localhost:5000';
const RUN = 'jiling-run';
const EMAIL = 'game-dev-test@example.com';
const PASS = (process.env.E2E_PASSWORD || '');
const SHOT_DIR = '/tmp/diag-shots';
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
  if (!tok) { console.log('FATAL login'); process.exit(1); }

  const browser = await chromium.launch({ executablePath: '/root/.cache/ms-playwright/chromium-1161/chrome-linux/chrome' });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await ctx.addInitScript((t) => {
    window.localStorage.setItem('user', JSON.stringify({ id: 37, email: 'game-dev-test@example.com', nickname: 'diag', token: t }));
    window.localStorage.setItem('token', t);
  }, tok);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + String(e && e.message).slice(0, 140)));

  await page.goto(BASE + '/games/' + RUN + '/play', { waitUntil: 'commit', timeout: 60000 });
  const frame = await (async () => { for (let i = 0; i < 60; i++) { await page.waitForTimeout(1000); const f = page.frames().find(x => x !== page.mainFrame()); if (f) return f; } return null; })();
  if (!frame) { ok('iframe 出现', false); process.exit(1); }
  let st = null;
  for (let i = 0; i < 60; i++) {
    await page.waitForTimeout(1000);
    try { st = await frame.evaluate(() => window.__jilingState && window.__jilingState()); } catch (e) { st = null; }
    if (st && st.state === 'menu') break;
  }
  ok('游戏启动到 menu', !!st && st.state === 'menu', JSON.stringify(st));

  // 逻辑坐标 → 屏幕坐标：W = clamp(round(960*vw/vh),444,2560)，H=960 固定
  // 真实 rect 换算：canvas 不一定占满视口（play 页有顶栏）
  const geo = await frame.evaluate(() => {
    const cv = document.getElementById('game');
    const r = cv.getBoundingClientRect();
    return { left: r.left, top: r.top, width: r.width, height: r.height, lw: cv.width, lh: cv.height };
  });
  console.log('canvas几何:', JSON.stringify(geo));
  const sx = (lx) => Math.round(iframeOff.left + geo.left + lx * geo.width / geo.lw);
  const sy = (ly) => Math.round(iframeOff.top + geo.top + ly * geo.height / geo.lh);

  async function tapBtn(b) {  // 真实点击：canvas CSS 全屏，逻辑→屏幕换算
    const x = sx(b.x + b.w / 2), y = sy(b.y + b.h / 2);
    await page.touchscreen.tap(x, y).catch(() => page.mouse.click(x, y));
    await page.waitForTimeout(1200);
  }
  const btns = () => frame.evaluate(() => { try { return (getUIButtons().list || []).map(b => ({ id: b.id, label: b.label || '', x: b.x, y: b.y, w: b.w, h: b.h })); } catch (e) { return []; } });
  const state = () => frame.evaluate(() => window.__jilingState && window.__jilingState());

  // ===== 多人竞速 =====
  let m = await btns();
  let raceBtn = m.find(b => (b.label || '').indexOf('多人') >= 0);
  if (raceBtn) {
    await tapBtn(raceBtn);
    let rs = await state();
    let rb = await btns();
    ok('race 屏打开', rs && rs.state === 'race', JSON.stringify(rs) + ' btns=' + rb.map(b => b.id).join(','));
    await page.screenshot({ path: SHOT_DIR + '/2-race.png' });
    const createBtn = rb.find(b => b.id === 'racecreate');
    const joinBtn = rb.find(b => b.id === 'racejoin');
    ok('创建房间按钮', !!createBtn, createBtn ? JSON.stringify(createBtn) : '');
    ok('加入房间按钮', !!joinBtn, joinBtn ? JSON.stringify(joinBtn) : '');
    if (createBtn) {
      await tapBtn(createBtn);
      await page.waitForTimeout(3000);
      const after = await state();
      const ab = await btns();
      ok('创建房间后进房(有房码+开始/刷新/退出)', after && after.state === 'race' && ab.some(b => b.id === 'racestart'), JSON.stringify({ s: after, b: ab.map(x => x.id) }));
      await page.screenshot({ path: SHOT_DIR + '/3-race-created.png' });
      const leave = ab.find(b => b.id === 'raceraceleave');
      if (leave) await tapBtn(leave);
      const bk = (await btns()).find(b => b.id === 'back');
      if (bk) await tapBtn(bk);
      await page.waitForTimeout(600);
    }
  } else ok('主菜单有「多人竞速」按钮', false);

  // ===== 社区模组（找创造中心或直接社区入口） =====
  m = await btns();
  const cmBtn = m.find(b => (b.label || '').indexOf('社区') >= 0);
  const crBtn = m.find(b => (b.label || '').indexOf('创造') >= 0);
  if (cmBtn) {
    await tapBtn(cmBtn);
    await page.waitForTimeout(4000);
    const ci = await frame.evaluate(() => {
      const c = window.G && G.community;
      return { st: window.__jilingState && window.__jilingState(), c: c ? { loading: c.loading, err: c.err, n: (c.list || []).length } : null };
    });
    ok('社区屏打开且列表加载', ci.st && ci.st.state === 'community' && ci.c && !ci.c.loading, JSON.stringify(ci));
    await page.screenshot({ path: SHOT_DIR + '/4-community.png' });
    const bk = (await btns()).find(b => b.id === 'back');
    ok('社区屏有返回按钮', !!bk, bk ? 'y=' + bk.y : '');
    if (bk) { await tapBtn(bk); await page.waitForTimeout(600); }
  } else ok('主菜单有「社区模组」入口', false, cmBtn ? '' : '主菜单无社区按钮，尝试创造中心');

  // 创造中心看结构
  if (crBtn) {
    await tapBtn(crBtn);
    await page.waitForTimeout(1500);
    const cb = await btns();
    console.log('创造中心按钮:', cb.map(b => b.id + ':' + (b.label || '') + '@y' + b.y).join(' | ').slice(0, 900));
    await page.screenshot({ path: SHOT_DIR + '/5-creative.png' });
    // 创造中心里找社区入口
    const crCm = cb.find(b => (b.label || '').indexOf('社区') >= 0 || (b.label || '').indexOf('模组码') >= 0);
    if (crCm) {
      await tapBtn(crCm);
      await page.waitForTimeout(4000);
      const ci = await frame.evaluate(() => {
        const c = window.G && G.community;
        return { st: window.__jilingState && window.__jilingState(), c: c ? { loading: c.loading, err: c.err, n: (c.list || []).length } : null };
      });
      ok('创造中心→社区模组 屏', ci.st && ci.st.state === 'community' && ci.c && !ci.c.loading, JSON.stringify(ci));
      await page.screenshot({ path: SHOT_DIR + '/6-creative-community.png' });
      const bk2 = (await btns()).find(b => b.id === 'back');
      ok('该社区屏有返回按钮', !!bk2, bk2 ? 'y=' + bk2.y : '');
    }
  }

  console.log('页面错误:', errors.length ? errors.join(' || ') : '无');
  await browser.close();
})().catch(e => { console.error('FATAL', e.message); process.exit(1); });
