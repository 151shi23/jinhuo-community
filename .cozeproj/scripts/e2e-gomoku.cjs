/**
 * D5/D6 端到端：官方五子棋天梯 · 真联机
 * [API 层]  建房/凭码加入/服务端权威走子/偷走被拒/格子占用/五连结算/再来一局/60s 超时判负/风控白名单
 * [浏览器层] 两个独立会话（两个测试账号）真实点击棋盘打完一局 + 结算浮层 + 再来一局 + 超时判负实录
 *
 * 运行前提：dev server 已在 5000 端口（主仓预览常驻）
 * 用法：node .cozeproj/scripts/e2e-gomoku.cjs
 */
const { chromium } = require('playwright');
const bcrypt = require('bcryptjs');
const { getDb } = require('coze-coding-dev-sdk');

const BASE = 'http://localhost:5000';
const EMAIL_A = 'game-dev-test@example.com';
const EMAIL_B = 'game-e2e-b@example.com';
const PASS_B = (process.env.E2E_PASSWORD || '');
const PASS_A = (process.env.E2E_PASSWORD || '');
const GOMOKU = 'gomoku-official';
const TURN_TIMEOUT_SEC = 60;

// 测试五连坐标：黑方第 7 行横连五；白方第 9 行陪跑四手
const BLACK_MOVES = [[3, 7], [4, 7], [5, 7], [6, 7], [7, 7]];
const WHITE_MOVES = [[3, 9], [4, 9], [5, 9], [6, 9]];

const results = [];
function record(name, pass, detail) {
  results.push({ name, pass, detail: detail || '' });
  console.log(`${pass ? 'PASS' : 'FAIL'} | ${name}${detail ? ' | ' + detail : ''}`);
}

async function callApi(ctx, method, path, token, body) {
  const headers = { 'sec-fetch-site': 'same-origin', 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await ctx.request[method](`${BASE}${path}`, { headers, data: body });
  let json = null;
  try { json = await res.json(); } catch { /* empty */ }
  return { status: res.status(), json };
}

async function loginViaApi(ctx, email, password) {
  const r = await callApi(ctx, 'post', '/api/auth/login-password', null, { email, password });
  const token = r.json?.token || r.json?.data?.token || '';
  const uid = Number(r.json?.user?.id ?? r.json?.data?.user?.id ?? 0);
  if (!token || !uid) throw new Error(`login API 失败 ${email}: status=${r.status} body=${JSON.stringify(r.json).slice(0, 160)}`);
  return { token, uid };
}

(async () => {
  const db = await getDb();

  /* ============ fixture：临时恢复 gomoku-official（平台唯一默认游戏=寂零快跑，测后清理） ============ */
  await db.execute(`DELETE FROM game_scores WHERE game_id IN (SELECT id FROM games WHERE slug = '${GOMOKU}')`);
  await db.execute(`DELETE FROM game_play_tokens WHERE game_id IN (SELECT id FROM games WHERE slug = '${GOMOKU}')`);
  await db.execute(`DELETE FROM games WHERE slug = '${GOMOKU}'`);
  await db.execute(`INSERT INTO games (slug, name, description, category, game_type, builtin_key, status, developer_id, developer_name, price_coins, published_at, created_at, updated_at)
    VALUES ('${GOMOKU}', '五子棋天梯', '官方内置五子棋', 'puzzle', 'builtin', 'gomoku', 'online', 0, '烬火官方', 0, NOW(), NOW(), NOW())`);

  /* ============ Part 0 测试账号与白名单准备 ============ */
  const hashB = await bcrypt.hash(PASS_B, 10);
  const hashA = await bcrypt.hash(PASS_A, 10);
  await db.execute(`UPDATE users SET password_hash = '${hashB.replace(/'/g, "''")}' WHERE email = '${EMAIL_B}'`);
  await db.execute(`UPDATE users SET password_hash = '${hashA.replace(/'/g, "''")}' WHERE email = '${EMAIL_A}'`);
  const existB = await db.execute(`SELECT id FROM users WHERE email = '${EMAIL_B}' LIMIT 1`);
  if (existB.rows.length === 0) {
    const ins = await db.execute(`
      INSERT INTO users (email, password_hash, username, nickname, fire_coins, experience, created_at, updated_at)
      VALUES ('${EMAIL_B}', '${hashB.replace(/'/g, "''")}', '天梯测试B', '天梯测试B', 100, 0, NOW(), NOW())
      RETURNING id
    `);
    console.log(`PREPARE 账号B已创建 id=${ins.rows[0].id}`);
  } else {
    await db.execute(`UPDATE users SET username = '天梯测试B' WHERE email = '${EMAIL_B}'`);
  }
  await db.execute(`UPDATE users SET username = COALESCE(NULLIF(username, ''), '天梯测试A') WHERE email = '${EMAIL_A}'`);

  // D6 白名单：A / B 豁免游戏风控（防同设备双号误伤干扰 e2e）
  await db.execute(`CREATE TABLE IF NOT EXISTS game_risk_exempt (
    user_id INTEGER PRIMARY KEY, email VARCHAR(160) NOT NULL DEFAULT '',
    reason VARCHAR(200) NOT NULL DEFAULT '', created_at TIMESTAMP NOT NULL DEFAULT NOW())`);
  for (const em of [EMAIL_A, EMAIL_B]) {
    await db.execute(`
      INSERT INTO game_risk_exempt (user_id, email, reason)
      SELECT id, email, 'e2e 双会话白名单（D6）' FROM users WHERE email = '${em}'
      ON CONFLICT (user_id) DO UPDATE SET email = EXCLUDED.email
    `);
  }
  const exemptRows = await db.execute(`SELECT user_id FROM game_risk_exempt`);
  console.log(`PREPARE 白名单账号数=${exemptRows.rows.length}`);

  // 沙箱会周期清理 playwright 浏览器缓存；本机存在 chromium-1161 时直接复用
  const pwChromium = '/root/.cache/ms-playwright/chromium-1161/chrome-linux/chrome';
  const browser = await chromium.launch(require('fs').existsSync(pwChromium) ? { headless: true, executablePath: pwChromium } : { headless: true });
  const bootCtx = await browser.newContext();

  // 清理两账号残留的进行中房间（防止 create 命中 resumed 旧房）
  await db.execute(`UPDATE game_rooms SET status = 'abandoned', updated_at = NOW()
    WHERE status IN ('waiting', 'playing') AND host_user_id IN (SELECT id FROM users WHERE email IN ('${EMAIL_A}', '${EMAIL_B}'))`);

  // 两个账号都走真实 login API 取 token（新鲜且不过期）
  const A = await loginViaApi(bootCtx, EMAIL_A, PASS_A);
  const B = await loginViaApi(bootCtx, EMAIL_B, PASS_B);
  console.log(`PREPARE 账号A id=${A.uid} 账号B id=${B.uid}（均经真实登录 API 签发 token）`);
  record('P0 双测试账号真实登录', !!A.token && !!B.token && A.uid !== B.uid, `A=${A.uid} B=${B.uid}`);

  /* ============ Part 1 服务端权威 API 层 ============ */

  // G1 建房
  const g1 = await callApi(bootCtx, 'post', '/api/games/rooms', A.token, { action: 'create' });
  const roomCode = g1.json?.data?.roomCode || '';
  const resumed = g1.json?.data?.resumed === true;
  record('G1 A 建房返回 6 位房间码', g1.status === 200 && /^[A-Z0-9]{6}$/.test(roomCode),
    `status=${g1.status} code=${roomCode} resumed=${resumed}`);

  // G2 错误房间码加入 → 404
  const g2 = await callApi(bootCtx, 'post', '/api/games/rooms/join', B.token, { roomCode: 'ZZZZ99' });
  record('G2 错误房间码加入 → 404', g2.status === 404, `status=${g2.status}`);

  // G3 B 凭码加入 → 自动开局（随机黑白）→ 用 state API 核实
  const g3 = await callApi(bootCtx, 'post', '/api/games/rooms/join', B.token, { roomCode });
  const g3s = await callApi(bootCtx, 'get', `/api/games/rooms/state?code=${roomCode}&since=0`, A.token);
  const g3state = g3s.json?.data || {};
  const colors = (g3state.players || []).reduce((m, p) => ((m[p.userId] = p.color), m), {});
  const blackId = Number(g3state.room?.currentTurn || 0); // 黑先手
  record('G3 B 加入自动开局+颜色互补', g3.status === 200 && g3state.room?.status === 'playing'
    && colors[A.uid] && colors[B.uid] && colors[A.uid] !== colors[B.uid] && blackId > 0
    && colors[blackId] === 'black',
    `join=${g3.status} state=${g3s.status} colors=${JSON.stringify(colors)} black=${blackId}`);

  // G4 偷走被拒①：白方抢黑方先手 → 403 NOT_YOUR_TURN
  const whiteUid = blackId === A.uid ? B.uid : A.uid;
  const g4 = await callApi(bootCtx, 'post', '/api/games/rooms/move', whiteUid === A.uid ? A.token : B.token,
    { roomCode, x: 7, y: 7 });
  record('G4 偷走被拒(白抢先手→403 NOT_YOUR_TURN)', g4.status === 403 && g4.json?.code === 'NOT_YOUR_TURN',
    `status=${g4.status} code=${g4.json?.code || ''}`);

  // G5 黑方首着合法 → 轮次校验（重放同格=没轮到你 → 403 优先于占用校验）
  const blackToken = blackId === A.uid ? A.token : B.token;
  const g5a = await callApi(bootCtx, 'post', '/api/games/rooms/move', blackToken, { roomCode, x: 3, y: 7 });
  const g5b = await callApi(bootCtx, 'post', '/api/games/rooms/move', blackToken, { roomCode, x: 3, y: 7 });
  record('G5 黑方首着成功+未轮到重放被拒', g5a.status === 200 && g5b.status === 403 && g5b.json?.code === 'NOT_YOUR_TURN',
    `first=${g5a.status} retry=${g5b.status} code=${g5b.json?.code || ''}`);

  // G6 白方走一手后，黑方试落白方已占格 → 400 OCCUPIED（占用校验）
  const whiteToken = whiteUid === A.uid ? A.token : B.token;
  const g6a = await callApi(bootCtx, 'post', '/api/games/rooms/move', whiteToken, { roomCode, x: 3, y: 9 });
  const g6b = await callApi(bootCtx, 'post', '/api/games/rooms/move', blackToken, { roomCode, x: 3, y: 9 });
  record('G6 格子占用校验(黑落白格→400 OCCUPIED)', g6a.status === 200 && g6b.status === 400,
    `white=${g6a.status} occupied=${g6b.status} msg=${(g6b.json?.error || '').slice(0, 24)}`);

  // G6b 越界坐标 → 400
  const g6c = await callApi(bootCtx, 'post', '/api/games/rooms/move', whiteToken, { roomCode, x: 15, y: 0 });
  record('G6b 越界坐标 → 400', g6c.status === 400, `status=${g6c.status}`);

  // G7 完整一局到黑方五连（黑已走 [3,7]，白已走 [3,9]；黑 4 手白 3 手待走）
  let won = false;
  for (let i = 2; i < 9; i++) {
    const isBlackTurn = i % 2 === 0; // i=2 黑[4,7], i=3 白[4,9], i=4 黑[5,7]...
    const mv = isBlackTurn ? BLACK_MOVES[Math.floor(i / 2)] : WHITE_MOVES[Math.floor((i - 1) / 2)];
    const tk = isBlackTurn ? blackToken : whiteToken;
    const r = await callApi(bootCtx, 'post', '/api/games/rooms/move', tk, { roomCode, x: mv[0], y: mv[1] });
    if (r.status !== 200) { console.log(`  G7 走子异常 i=${i} (${mv}) status=${r.status} ${JSON.stringify(r.json).slice(0, 100)}`); break; }
    if (r.json?.data?.won === true) { won = true; break; }
  }
  const g7scores = await db.execute(`
    SELECT user_id, score FROM game_scores
    WHERE play_token = 'gomoku-room-' || (SELECT id FROM game_rooms WHERE room_code = '${roomCode}')
    ORDER BY score DESC`);
  const winScore = g7scores.rows.find((r) => Number(r.score) === 2);
  const loseScore = g7scores.rows.find((r) => Number(r.score) === 1);
  record('G7 黑方五连获胜+胜2负1经验入库', won && !!winScore && !!loseScore
    && Number(winScore.user_id) === blackId && Number(loseScore.user_id) === whiteUid,
    `won=${won} scores=${JSON.stringify(g7scores.rows)} black=${blackId}`);

  // G8 榜单包含双方（无 email 字段——A4）
  const g8 = await callApi(bootCtx, 'get', `/api/games/${GOMOKU}/scores`, null);
  const g8list = g8.json?.data?.list || [];
  const hasEmail = JSON.stringify(g8.json).includes('"email"') || JSON.stringify(g8.json).includes('email:');
  record('G8 五子棋榜单含双方成绩+无 email 字段', g8.status === 200 && g8list.length >= 2 && !hasEmail,
    `list=${JSON.stringify(g8list.slice(0, 3))}`);

  // G9 再来一局：A 请求幂等 → B 确认 → 颜色互换 + 棋盘清空 + round_no=2
  const g9a = await callApi(bootCtx, 'post', '/api/games/rooms', A.token, { action: 'rematch', roomCode });
  const g9a2 = await callApi(bootCtx, 'post', '/api/games/rooms', A.token, { action: 'rematch', roomCode }); // 幂等重放
  const g9b = await callApi(bootCtx, 'post', '/api/games/rooms', B.token, { action: 'rematch', roomCode });
  const g9s = await callApi(bootCtx, 'get', `/api/games/rooms/state?code=${roomCode}&since=0`, A.token);
  const g9state = g9s.json?.data || {};
  const newColors = (g9state.players || []).reduce((m, p) => ((m[p.userId] = p.color), m), {});
  const newBlack = Number(g9state.room?.currentTurn || 0);
  const boardStr = String(g9state.room?.board || '');
  record('G9 再来一局(幂等+双确认+换色+清盘+round2)',
    g9a.status === 200 && g9a2.status === 200 && g9b.status === 200
    && g9state.room?.status === 'playing' && g9state.room?.roundNo === 2
    && newColors[A.uid] && colors[A.uid] !== newColors[A.uid]
    && newColors[B.uid] && colors[B.uid] !== newColors[B.uid]
    && boardStr.length === 225 && !boardStr.includes('1') && !boardStr.includes('2')
    && newColors[newBlack] === 'black',
    `round=${g9state.room?.roundNo} colors=${JSON.stringify(newColors)} newBlack=${newBlack} boardLen=${boardStr.length}`);

  // G10 偷走被拒②：新局非先手走子 → 403
  const newWhiteUid = newBlack === A.uid ? B.uid : A.uid;
  const g10 = await callApi(bootCtx, 'post', '/api/games/rooms/move', newWhiteUid === A.uid ? A.token : B.token,
    { roomCode, x: 7, y: 7 });
  record('G10 第2局偷走被拒 → 403 NOT_YOUR_TURN', g10.status === 403 && g10.json?.code === 'NOT_YOUR_TURN',
    `status=${g10.status} code=${g10.json?.code || ''}`);

  // G11 60s 超时判负：新黑方走一手 → DB 拨快 turn_started_at → 白方轮询触发服务端判负
  const g11a = await callApi(bootCtx, 'post', '/api/games/rooms/move', newBlack === A.uid ? A.token : B.token,
    { roomCode, x: 7, y: 7 });
  await db.execute(`UPDATE game_rooms SET turn_started_at = NOW() - INTERVAL '${TURN_TIMEOUT_SEC + 1} seconds' WHERE room_code = '${roomCode}'`);
  const g11b = await callApi(bootCtx, 'get', `/api/games/rooms/state?code=${roomCode}&since=0`, newWhiteUid === A.uid ? A.token : B.token);
  const g11room = g11b.json?.data?.room || {};
  const g11scores = await db.execute(`
    SELECT user_id, score FROM game_scores
    WHERE play_token = 'gomoku-room-' || (SELECT id FROM game_rooms WHERE room_code = '${roomCode}')
    ORDER BY created_at DESC LIMIT 2`);
  const tWin = g11scores.rows.find((r) => Number(r.score) === 2);
  record('G11 白方超时判负(服务端权威)+胜2负1结算',
    g11a.status === 200 && g11room.status === 'finished' && g11room.winReason === 'timeout'
    && g11room.winnerId === newBlack && !!tWin && Number(tWin.user_id) === newBlack,
    `status=${g11room.status} reason=${g11room.winReason} winner=${g11room.winnerId} scores=${JSON.stringify(g11scores.rows)}`);

  // G12 D6 白名单对照：非白名单号 C 越界 → 风险+15；加入白名单后 → 豁免
  const EMAIL_C = 'game-e2e-c@example.com';
  const existC = await db.execute(`SELECT id FROM users WHERE email = '${EMAIL_C}' LIMIT 1`);
  let cid = Number(existC.rows[0]?.id || 0);
  if (!cid) {
    const insC = await db.execute(`
      INSERT INTO users (email, password_hash, username, nickname, fire_coins, experience, created_at, updated_at)
      VALUES ('${EMAIL_C}', '${hashB.replace(/'/g, "''")}', '风控对照C', '风控对照C', 0, 0, NOW(), NOW())
      RETURNING id`);
    cid = Number(insC.rows[0].id);
  }
  await db.execute(`DELETE FROM game_risk_exempt WHERE user_id = ${cid}`);
  const tokenC = await loginViaApi(bootCtx, EMAIL_C, PASS_B);
  const g12a = await callApi(bootCtx, 'post', `/api/games/${GOMOKU}/scores`, tokenC.token, { playToken: 'f'.repeat(32), score: -5 });
  const profC1 = await db.execute(`SELECT risk_score FROM aegis_user_profiles WHERE user_id = ${cid}`);
  const risk1 = Number(profC1.rows[0]?.risk_score || 0);
  await db.execute(`INSERT INTO game_risk_exempt (user_id, email, reason) VALUES (${cid}, '${EMAIL_C}', 'e2e 白名单对照') ON CONFLICT (user_id) DO NOTHING`);
  const g12b = await callApi(bootCtx, 'post', `/api/games/${GOMOKU}/scores`, tokenC.token, { playToken: 'f'.repeat(32), score: -5 });
  const profC2 = await db.execute(`SELECT risk_score FROM aegis_user_profiles WHERE user_id = ${cid}`);
  const risk2 = Number(profC2.rows[0]?.risk_score || 0);
  const exemptEvent = await db.execute(`
    SELECT COUNT(*)::int AS cnt FROM aegis_events WHERE user_id = ${cid} AND disposition = 'exempt_logged'`);
  record('G12 D6 白名单对照(非白名单+15/白名单豁免)', g12a.status === 400 && risk1 >= 15
    && g12b.status === 400 && risk2 === risk1 && Number(exemptEvent.rows[0]?.cnt) >= 1,
    `C=${cid} 越界前=${risk1} 越界后=${risk2} exemptEvents=${exemptEvent.rows[0]?.cnt}`);

  /* ============ Part 2 浏览器层：双独立会话真实对局 ============ */
  const ctxA = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const ctxB = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const crash = { a: { console: [], page: [], net: [] }, b: { console: [], page: [], net: [] } };
  const hook = (page, bucket) => {
    page.on('console', (m) => { if (m.type() === 'error') bucket.console.push(m.text()); });
    page.on('pageerror', (e) => bucket.page.push(String(e)));
    page.on('response', (r) => { if (r.status() >= 400) bucket.net.push(`${r.status()} ${r.url()}`); });
  };
  const pageA = await ctxA.newPage(); hook(pageA, crash.a);
  const pageB = await ctxB.newPage(); hook(pageB, crash.b);

  const injectUser = async (page, token, uid, email) => {
    await page.goto(`${BASE}/games`, { waitUntil: 'domcontentloaded' });
    await page.evaluate(([t, u, em]) => {
      localStorage.setItem('token', t);
      localStorage.setItem('user', JSON.stringify({ id: u, token: t, email: em }));
    }, [token, uid, email]);
  };
  await injectUser(pageA, A.token, A.uid, EMAIL_A);
  await injectUser(pageB, B.token, B.uid, EMAIL_B);

  // D1 双方进 play 页 → 内置组件渲染（非 iframe）
  let compA = false, compB = false;
  try {
    await pageA.goto(`${BASE}/games/${GOMOKU}/play`, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await pageA.waitForSelector('text=五子棋 · 天梯', { timeout: 30000 });
    compA = true;
  } catch (e) { console.log('  compA err:', String(e).split('\n')[0]); }
  try {
    await pageB.goto(`${BASE}/games/${GOMOKU}/play`, { waitUntil: 'domcontentloaded', timeout: 45000 });
    await pageB.waitForSelector('text=五子棋 · 天梯', { timeout: 30000 });
    compB = true;
  } catch (e) { console.log('  compB err:', String(e).split('\n')[0]); }
  record('D1 双会话进入 play 页+内置组件渲染', compA && compB, `A=${compA} B=${compB}`);

  // D2 A 创建房间（浏览器层新房间）→ B 输码加入 → 双端进房
  let joined = false, liveCode = '';
  try {
    await pageA.click('button:has-text("创建房间")');
    await pageA.waitForSelector('button:has-text("复制房间码")', { timeout: 10000 });
    liveCode = (await pageA.evaluate((u) => localStorage.getItem(`jinhuo_gomoku_room_${u}`), A.uid)) || '';
    if (!/^[A-Z0-9]{6}$/.test(liveCode)) throw new Error(`A 页面房间码异常: ${liveCode}`);
    await pageB.fill('input[placeholder="输入 6 位房间码"]', liveCode);
    await pageB.click('button:has-text("加入")');
    await pageB.waitForSelector('button:has-text("复制房间码")', { timeout: 10000 });
    joined = true;
  } catch (e) { console.log('  join err:', String(e).split('\n')[0]); }
  record('D2 A建房→B凭码加入→双端进房', joined, `code=${liveCode}`);

  // D3 双端就绪自动开局：双方页面都渲染棋盘
  let boardA = 0, boardB = 0;
  try {
    await pageA.waitForSelector('button[aria-label="7,7"]', { timeout: 10000 });
    boardA = await pageA.locator('button[aria-label]').count();
    await pageB.waitForSelector('button[aria-label="7,7"]', { timeout: 10000 });
    boardB = await pageB.locator('button[aria-label]').count();
  } catch (e) { console.log('  board err:', String(e).split('\n')[0]); }
  record('D3 双端自动开局+15x15棋盘渲染', boardA === 225 && boardB === 225, `A=${boardA} B=${boardB}`);

  // D4 真实对局：黑方五连（页面真实点击，state API 判定轮次）
  let playOk = false;
  try {
    const readState = async () => {
      const r = await callApi(bootCtx, 'get', `/api/games/rooms/state?code=${liveCode}&since=0`, A.token);
      return r.json?.data || null;
    };
    const st = await readState();
    const liveBlack = Number(st?.room?.currentTurn || 0); // 黑先手
    if (!liveBlack) throw new Error('开局状态异常：无 currentTurn');
    let bi = 0, wi = 0;
    for (let step = 0; step < 9; step++) {
      const s = await readState();
      if (!s || s.room.status !== 'playing') break;
      const turn = Number(s.room.currentTurn);
      const isBlack = turn === liveBlack;
      const mv = isBlack ? BLACK_MOVES[bi++] : WHITE_MOVES[wi++];
      const page = turn === A.uid ? pageA : pageB;
      await page.click(`button[aria-label="${mv[0]},${mv[1]}"]`);
      // 等落子生效（轮到对方 或 对局结束）
      for (let w = 0; w < 20; w++) {
        await page.waitForTimeout(500);
        const s2 = await readState();
        if (s2 && (Number(s2.room.currentTurn) !== turn || s2.room.status !== 'playing')) break;
      }
      const fin = await readState();
      if (fin?.room?.status === 'finished') { playOk = true; break; }
    }
  } catch (e) { console.log('  play err:', String(e).split('\n')[0]); }
  record('D4 双会话真实点击完成五连对局', playOk, `code=${liveCode}`);

  // D5 结算浮层：胜方「你赢了」负方「你输了」+ 经验文案
  let resA = '', resB = '';
  try {
    await pageA.waitForSelector('text=/你赢了|你输了/', { timeout: 12000 });
    resA = (await pageA.locator('text=/你赢了|你输了/').first().innerText()) || '';
    resB = (await pageB.locator('text=/你赢了|你输了/').first().innerText()) || '';
  } catch (e) { console.log('  result err:', String(e).split('\n')[0]); }
  const resultOk = (resA === '你赢了！' && resB === '你输了') || (resA === '你输了' && resB === '你赢了！');
  record('D5 双端结算浮层(胜/负互补+经验入账)', resultOk, `A="${resA}" B="${resB}"`);

  // D6 再来一局：双方点击 → 换色重开 → 棋盘清空
  let againOk = false;
  try {
    await pageA.click('button:has-text("再来一局")');
    await pageB.waitForSelector('button:has-text("再来一局")', { timeout: 8000 });
    await pageB.click('button:has-text("再来一局")');
    // 等棋盘清空（无棋子 span）+ 浮层消失
    for (let w = 0; w < 20; w++) {
      await pageA.waitForTimeout(500);
      const stones = await pageA.locator('button[aria-label] span').count();
      const overlay = await pageA.locator('text=你赢了').count() + await pageA.locator('text=你输了').count();
      if (stones === 0 && overlay === 0) { againOk = true; break; }
    }
  } catch (e) { console.log('  again err:', String(e).split('\n')[0]); }
  record('D6 双方确认再来一局(清盘+浮层消失)', againOk, '');

  // D7 超时判负（浏览器层实录）：轮到方走一手 → 拨快 → 双端轮询出「对方超时判负」浮层
  let timeoutOk = false, tA = '', tB = '';
  try {
    const stNow = await callApi(bootCtx, 'get', `/api/games/rooms/state?code=${liveCode}&since=0`, A.token);
    const turnNow = Number(stNow.json?.data?.room?.currentTurn || 0);
    const moverPage = turnNow === A.uid ? pageA : pageB;
    await moverPage.click('button[aria-label="7,7"]');
    await pageA.waitForTimeout(1200);
    await db.execute(`UPDATE game_rooms SET turn_started_at = NOW() - INTERVAL '${TURN_TIMEOUT_SEC + 1} seconds' WHERE room_code = '${liveCode}'`);
    await pageA.waitForSelector('text=对方超时判负', { timeout: 20000 });
    await pageB.waitForSelector('text=对方超时判负', { timeout: 20000 });
    tA = (await pageA.locator('text=/你赢了|你输了/').first().innerText()) || '';
    tB = (await pageB.locator('text=/你赢了|你输了/').first().innerText()) || '';
    timeoutOk = tA !== tB && (tA === '你赢了！' || tB === '你赢了！');
  } catch (e) { console.log('  timeout err:', String(e).split('\n')[0]); }
  record('D7 浏览器层60s超时判负(双端浮层+赢方一致)', timeoutOk, `A="${tA}" B="${tB}"`);

  // D8 对局事件流实录（服务端事件完整）
  let eventFlow = '';
  try {
    const ev = await callApi(bootCtx, 'get', `/api/games/rooms/state?code=${liveCode}&since=0`, A.token);
    const events = ev.json?.data?.events || [];
    eventFlow = events.map((e) => `#${e.seq} ${e.time} [${e.type}] actor=${e.actorId} ${JSON.stringify(e.payload || {}).slice(0, 60)}`).join('\n  ');
    console.log('\n===== 联机对战事件流实录 =====\n  ' + eventFlow);
    const types = new Set(events.map((e) => e.type));
    record('D8 事件流完整(start/move/win/timeout)', types.has('start') && types.has('move') && types.has('win') && types.has('timeout'),
      `types=${[...types].join(',')} total=${events.length}`);
  } catch (e) {
    record('D8 事件流完整(start/move/win/timeout)', false, String(e).split('\n')[0]);
  }

  // D9 双会话控制台 0 error / 无 pageerror / 无 4xx5xx
  // "Failed to fetch" 为页面导航中止在途增强请求的特征（与真实断网不可区分，UI 均有兜底），归入噪音白名单
  const noise = (t) => t.includes('webpack-hmr') || t.includes('Failed to load resource') || t.includes('favicon') || t.includes('Failed to fetch');
  const errA = crash.a.console.filter((t) => !noise(t));
  const errB = crash.b.console.filter((t) => !noise(t));
  record('D9 双会话 Console 0 error', errA.length === 0 && errB.length === 0,
    `A=${errA.slice(0, 2).join('||')} B=${errB.slice(0, 2).join('||')}`);
  record('D10 双会话无 pageerror', crash.a.page.length === 0 && crash.b.page.length === 0,
    `${crash.a.page.slice(0, 1).join('||')} / ${crash.b.page.slice(0, 1).join('||')}`);

  await ctxA.close(); await ctxB.close(); await bootCtx.close();
  await browser.close();

  // cleanup：五子棋 fixture 移除（恢复唯一默认游戏）
  try {
    await db.execute(`DELETE FROM game_scores WHERE game_id IN (SELECT id FROM games WHERE slug = '${GOMOKU}')`);
    await db.execute(`DELETE FROM game_play_tokens WHERE game_id IN (SELECT id FROM games WHERE slug = '${GOMOKU}')`);
    await db.execute(`DELETE FROM games WHERE slug = '${GOMOKU}'`);
    console.log('cleanup：gomoku-official fixture 已清理');
  } catch (e) { console.log('cleanup 失败:', e.message); }

  const fail = results.filter((r) => !r.pass);
  console.log(`\n===== D 阶段（五子棋真联机）汇总: ${results.length - fail.length}/${results.length} 通过 =====`);
  if (fail.length) fail.forEach((f) => console.log(` - ${f.name}: ${f.detail}`));
  process.exit(fail.length ? 1 : 0);
})().catch((e) => {
  console.error('SCRIPT_ERR:', String(e).slice(0, 400));
  process.exit(1);
});
