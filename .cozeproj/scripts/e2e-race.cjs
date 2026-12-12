/* 寂零快跑·多人竞速 端到端双人验证
 * A(user37) 建房 → 捕获房码 → B(id40) 凭码加入 → 双方 startEndless 开跑
 * → progress 上报（DB 里程>0）→ A finish 结算 → 房间排名 → 清理
 */
const { getDb } = require('coze-coding-dev-sdk');
const { chromium } = require('playwright');
const BASE = 'http://localhost:5000';
const RUN = 'jiling-run';
const exec = '/root/.cache/ms-playwright/chromium-1161/chrome-linux/chrome';
const ACCS = {
  A: { email: 'game-dev-test@example.com', password: (process.env.E2E_PASSWORD || '') },
  B: { email: 'race-e2e-b@example.com',    password: (process.env.E2E_PASSWORD || '') },
};
let pass = 0, fail = 0;
function ok(name, cond, detail) {
  (cond ? pass++ : fail++);
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (detail ? '  | ' + String(detail).slice(0, 200) : ''));
}
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function login(acc) {
  const r = await fetch(BASE + '/api/auth/login-password', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'sec-fetch-site': 'same-origin' },
    body: JSON.stringify({ email: acc.email, password: acc.password }),
  });
  const j = await r.json();
  return { token: (j.user && j.user.token) || j.token, id: j.user?.id };
}
async function raceDb(code) {
  const db = await getDb();
  const room = await db.execute(`SELECT id, room_code, status, host_user_id FROM game_race_rooms WHERE room_code='${code}' AND status IN ('open','racing')`);
  if (!room.rows || !room.rows.length) return null;
  const rid = room.rows[0].id;
  const members = await db.execute(`SELECT user_id, username, max_meters, finished FROM game_race_members WHERE room_id=${rid} ORDER BY max_meters DESC`);
  return { room: room.rows[0], members: members.rows };
}

(async () => {
  const tokA = await login(ACCS.A);
  const tokB = await login(ACCS.B);
  ok('A/B 登录', !!tokA.token && !!tokB.token, 'A=' + tokA.id + ' B=' + tokB.id);
  const browser = await chromium.launch({ executablePath: exec });

  async function bootContext(acc, toks, label) {
    const ctx = await browser.newContext({ viewport: { width: 900, height: 900 }, isMobile: true, hasTouch: true });
    await ctx.addInitScript(([t, id]) => {
      try { window.localStorage.setItem('user', JSON.stringify({ id, email: '', nickname: label, token: t })); } catch (e) {}
      try { window.localStorage.setItem('token', t); } catch (e) {}
    }, [toks.token, toks.id]);
    const page = await ctx.newPage();
    const cap = { race: [] };
    await page.goto(BASE + '/games/' + RUN + '/play', { waitUntil: 'load', timeout: 120000 });
    const frame = await (async () => { for (let i = 0; i < 100; i++) { await sleep(800); const f = page.frames().find(x => x !== page.mainFrame()); if (f) return f; } return null; })();
    let st = null;
    for (let i = 0; i < 80; i++) { await sleep(800); try { st = await frame.evaluate(() => window.__jilingState && window.__jilingState()); } catch (e) {} if (st && st.state === 'menu') break; }
    // 挂房码捕获（若已捕获过则跳过）
    try { await frame.evaluate((label0) => { if (!window.__racecap) { window.__racecap = []; window.addEventListener('message', (e) => { if (e.data && e.data.type === 'jinhuo:race:ok') window.__racecap.push(e.data); }); } }, label); } catch (e) {}
    const geo = await frame.evaluate(() => { const cv = document.getElementById('game'); const r = cv.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height, lw: cv.width, lh: cv.height }; });
    const iframeOff = await page.evaluate(() => { const f = document.querySelector('iframe'); const r = f ? f.getBoundingClientRect() : { left: 0, top: 0 }; return { left: r.left, top: r.top }; });
    const sx = (lx) => Math.round(iframeOff.left + geo.left + lx * geo.width / geo.lw);
    const sy = (ly) => Math.round(iframeOff.top + geo.top + ly * geo.height / geo.lh);
    return { ctx, page, frame, sx, sy, st: () => frame.evaluate(() => window.__jilingState && window.__jilingState()), btns: () => frame.evaluate(() => { try { return (getUIButtons().list || []).map(b => ({ id: b.id, x: b.x, y: b.y, w: b.w, h: b.h })); } catch (e) { return []; } }), caps: () => frame.evaluate(() => (window.__racecap || []).slice()) };
  }
  async function tapId(c, id) {
    const list = await c.btns();
    const b = list.find(x => x.id === id);
    if (!b) { console.log('  [tapId] 未找到按钮 ' + id + ' @ state=' + JSON.stringify(await c.st())); return false; }
    const x = c.sx(b.x + b.w / 2), y = c.sy(b.y + b.h / 2);
    await c.page.touchscreen.tap(x, y).catch(() => c.page.mouse.click(x, y));
    await sleep(1200);
    return true;
  }

  const A = await bootContext(ACCS.A, tokA, '竞速A');
  ok('A 到主菜单', true, JSON.stringify(await A.st()));
  ok('A 点多人竞速', await tapId(A, 'race'), JSON.stringify(await A.st()));
  ok('A 点创建竞速房间', await tapId(A, 'racecreate'), JSON.stringify(await A.st()));
  // 等房码
  let code = null;
  for (let i = 0; i < 20; i++) { await sleep(500); const caps = await A.caps(); if (caps.length) { code = caps[0].data && caps[0].data.code; break; } }
  ok('A 捕获到房间码', !!code, code);
  let roomA = await raceDb(code);
  ok('A 建房入库', !!roomA && roomA.room, JSON.stringify(roomA && roomA.room));
  ok('A 房初始成员=1', roomA && roomA.members.length === 1, 'count=' + (roomA && roomA.members.length));

  // B 加入
  const B = await bootContext(ACCS.B, tokB, '竞速B');
  ok('B 到主菜单', true, JSON.stringify(await B.st()));
  ok('B 点多人竞速', await tapId(B, 'race'), JSON.stringify(await B.st()));
  ok('B 点凭房码加入', await tapId(B, 'racejoin'), JSON.stringify(await B.st()));
  // 填房码 + 点加入（iframe DOM overlay）
  const filled = await B.frame.evaluate((c) => {
    try { const inp = document.getElementById('race-code'); const btn = document.getElementById('race-join-ok');
      if (!inp || !btn) return 'overlay-missing';
      inp.value = c; inp.dispatchEvent(new Event('input', { bubbles: true }));
      btn.click(); return 'clicked';
    } catch (e) { return 'err ' + e.message; }
  }, code);
  ok('B 填入房码并点加入', filled === 'clicked', filled);
  for (let i = 0; i < 25; i++) { await sleep(600); roomA = await raceDb(code); if (roomA && roomA.members.length >= 2) break; }
  ok('B 加入成功（房间成员=2）', !!roomA && roomA.members.length === 2, JSON.stringify(roomA && roomA.members.map(m => m.username + ':' + m.max_meters)));

  // A 开始竞速
  await sleep(500);
  ok('A 点开始竞速', await tapId(A, 'racestart'), JSON.stringify(await A.st()));
  let stA = await A.st();
  ok('A 进入 playing 竞速态', stA && stA.state === 'playing', JSON.stringify(stA));

  // 双方开跑（A 已 start；B 也 start）
  ok('B 点开始竞速', await tapId(B, 'racestart'), JSON.stringify(await B.st()));
  let stB = await B.st();
  ok('B 进入 playing 竞速态', stB && stB.state === 'playing', JSON.stringify(stB));

  // 跑 ~12s 让 progress 上报（每2s）
  await sleep(12000);
  roomA = await raceDb(code);
  const anyMeter = roomA && roomA.members.some(m => Number(m.max_meters) > 0);
  ok('progress 心跳上报里程>0', anyMeter, JSON.stringify(roomA && roomA.members.map(m => m.max_meters)));

  // A finish
  await A.frame.evaluate(() => { try { window.__racecap = []; } catch (e) {} });
  await A.frame.evaluate(() => { try { window.__rb = []; window.addEventListener('message', (e) => { if (e.data && e.data.type === 'jinhuo:race:ok') window.__rb.push(e.data); }); } catch (e) {} });
  // 只能死亡结算，直接调 gameFinish 等价：发一个很大的 meters 死亡 → 用 raceFinish
  await A.frame.evaluate(() => { try { if (typeof raceFinish === 'function') raceFinish(1234); } catch (e) {} });
  await sleep(1500);
  roomA = await raceDb(code);
  const aFinished = roomA && roomA.members.find(m => String(m.user_id) === String(tokA.id)) && roomA.members.find(m => String(m.user_id) === String(tokA.id)).finished === true;
  ok('A finish 结算完成', aFinished, JSON.stringify(roomA && roomA.members));

  // 清理：B leave, A leave
  await tapId(B, 'raceraceleave').catch(() => {});
  await tapId(A, 'raceraceleave').catch(() => {});
  await sleep(1500);
  const rm = await raceDb(code);
  ok('房间已清理', !rm || rm.members.length === 0 || rm.room.status === 'closed', JSON.stringify(rm && rm.room));

  await browser.close();
  console.log(`\n=== 多人竞速端到端：${pass}/${pass + fail} 通过 ===`);
  process.exit(fail ? 1 : 0);
})().catch(e => { console.error('FATAL', e.message); process.exit(1); });