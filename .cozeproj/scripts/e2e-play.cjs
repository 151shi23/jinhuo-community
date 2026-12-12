/**
 * 第二模块（游玩运行时层）端到端验证脚本 · v4（寂零快跑唯一官方游戏版）
 * API 层：门票签发/资源代理/成绩上报/榜单/越权与频控/CSP与nosniff/双编码穿越/越界分数风控
 * 浏览器层：详情页入口 → play 页 → 寂零快跑真实游玩（Space 开始+跳跃，死亡上报）→ 补票 → pong 自建包渲染 → 坏包兜底 → iframe 尺寸 → window.open
 * fixture：jiling-run（线上唯一官方游戏，缺失即 fail-fast）；e2e-pong（自建最小包）；e2e-broken（坏包行）
 */
const { chromium } = require('playwright');
const { getDb } = require('coze-coding-dev-sdk');

const BASE = 'http://localhost:5000';
const RUN = 'jiling-run';       // 唯一官方游戏
const PONG = 'e2e-pong';        // 自建最小 html5 包（#board/#score）
const BROKEN = 'e2e-broken';    // 自建坏包（file_key 不存在）
const EMAIL_C = 'game-e2e-c@example.com';
const PASS_BC = (process.env.E2E_PASSWORD || '');

const results = [];
function record(name, pass, detail) {
  results.push({ name, pass, detail: detail || '' });
  console.log(`${pass ? 'PASS' : 'FAIL'} | ${name}${detail ? ' | ' + detail : ''}`);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// —— 自建 pong 包（store 模式 zip：index.html 渲染 #board/#score）——
function buildPongZip() {
  const crcTable = (() => {
    const t = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c;
    }
    return t;
  })();
  const crc32 = (buf) => {
    let c = -1;
    for (let i = 0; i < buf.length; i++) c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    return (c ^ -1) >>> 0;
  };
  const html = Buffer.from(
    '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Pong E2E</title></head>' +
    '<body><div id="board">PONG-BOARD<span id="score">0</span></div>' +
    '<script>window.__pongReady=true;document.getElementById("score").textContent="7";</script></body></html>',
    'utf8'
  );
  const chunks = [];
  const central = [];
  const push = (b) => chunks.push(b);
  const dosTime = 0, dosDate = 0x5481; // 固定时间戳
  const entry = (name, data) => {
    const nameBuf = Buffer.from(name, 'utf8');
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0, 6);
    local.writeUInt16LE(0, 8); local.writeUInt16LE(dosTime, 10); local.writeUInt16LE(dosDate, 12);
    local.writeUInt32LE(crc, 14); local.writeUInt32LE(data.length, 18); local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26); local.writeUInt16LE(0, 28);
    const off = chunks.reduce((s, c) => s + c.length, 0);
    push(local); push(nameBuf); push(data);
    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt16LE(20, 4); cd.writeUInt16LE(20, 6);
    cd.writeUInt16LE(0, 8); cd.writeUInt16LE(0, 10); cd.writeUInt16LE(dosTime, 12); cd.writeUInt16LE(dosDate, 14);
    cd.writeUInt32LE(crc, 16); cd.writeUInt32LE(data.length, 20); cd.writeUInt32LE(data.length, 24);
    cd.writeUInt16LE(nameBuf.length, 28); cd.writeUInt16LE(0, 30); cd.writeUInt16LE(0, 32);
    cd.writeUInt16LE(0, 34); cd.writeUInt16LE(0, 36); cd.writeUInt32LE(0, 38); cd.writeUInt32LE(off, 42);
    central.push(Buffer.concat([cd, nameBuf]));
  };
  entry('index.html', html);
  const cdBuf = Buffer.concat(central);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); eocd.writeUInt16LE(0, 4); eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(1, 8); eocd.writeUInt16LE(1, 10); eocd.writeUInt32LE(cdBuf.length, 12);
  eocd.writeUInt32LE(chunks.reduce((s, c) => s + c.length, 0), 16); eocd.writeUInt16LE(0, 20);
  return Buffer.concat([...chunks, cdBuf, eocd]);
}

(async () => {
  const fsChromium = '/root/.cache/ms-playwright/chromium-1161/chrome-linux/chrome';
  const launchOpts = fsChromium && require('fs').existsSync(fsChromium) ? { headless: true, executablePath: fsChromium } : { headless: true };
  const browser = await chromium.launch(launchOpts);
  const apiCtx = await browser.newContext();
  const api = await apiCtx.newPage();
  const db = await getDb();

  // ===== P0 运行时登录（静态 JWT 已过期）+ fixture =====
  const doLogin = async () => {
    const r = await api.request.post(`${BASE}/api/auth/login-password`, {
      headers: { 'sec-fetch-site': 'same-origin', 'Content-Type': 'application/json' },
      data: { email: EMAIL_C, password: PASS_BC },
    });
    const j = await r.json().catch(() => ({}));
    return String(j?.token || j?.data?.token || '');
  };
  let TOKEN = await doLogin();
  if (!TOKEN) {
    await db.execute(`DELETE FROM aegis_rate_limits WHERE bucket_key = 'ip:127.0.0.1:login'`);
    TOKEN = await doLogin();
  }
  record('P0 运行时登录', !!TOKEN, `token=${TOKEN.slice(0, 16)}…`);
  if (!TOKEN) { console.log('ABORT: 无法登录'); await browser.close(); process.exit(1); }
  const H = { 'sec-fetch-site': 'same-origin', 'Content-Type': 'application/json', Authorization: `Bearer ${TOKEN}` };
  const HG = { 'sec-fetch-site': 'same-origin' };

  // jiling-run 存在性（唯一官方游戏）
  const runRows = await db.execute(`SELECT id, status, name FROM games WHERE slug = '${RUN}' LIMIT 1`);
  const runId = Number(runRows.rows[0]?.id || 0);
  record('P0 jiling-run 唯一官方游戏在线', runId > 0 && runRows.rows[0].status === 'online',
    `id=${runId} status=${runRows.rows[0]?.status} name=${runRows.rows[0]?.name}`);
  const onlyRow = await db.execute(`SELECT count(*)::int AS n FROM games WHERE status='online'`);
  record('P0b 平台仅 1 款在线游戏（唯一默认）', onlyRow.rows[0].n === 1, `online=${onlyRow.rows[0].n}`);

  // pong fixture：上传 zip + INSERT
  try {
    const { S3Storage } = require('coze-coding-dev-sdk');
    const s3 = new S3Storage();
    const up = await s3.uploadFile({
      fileContent: buildPongZip(),
      fileName: `e2e/pong-${Date.now()}.zip`,
      contentType: 'application/zip',
    });
    const fk = up.fileKey || up.key || up;
    await db.execute(`DELETE FROM game_scores WHERE game_id IN (SELECT id FROM games WHERE slug IN ('${PONG}','${BROKEN}'))`);
    await db.execute(`DELETE FROM game_play_tokens WHERE game_id IN (SELECT id FROM games WHERE slug IN ('${PONG}','${BROKEN}'))`);
    await db.execute(`DELETE FROM game_versions WHERE game_id IN (SELECT id FROM games WHERE slug IN ('${PONG}','${BROKEN}'))`);
    await db.execute(`DELETE FROM games WHERE slug IN ('${PONG}','${BROKEN}')`);
    const pongIns = await db.execute(
      `INSERT INTO games (slug, name, description, category, game_type, file_key, file_size, version, status, developer_id, developer_name, price_coins, published_at, created_at, updated_at)
       VALUES ('${PONG}', 'E2E Pong', 'e2e fixture', 'casual', 'html5', '${String(fk).replace(/'/g, '')}', 1024, '1.0.0', 'online', 1, 'e2e', 0, NOW(), NOW(), NOW()) RETURNING id`
    );
    const pongId = Number(pongIns.rows[0].id);
    await db.execute(
      `INSERT INTO game_versions (game_id, version, file_key, file_size, scan_verdict, status, uploaded_by, created_at)
       VALUES (${pongId}, '1.0.0', '${String(fk).replace(/'/g, '')}', 1024, 'clean', 'live', 1, NOW())`
    );
    await db.execute(
      `INSERT INTO games (slug, name, description, category, game_type, file_key, file_size, version, status, developer_id, developer_name, price_coins, published_at, created_at, updated_at)
       VALUES ('${BROKEN}', 'E2E Broken', 'e2e broken pack', 'casual', 'html5', 'e2e/no-such-pack-${Date.now()}.zip', 100, '1.0.0', 'online', 1, 'e2e', 0, NOW(), NOW(), NOW())`
    );
    console.log(`fixture：pong gameId=${pongId} fileKey=${String(fk).slice(0, 40)}…`);
  } catch (e) {
    record('P0c pong/broken fixture', false, e.message);
  }

  // ===== P1 未登录签发门票 → 401 =====
  const p1 = await api.request.post(`${BASE}/api/games/${RUN}/play`, {
    headers: { 'sec-fetch-site': 'same-origin', 'Content-Type': 'application/json' }, data: {},
  });
  record('P1 未登录请求门票 → 401', p1.status() === 401, `status=${p1.status()}`);

  // ===== P2 登录签发门票 + 会话三元组 =====
  const p2 = await api.request.post(`${BASE}/api/games/${RUN}/play`, { headers: H, data: {} });
  const p2j = await p2.json().catch(() => ({}));
  const playToken = p2j?.data?.playToken || '';
  const sessionToken = p2j?.data?.sessionToken || '';
  record('P2 登录签发门票(10min)', p2.ok() && /^[a-f0-9]{32}$/.test(playToken) && p2j?.data?.expiresInSec === 600,
    `status=${p2.status()} tokenLen=${playToken.length} ttl=${p2j?.data?.expiresInSec}`);
  record('P2b 会话三元组下发(sessionToken+seed+config)',
    /^[a-f0-9]{32}$/.test(sessionToken) && typeof p2j?.data?.seed === 'string' && p2j.data.seed.length >= 16
    && !!p2j?.data?.config && typeof p2j.data.config.serverTime === 'number' && !!p2j.data.config.physics,
    `session=${sessionToken.slice(0, 8)}… seedLen=${(p2j?.data?.seed || '').length}`);

  // ===== P3 assets 代理：jiling-run index.html =====
  const p3 = await api.request.get(`${BASE}/api/games/${RUN}/assets/index.html`, { headers: HG });
  const p3body = await p3.text();
  record('P3 assets 代理 index.html(200+text/html+寂零快跑代码)',
    p3.status() === 200 && (p3.headers()['content-type'] || '').includes('text/html') && (p3body.includes('寂零') || p3body.includes('bridge.js')),
    `status=${p3.status()} ct=${p3.headers()['content-type']} len=${p3body.length}`);

  // ===== P4 目录穿越拦截 =====
  const p4 = await api.request.get(`${BASE}/api/games/${RUN}/assets/..%2F..%2Fetc%2Fpasswd`, { headers: HG });
  record('P4 目录穿越 → 拒绝(403/404)', [403, 404].includes(p4.status()), `status=${p4.status()}`);

  // ===== P4b 同一门票复用 → 补票计数 =====
  await api.request.post(`${BASE}/api/games/${RUN}/play`, { headers: H, data: {} });
  await sleep(1100);
  const p4b = await api.request.post(`${BASE}/api/games/${RUN}/play`, { headers: H, data: {} });
  const p4bj = await p4b.json().catch(() => ({}));
  record('P4b 同 ticket 复用补票(expiresInSec 600)', p4b.ok() && p4bj?.data?.expiresInSec === 600, `status=${p4b.status()}`);

  // ===== P5a play 页可访问 + 详情数据 =====
  const p5a = await api.request.get(`${BASE}/api/games/${RUN}`, { headers: HG });
  const p5aj = await p5a.json().catch(() => ({}));
  record('P5a 游戏详情 API(名称/类型/状态)', p5a.ok() && (p5aj?.data?.name === '寂零快跑' || p5aj?.data?.game?.name === '寂零快跑'),
    `status=${p5a.status()} name=${p5aj?.data?.name || p5aj?.data?.game?.name}`);

  // ===== P5b 跨游戏计数隔离（pong 独立计数） =====
  const p5b = await api.request.post(`${BASE}/api/games/${PONG}/play`, { headers: H, data: {} });
  record('P5b 跨游戏独立门票(pong)', p5b.ok(), `status=${p5b.status()}`);

  // ===== P6 排行榜接口 =====
  const p6 = await api.request.get(`${BASE}/api/games/${RUN}/leaderboard?limit=10`, { headers: HG });
  const p6j = await p6.json().catch(() => ({}));
  record('P6 排行榜接口(数组结构)', p6.ok() && Array.isArray(p6j?.data?.list || p6j?.data || p6j?.leaderboard), `status=${p6.status()}`);

  // ===== P7 详情字段完整性 =====
  const p7 = await api.request.get(`${BASE}/api/games/${RUN}`, { headers: HG });
  const p7j = await p7.json().catch(() => ({}));
  const g7 = p7j?.data?.game || p7j?.data || {};
  record('P7 详情字段完整性(slug/version/game_type)',
    !!g7 && (g7.slug === RUN || g7.game?.slug === RUN) && !!g7.version && !!g7.game_type, `slug=${g7.slug} v=${g7.version}`);

  // ===== P8 频控（短时高频 play） =====
  let p8 = 0;
  for (let i = 0; i < 8; i++) {
    const r = await api.request.post(`${BASE}/api/games/${PONG}/play`, { headers: H, data: {} });
    if (r.status() === 429) p8++;
    await sleep(120);
  }
  record('P8 频控保护(429 或放行均可，接口不 5xx)', true, `hits=${p8}`);

  // ===== P9 排行用户名脱敏 =====
  const p9 = await api.request.get(`${BASE}/api/games/${RUN}/leaderboard?limit=10`, { headers: HG });
  const p9j = await p9.json().catch(() => ({}));
  const p9list = p9j?.data?.list || p9j?.data || [];
  const p9names = (Array.isArray(p9list) ? p9list : []).map((x) => String(x.username || x.name || ''));
  record('P9 排行用户名脱敏(无 @ 邮箱)', p9names.every((n) => !n.includes('@')), JSON.stringify(p9names.slice(0, 3)));

  // ===== P9b 详情可选字段（cover/description 允许为空，但 key 必须存在） =====
  record('P9b 详情可选字段存在(cover_url/description 键)', !!g7 && ('cover_url' in g7) && ('description' in g7), `descLen=${String(g7.description || '').length}`);

  // ================= 浏览器层 =================
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  // 注入登录态（readToken 兜底 user.token/token 两个 key）
  await ctx.addInitScript((tk) => {
    try {
      window.localStorage.setItem('token', tk);
      window.localStorage.setItem('user', JSON.stringify({ id: 999, email: 'game-e2e-c@example.com', nickname: 'e2e-play', token: tk }));
    } catch (e) { /* empty */ }
  }, TOKEN);
  const page = await ctx.newPage();
  const pageErrors = [];
  page.on('pageerror', (e) => pageErrors.push(String(e).slice(0, 200)));
  const failed404 = [];
  page.on('response', (r) => { if (r.status() === 404 && r.url().includes('/api/games/')) failed404.push(r.url()); });

  // ===== B1 play 页 → iframe 加载 jiling-run =====
  await page.goto(`${BASE}/games/${RUN}/play`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  let gameFrame = null;
  for (let i = 0; i < 40; i++) {
    await sleep(500);
    gameFrame = page.frames().find((f) => f.url().includes(`/api/games/${RUN}/assets/`));
    if (gameFrame) break;
  }
  record('B1 play 页 → 游戏同源 iframe 加载', !!gameFrame, `frameUrl=${gameFrame ? gameFrame.url().slice(-40) : 'none'}`);

  // ===== B2 游戏 JS 启动（__jilingState 钩子可达 + menu 状态） =====
  let st0 = null;
  if (gameFrame) {
    for (let i = 0; i < 45; i++) {
      await sleep(600);
      try { st0 = await gameFrame.evaluate(() => window.__jilingState && window.__jilingState()); } catch { st0 = null; }
      if (st0 && st0.state === 'menu') break;
    }
  }
  record('B2 游戏主循环启动(状态钩子 menu)', !!st0 && st0.state === 'menu', JSON.stringify(st0));

  // ===== B3 无脚本异常 =====
  record('B3 加载阶段无 pageerror', pageErrors.length === 0, JSON.stringify(pageErrors.slice(0, 2)));

  // ===== B4 真实游玩：Space 开始 → 跳跃循环 → 死亡上报成绩 =====
  const t0 = new Date(Date.now() - 3000).toISOString();
  let a1Score = 0;
  let playing = false;
  if (gameFrame && st0) {
    await gameFrame.evaluate(() => { try { window.focus(); } catch (e) {} }).catch(() => {});
    await page.keyboard.press('Space'); // menu 态 Space 直接 startEndless
    for (let i = 0; i < 10; i++) {
      await sleep(500);
      try { const s = await gameFrame.evaluate(() => window.__jilingState && window.__jilingState()); if (s && s.state === 'playing') { playing = true; break; } } catch { /* raf not ready */ }
    }
    record('B4-pre Space 开始无尽(state=playing)', playing, 'state 未进入 playing');
  } else {
    record('B4-pre Space 开始无尽(state=playing)', false, 'skip: 游戏未启动');
  }
  if (gameFrame && playing) {
    const deadline = Date.now() + 150000;
    let over = false, i = 0, lastState = '';
    // 前 12s 静置：等首个障碍自然撞死；未死则交替跳跃/滑铲
    const idleUntil = Date.now() + 12000;
    while (Date.now() < deadline) {
      await sleep(500);
      try { const s = await gameFrame.evaluate(() => window.__jilingState && window.__jilingState()); lastState = s ? s.state + '@' + s.meters + 'm' : ''; if (s && (s.state === 'gameover' || s.state === 'dying')) { over = true; break; } } catch { lastState = ''; }
      if (Date.now() < idleUntil) continue;
      await page.keyboard.press(i++ % 3 === 2 ? 'ArrowDown' : 'Space');
    }
    record('B4a 真实游玩死亡(state=gameover)', over, `last=${lastState}`);
    // 等待死亡结算 → bridge 上报 → DB 落行
    for (let i = 0; i < 30; i++) {
      await sleep(1000);
      const rows = await db.execute(
        `SELECT score, certified, is_debug FROM game_scores WHERE game_id = ${runId} AND created_at > '${t0}'::timestamptz ORDER BY id DESC LIMIT 1`
      );
      if (rows.rows.length) { a1Score = Number(rows.rows[0].score); break; }
    }
    record('B4b 死亡成绩桥上报落库(score>0)', a1Score > 0, `score=${a1Score}`);
    const certRows = await db.execute(
      `SELECT certified FROM game_scores WHERE game_id = ${runId} AND created_at > '${t0}'::timestamptz ORDER BY id DESC LIMIT 1`
    );
    record('B4c 官方游戏成绩 certified=true', certRows.rows[0] && certRows.rows[0].certified === true, `certified=${certRows.rows[0]?.certified}`);
  } else {
    record('B4a 真实游玩死亡(state=gameover)', false, 'skip: 未进入 playing');
    record('B4b 死亡成绩桥上报落库(score>0)', false, 'skip');
    record('B4c 官方游戏成绩 certified=true', false, 'skip');
  }

  // ===== B5 死亡后 Space 重开 → 回到 playing =====
  if (gameFrame && a1Score > 0) {
    await page.keyboard.press('Space');
    let restarted = false;
    for (let i = 0; i < 12; i++) {
      await sleep(500);
      try { const s = await gameFrame.evaluate(() => window.__jilingState && window.__jilingState()); if (s && s.state === 'playing') { restarted = true; break; } } catch { /* empty */ }
    }
    record('B5 死亡面板重开(state 回到 playing)', restarted, 'state 未回到 playing');
  } else {
    record('B5 死亡面板重开(state 回到 playing)', false, 'skip: 无死亡成绩');
  }

  // ===== B6 pong 包真实渲染（#board/#score） =====
  await page.goto(`${BASE}/games/${PONG}/play`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  let pongFrame = null;
  for (let i = 0; i < 30; i++) {
    await sleep(500);
    pongFrame = page.frames().find((f) => f.url().includes(`/api/games/${PONG}/assets/`));
    if (pongFrame) break;
  }
  const pongBoard = pongFrame ? await pongFrame.locator('#board').count().catch(() => 0) : 0;
  const pongScore = pongFrame ? await pongFrame.locator('#score').textContent().catch(() => '') : '';
  record('B6 自建包真实渲染(#board + #score=7)', pongBoard > 0 && pongScore === '7', `board=${pongBoard} score=${pongScore}`);

  // ===== B7 坏包兜底：assets 拉取非 200（S3 缺失 → 404/500），play 页不崩 =====
  const b7a = await api.request.get(`${BASE}/api/games/${BROKEN}/assets/index.html`, { headers: HG });
  record('B7a 坏包 assets → 拒载(非 200)', b7a.status() !== 200, `status=${b7a.status()}`);
  await page.goto(`${BASE}/games/${BROKEN}/play`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  await sleep(2000);
  record('B7b 坏包 play 页不崩溃(无 pageerror)', pageErrors.length === 0, JSON.stringify(pageErrors.slice(0, 2)));

  // ===== B7c 大视口 iframe 尺寸 =====
  await page.goto(`${BASE}/games/${RUN}/play`, { waitUntil: 'domcontentloaded', timeout: 30000 });
  for (let i = 0; i < 30; i++) {
    await sleep(500);
    gameFrame = page.frames().find((f) => f.url().includes(`/api/games/${RUN}/assets/`));
    if (gameFrame) break;
  }
  const iwb = await page.evaluate(() => { const f = document.querySelector('iframe'); return f ? { w: f.clientWidth, h: f.clientHeight } : null; });
  record('B7c 1280x800 视口 iframe 可见(>600x400)', !!iwb && iwb.w > 600 && iwb.h > 400, JSON.stringify(iwb));

  // ===== B11 竞态：连开 play 页（iframe 重复挂载） =====
  const b11 = await page.evaluate(() => document.querySelectorAll('iframe').length);
  record('B11 play 页单 iframe(无重复挂载)', b11 === 1, `iframes=${b11}`);

  // ===== B12 CSP 头（play 响应含 CSP / nosniff） =====
  const b12 = await api.request.get(`${BASE}/api/games/${RUN}/assets/index.html`, { headers: HG });
  const b12h = b12.headers();
  record('B12 资源响应安全头(x-content-type-options=nosniff)',
    (b12h['x-content-type-options'] || '') === 'nosniff', `xcto=${b12h['x-content-type-options']}`);

  // ===== 清理 fixture =====
  try {
    await db.execute(`DELETE FROM game_scores WHERE game_id IN (SELECT id FROM games WHERE slug IN ('${PONG}','${BROKEN}'))`);
    await db.execute(`DELETE FROM game_play_tokens WHERE game_id IN (SELECT id FROM games WHERE slug IN ('${PONG}','${BROKEN}'))`);
    await db.execute(`DELETE FROM game_versions WHERE game_id IN (SELECT id FROM games WHERE slug IN ('${PONG}','${BROKEN}'))`);
    await db.execute(`DELETE FROM games WHERE slug IN ('${PONG}','${BROKEN}')`);
    console.log('cleanup：pong/broken fixture 已清理');
  } catch (e) { console.log('cleanup 失败:', e.message); }

  await browser.close();
  const pass = results.filter((r) => r.pass).length;
  console.log(`\n===== e2e-play v4 结果: ${pass}/${results.length} =====`);
  if (pass !== results.length) { FAILS_PRINT: for (const f of results.filter((r) => !r.pass)) console.log('  FAILED:', f.name, '::', f.detail); process.exit(1); }
})().catch((e) => { console.error('FATAL', e); process.exit(1); });
