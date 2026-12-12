/* 诊断 v2：门票 401 死循环修复验证
 * A. 过期凭据 → play 页 401 → 清缓存 → 登录页稳定显示表单（死循环解除）
 * B. 有效凭据 → 登录页自动跳回 redirect（正常体验保留）
 * C. 过期凭据 → play 401 → 登录页 → 真实登录 → 跳回 play → 门票签发 200
 */
const { chromium } = require('playwright');
const { SignJWT } = require('jose').default || require('jose');
const BASE = 'http://localhost:5000';
const EMAIL = 'game-dev-test@example.com';
const PASS = (process.env.E2E_PASSWORD || '');
const SECRET = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-in-production';

async function makeJwt(expSec) {
  const secret = new TextEncoder().encode(SECRET);
  return await new SignJWT({ userId: 37, email: EMAIL, role: 'user' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(expSec)
    .sign(secret);
}

(async () => {
  const exe = '/root/.cache/ms-playwright/chromium-1161/chrome-linux/chrome';
  const browser = await chromium.launch({ executablePath: exe, headless: true });
  const expired = await makeJwt(-100); // 已过期
  const results = [];

  const rec = (name, ok, detail) => { results.push({ name, ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'} | ${name} | ${detail}`); };

  // ============ A. 过期凭据 → play 401 → 登录页稳定（死循环解除） ============
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await ctx.addInitScript((tok) => {
      window.localStorage.setItem('user', JSON.stringify({ id: 37, email: EMAIL, nickname: 'stale', token: tok }));
      window.localStorage.setItem('token', tok);
    }, expired);
    const page = await ctx.newPage();
    const playResponses = [];
    page.on('response', (r) => { if (r.url().includes('/play')) playResponses.push(r.status()); });

    await page.goto(`${BASE}/games/jiling-run/play`, { waitUntil: 'commit', timeout: 60000 });
    // 等待稳定（若死循环会一直变 URL）
    let lastUrl = '';
    let stable = 0;
    for (let i = 0; i < 40; i++) {
      await page.waitForTimeout(500);
      const u = page.url();
      if (u === lastUrl) stable++;
      else { stable = 0; lastUrl = u; }
      if (stable >= 10) break; // 5 秒无跳转 = 稳定
    }
    const finalUrl = page.url();
    const inLogin = finalUrl.includes('/login');
    // 登录页是否稳定停留（不再弹回 play）
    rec('A1 play页401后跳登录', inLogin, `url=${finalUrl.slice(0, 80)} playRsp=${playResponses.join(',')}`);
    // 登录表单可见？
    const formVisible = await page.locator('input[type="email"]').first().isVisible().catch(() => false);
    rec('A2 登录页停留显示表单(死循环解除)', inLogin && formVisible && stable >= 10, `stable=${stable}`);
    // localStorage 已清？
    const ls = await page.evaluate(() => ({ u: localStorage.getItem('user'), t: localStorage.getItem('token') }));
    rec('A3 过期凭据已被清除', !ls.u && !ls.t, JSON.stringify(ls));
    await ctx.close();
  }

  // ============ B. 有效凭据 → 登录页自动跳回 redirect ============
  {
    // 运行时登录拿有效 token
    const loginRes = await fetch(`${BASE}/api/auth/login-password`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'sec-fetch-site': 'same-origin' },
      body: JSON.stringify({ email: EMAIL, password: PASS }),
    });
    const loginJson = await loginRes.json();
    const goodTok = (loginJson.user && loginJson.user.token) || loginJson.token;
    rec('B0 运行时登录拿有效token', loginRes.ok && !!goodTok, `len=${(goodTok || '').length}`);

    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await ctx.addInitScript((tok) => {
      // 注意：init script 会被序列化，闭包变量（EMAIL 等）在浏览器端不存在，必须用字面量
      window.localStorage.setItem('user', JSON.stringify({ id: 37, email: 'game-dev-test@example.com', nickname: 'fresh', token: tok }));
      window.localStorage.setItem('token', tok);
    }, goodTok);
    const page = await ctx.newPage();
    const urlLog = [];
    await page.goto(`${BASE}/login?redirect=%2Fgames%2Fjiling-run%2Fplay`, { waitUntil: 'commit', timeout: 60000 });
    for (let i = 0; i < 50; i++) {
      await page.waitForTimeout(500);
      const u = page.url();
      if (!urlLog.length || urlLog[urlLog.length - 1] !== u) urlLog.push(u);
      if (u.includes('/play')) break;
    }
    const lsB = await page.evaluate(() => ({ u: !!localStorage.getItem('user'), t: !!localStorage.getItem('token') }));
    rec('B1 有效凭据自动跳回redirect', page.url().includes('/games/jiling-run/play'), `url=${page.url().slice(0, 80)} ls=${JSON.stringify(lsB)} navs=${urlLog.length}`);
    if (!page.url().includes('/play')) urlLog.forEach((u) => console.log(`   NAV: ${u.slice(0, 90)}`));
    await ctx.close();
  }

  // ============ C. 过期凭据 → play 401 → 登录页 → 真实登录 → 门票 200 ============
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await ctx.addInitScript((tok) => {
      window.localStorage.setItem('user', JSON.stringify({ id: 37, email: EMAIL, nickname: 'stale', token: tok }));
      window.localStorage.setItem('token', tok);
    }, expired);
    const page = await ctx.newPage();
    const playResponses = [];
    page.on('response', (r) => {
      const u = r.url();
      if (u.includes('/api/games/') && u.endsWith('/play')) playResponses.push(`${r.request().method()}:${r.status()}`);
    });

    await page.goto(`${BASE}/games/jiling-run/play`, { waitUntil: 'commit', timeout: 60000 });
    for (let i = 0; i < 30; i++) { await page.waitForTimeout(500); if (page.url().includes('/login')) break; }
    rec('C1 play页401→登录页', page.url().includes('/login'), `url=${page.url().slice(0, 80)}`);

    // 真实登录（提交按钮是圆形 type=button：.w-14.h-14）
    await page.fill('input[type="email"], #email', EMAIL);
    await page.fill('input[type="password"], #password', PASS);
    await page.waitForTimeout(400);
    await page.locator('button.w-14.h-14').first().click();
    for (let i = 0; i < 30; i++) { await page.waitForTimeout(1000); if (!page.url().includes('/login')) break; }
    const afterLogin = page.url();
    rec('C2 登录成功后跳回play页', afterLogin.includes('/games/jiling-run/play'), `url=${afterLogin.slice(0, 80)}`);

    // play 页签发门票（iframe 出现 = 200）
    let iframeOk = false;
    for (let i = 0; i < 40; i++) {
      await page.waitForTimeout(500);
      iframeOk = page.frames().some((f) => f.url().includes('/api/games/jiling-run/assets/'));
      if (iframeOk) break;
    }
    rec('C3 门票签发成功→游戏iframe加载', iframeOk, `playRsp=[${playResponses.join(',')}]`);
    const pageErrs = [];
    page.on('pageerror', (e) => pageErrs.push(String(e).slice(0, 80)));
    await page.waitForTimeout(1500);
    rec('C4 无 pageerror', pageErrs.length === 0, pageErrs.join('|'));
    await ctx.close();
  }

  console.log(`\n===== 诊断结果: ${results.filter((r) => r.ok).length}/${results.length} =====`);
  await browser.close();
  process.exit(results.every((r) => r.ok) ? 0 : 1);
})().catch((e) => { console.error('FATAL', e && e.message); process.exit(2); });
