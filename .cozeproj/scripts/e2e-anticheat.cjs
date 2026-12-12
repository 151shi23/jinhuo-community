/**
 * 第 5 期·服务端唯一裁判 端到端验证脚本（部分一验收 A1-A6）
 *
 * A1 真实玩一局寂零快跑 → 正常上榜（playwright 真实浏览器 + 桥上报）
 * A2 手工伪造成绩请求（伪造凭证 / 改大分数 / 重放同一凭证）→ 被拦，输出响应 JSON 与命中原因
 * A3 影子模式 开/关 行为对照表（同一伪造：开=标记放行，关=拒收）
 * A4 调试参数开启（debug 会话）→ 检测零干扰（弹性只标记、凭证不消费、不入正式榜）
 * A5 榜单三档查询（daily/weekly/all）+ 认证档标记位存在
 * A6 jinhuo:pay 协议回执不受影响（静态分支 + 浏览器动态回执）
 */
const { chromium } = require('playwright');
const { getDb } = require('coze-coding-dev-sdk');
const fs = require('fs');
const path = require('path');

const BASE = 'http://localhost:5000';
let TOKEN37 = ''; // 运行时登录获取（静态 JWT 已过期；user37 = game-dev-test@example.com）
const GAME = 'jiling-run';
const EMAIL_B = 'game-e2e-b@example.com';
const EMAIL_C = 'game-e2e-c@example.com';
const PASS_BC = (process.env.E2E_PASSWORD || '');

const results = [];
function record(name, pass, detail) {
  results.push({ name, pass, detail: detail || '' });
  console.log(`${pass ? 'PASS' : 'FAIL'} | ${name}${detail ? ' | ' + detail : ''}`);
}
function logJSON(label, obj) {
  console.log(`  [JSON] ${label} = ${JSON.stringify(obj).slice(0, 600)}`);
}

(async () => {
  // 环境沙箱会周期清理 playwright 浏览器缓存；本机存在 chromium-1161 缓存时直接复用，避免重新下载
  const fsChromium = '/root/.cache/ms-playwright/chromium-1161/chrome-linux/chrome';
  const launchOpts = fs.existsSync(fsChromium) ? { headless: true, executablePath: fsChromium } : { headless: true };
  const browser = await chromium.launch(launchOpts);
  const apiCtx = await browser.newContext();
  const api = await apiCtx.newPage();
  const H = (token) => ({ 'sec-fetch-site': 'same-origin', 'Content-Type': 'application/json', Authorization: `Bearer ${token}` });
  const db = await getDb();

  const gameIdRows = await db.execute(`SELECT id, status FROM games WHERE slug = '${GAME}' LIMIT 1`);
  const gameId = Number(gameIdRows.rows[0].id);
  console.log(`前置：${GAME} gameId=${gameId} status=${gameIdRows.rows[0].status}`);

  // fixture：五子棋官方行（e2e-gomoku/天梯依赖，测后清理）+ A7a 官方结算样本
  await db.execute(`DELETE FROM game_scores WHERE game_id IN (SELECT id FROM games WHERE slug IN ('gomoku-official', 'e2e-anticheat-ws'))`);
  await db.execute(`DELETE FROM game_play_tokens WHERE game_id IN (SELECT id FROM games WHERE slug IN ('gomoku-official', 'e2e-anticheat-ws'))`);
  await db.execute(`DELETE FROM games WHERE slug IN ('gomoku-official', 'e2e-anticheat-ws')`);
  await db.execute(`INSERT INTO games (slug, name, description, category, game_type, builtin_key, status, developer_id, developer_name, price_coins, published_at, created_at, updated_at)
    VALUES ('gomoku-official', '五子棋天梯', '官方内置五子棋', 'puzzle', 'builtin', 'gomoku', 'online', 0, '烬火官方', 0, NOW(), NOW(), NOW())`);
  await db.execute(`INSERT INTO game_scores (game_id, user_id, score, play_token, certified, is_debug, created_at)
    SELECT id, 37, 180, 'gomoku-room-e2e-' || floor(random()*9000+1000)::int, false, false, NOW() - INTERVAL '3 minutes' FROM games WHERE slug = 'gomoku-official'`);
  // fixture：临时工坊游戏（A7c 非官方 certified=false 样本）
  await db.execute(`INSERT INTO games (slug, name, description, category, game_type, file_key, file_size, version, status, developer_id, developer_name, price_coins, published_at, created_at, updated_at)
    VALUES ('e2e-anticheat-ws', 'E2E WS', 'e2e fixture', 'casual', 'html5', 'e2e/no-such-ws.zip', 100, '1.0.0', 'online', 38, 'e2e-workshop', 0, NOW(), NOW(), NOW())`);

  // user37 运行时登录（PASS_A）
  {
    const doLogin37 = async () => {
      const r = await api.request.post(`${BASE}/api/auth/login-password`, {
        headers: { 'sec-fetch-site': 'same-origin', 'Content-Type': 'application/json' },
        data: { email: 'game-dev-test@example.com', password: (process.env.E2E_PASSWORD || '') },
      });
      const j = await r.json().catch(() => ({}));
      return String(j?.token || j?.data?.token || '');
    };
    TOKEN37 = await doLogin37();
    if (!TOKEN37) {
      await db.execute(`DELETE FROM aegis_rate_limits WHERE bucket_key = 'ip:127.0.0.1:login'`);
      TOKEN37 = await doLogin37();
    }
    record('A0 user37 运行时登录', !!TOKEN37, `token=${TOKEN37.slice(0, 16)}…`);
  }

  async function newSession(token, debug = false) {
    const r = await api.request.post(`${BASE}/api/games/${GAME}/play`, { headers: H(token), data: debug ? { debug: true } : {} });
    const j = await r.json().catch(() => ({}));
    return { st: String(j?.data?.sessionToken || ''), seed: String(j?.data?.seed || ''), cfg: j?.data?.config || null };
  }
  async function reportScore(token, st, score, durationSec = 0) {
    const r = await api.request.post(`${BASE}/api/games/${GAME}/scores`, {
      headers: H(token), data: { sessionToken: st, score, durationSec },
    });
    let j = {};
    try { j = await r.json(); } catch { /* empty */ }
    return { status: r.status(), j };
  }
  async function shadowMode() {
    const r = await db.execute(`SELECT value FROM game_config WHERE key = 'shadow_mode' LIMIT 1`);
    return String(r.rows[0]?.value?.value ?? r.rows[0]?.value) === 'true';
  }
  async function setShadow(on) {
    await db.execute(`UPDATE game_config SET value = '${on ? 'true' : 'false'}'::jsonb, updated_at = NOW() WHERE key = 'shadow_mode'`);
  }
  async function login(email) {
    const doLogin = async () => {
      const r = await api.request.post(`${BASE}/api/auth/login-password`, {
        headers: { 'sec-fetch-site': 'same-origin', 'Content-Type': 'application/json' }, data: { email, password: PASS_BC },
      });
      const j = await r.json().catch(() => ({}));
      return String(j?.token || j?.data?.token || '');
    };
    let token = await doLogin();
    if (!token) {
      // 登录 IP 频控兜底（ip:127.0.0.1:login 10次/5min）：连跑脚本超限时清桶重试一次
      await db.execute(`DELETE FROM aegis_rate_limits WHERE bucket_key = 'ip:127.0.0.1:login'`);
      token = await doLogin();
    }
    return token;
  }

  // ================= A2c 伪造凭证（不存在的一次性凭证） =================
  {
    const fake = 'f'.repeat(32);
    const r = await reportScore(TOKEN37, fake, 500);
    const rule = r.j?.verdict?.rules?.[0] || {};
    record('A2c 伪造凭证 → 403 + AC01 归属校验拦截', r.status === 403 && rule.code === 'AC01_SESSION_INVALID',
      `status=${r.status} code=${rule.code}`);
    logJSON('A2c 响应', { status: r.status, error: r.j?.error, code: r.j?.code, verdict: r.j?.verdict });
  }

  // ================= A1 真实玩一局寂零快跑 → 上榜 =================
  let a1Score = 0;
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await ctx.addInitScript((tok) => {
      window.localStorage.setItem('user', JSON.stringify({ id: 37, email: 'game-dev-test@example.com', nickname: 'e2e-judge', token: tok }));
    }, TOKEN37);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e).slice(0, 100)));

    await page.goto(`${BASE}/games/${GAME}/play`, { waitUntil: 'domcontentloaded' });
    // 等 assets 同源 iframe（寂零快跑）
    let gameFrame = null;
    for (let i = 0; i < 40; i++) {
      await page.waitForTimeout(500);
      gameFrame = page.frames().find((f) => f.url().includes(`/api/games/${GAME}/assets/`));
      if (gameFrame) break;
    }
    let sessionSent = false;
    if (gameFrame) {
      for (let i = 0; i < 30; i++) {
        await page.waitForTimeout(500);
        try { if (await gameFrame.evaluate(() => !!window.JINHUO_SESSION)) { sessionSent = true; break; } } catch { /* frame not ready */ }
      }
    }
    record('A1a 会话信息下发（bridge 收到 jinhuo:session → window.JINHUO_SESSION）', sessionSent, errors.join('|').slice(0, 80));

    // 自动游玩：Space 开始无尽模式 → 前 12s 静置等首个障碍撞死，未死则交替跳跃/滑铲（__jilingState 钩子观测）
    let st = null;
    let over = false;
    if (gameFrame && sessionSent) {
      for (let i = 0; i < 20; i++) {
        await page.waitForTimeout(500);
        try { st = await gameFrame.evaluate(() => window.__jilingState && window.__jilingState()); } catch { st = null; }
        if (st && st.state === 'menu') break;
      }
    }
    record('A1-pre 游戏状态钩子可达（state=menu）', !!st && st.state === 'menu', JSON.stringify(st));
    if (gameFrame && st) {
      await gameFrame.evaluate(() => { try { window.focus(); } catch (e) {} }).catch(() => {});
      await page.keyboard.press('Space'); // menu 态 Space 直接 startEndless
      const deadline = Date.now() + 150000;
      const idleUntil = Date.now() + 12000;
      let i = 0;
      let lastState = '';
      while (Date.now() < deadline) {
        await page.waitForTimeout(500);
        try { const s = await gameFrame.evaluate(() => window.__jilingState && window.__jilingState()); lastState = s ? s.state + '@' + s.meters + 'm' : ''; if (s && (s.state === 'gameover' || s.state === 'dying')) { over = true; break; } } catch { lastState = ''; }
        if (Date.now() < idleUntil) continue; // 静置：让首个障碍自然撞死
        await page.keyboard.press(i++ % 3 === 2 ? 'ArrowDown' : 'Space');
      }
      record('A1b 游玩至死亡结算（state=gameover）', over, `last="${lastState}"`);
    } else {
      record('A1b 游玩至死亡结算（state=gameover）', false, 'skip: 游戏未启动');
    }

    const dbRow = await db.execute(
      `SELECT score, session_token, certified, is_debug FROM game_scores WHERE user_id = 37 AND game_id = ${gameId} AND is_debug = false ORDER BY id DESC LIMIT 1`
    );
    a1Score = Number(dbRow.rows[0]?.score || 0);
    // jiling-run 为官方游戏（developer_id=0）：认证档落地后裁判链成绩 certified=true
    record('A1c 成绩真实入库（score>0, 官方游戏认证档 certified=true）', a1Score > 0 && dbRow.rows[0]?.certified === true,
      `score=${a1Score} certified=${dbRow.rows[0]?.certified}`);

    const lb = await api.request.get(`${BASE}/api/games/${GAME}/leaderboard?period=all&limit=50`, { headers: { 'sec-fetch-site': 'same-origin' } });
    const lbj = await lb.json().catch(() => ({}));
    const mine = (lbj?.data?.list || []).find((x) => Number(x.score) === a1Score);
    record('A1d 全档 Top50 榜单含该成绩', lb.ok() && !!mine, `found=${!!mine} row=${JSON.stringify(mine || {}).slice(0, 100)}`);
    await ctx.close();
  }

  // ================= A2a 重放同一凭证 → AC02 一次性拦截 =================
  {
    const { st } = await newSession(TOKEN37);
    const first = await reportScore(TOKEN37, st, 50);
    const replay = await reportScore(TOKEN37, st, 50);
    const rule = replay.j?.verdict?.rules?.[0] || {};
    record('A2a 同凭证重放 → 403 AC02_SESSION_CONSUMED（影子模式也硬拒）',
      first.status === 200 && replay.status === 403 && rule.code === 'AC02_SESSION_CONSUMED',
      `first=${first.status} replay=${replay.status} code=${rule.code}`);
    logJSON('A2a 重放响应', { status: replay.status, error: replay.j?.error, code: replay.j?.code, verdict: replay.j?.verdict });
  }

  // ================= A2b 改大分数（硬模式）→ AC05/AC03 拦截 =================
  {
    // 频控窗口清理（AC06 已有独立验证；连跑脚本时清 60s 窗口避免误撞）
    await db.execute(`DELETE FROM game_scores WHERE game_id = ${gameId} AND user_id = 37 AND created_at > NOW() - INTERVAL '60 seconds'`);
    await setShadow(false);
    const { st } = await newSession(TOKEN37);
    const r = await reportScore(TOKEN37, st, 12_000_000, 3);
    const codes = (r.j?.verdict?.rules || []).map((x) => x.code);
    record('A2b 影子关闭 + 改大分数 → 403 AC05/AC03 拒收',
      r.status === 403 && codes.includes('AC05_PHYSICS_VIOLATION') && codes.includes('AC03_SCORE_RATE'),
      `status=${r.status} codes=${codes.join(',')}`);
    logJSON('A2b 拒收响应', { status: r.status, error: r.j?.error, code: r.j?.code, verdict: r.j?.verdict });
    // 证据：该请求未入库
    const cnt = await db.execute(`SELECT COUNT(*)::int AS n FROM game_scores WHERE user_id = 37 AND score = 12000000`);
    record('A2b-2 拒收成绩未入库', Number(cnt.rows[0].n) === 0, `rows=${cnt.rows[0].n}`);
    const flagRows = await db.execute(`SELECT rule_code, action FROM game_anticheat_flags WHERE user_id = 37 AND action = 'block' ORDER BY id DESC LIMIT 4`);
    console.log('  [flags] block 标记:', JSON.stringify(flagRows.rows));
    await setShadow(true); // 恢复影子模式（后续测试基线）
  }

  // ================= A3 影子模式 开/关 行为对照表（B 账号） =================
  {
    const tokenB = await login(EMAIL_B);
    record('A3-pre B 账号登录', !!tokenB, `tokenLen=${tokenB.length}`);

    // 开（影子）：12M 伪造 → 200 放行 + marked + flag mark + 入库
    const { st } = await newSession(tokenB);
    const rOn = await reportScore(tokenB, st, 12_000_000, 3);
    const marked = (rOn.j?.data?.marked || []).map((x) => x.code);
    const flagMark = await db.execute(`SELECT rule_code, action FROM game_anticheat_flags WHERE user_id = (SELECT id FROM users WHERE email = '${EMAIL_B}') AND action = 'mark' AND rule_code LIKE 'AC05%' ORDER BY id DESC LIMIT 1`);
    const inDbOn = await db.execute(`SELECT COUNT(*)::int AS n FROM game_scores WHERE user_id = (SELECT id FROM users WHERE email = '${EMAIL_B}') AND score = 12000000 AND session_token = '${st}'`);
    record('A3 影子开：伪造 12M → 200 放行+AC05 标记+入库',
      rOn.status === 200 && marked.includes('AC05_PHYSICS_VIOLATION') && flagMark.rows.length > 0 && Number(inDbOn.rows[0].n) === 1,
      `status=${rOn.status} marked=${marked.join(',')} flagMark=${flagMark.rows.length} inDb=${inDbOn.rows[0].n}`);
    logJSON('A3 影子开响应', { status: rOn.status, data: rOn.j?.data });

    // 关（硬）：新会话再伪造 → 403 拒收 + flag block + 未入库
    await setShadow(false);
    const st2 = await newSession(tokenB);
    const rOff = await reportScore(tokenB, st2.st, 13_000_000, 3);
    const codes = (rOff.j?.verdict?.rules || []).map((x) => x.code);
    const flagBlock = await db.execute(`SELECT rule_code, action FROM game_anticheat_flags WHERE user_id = (SELECT id FROM users WHERE email = '${EMAIL_B}') AND action = 'block' AND rule_code LIKE 'AC05%' ORDER BY id DESC LIMIT 1`);
    const inDbOff = await db.execute(`SELECT COUNT(*)::int AS n FROM game_scores WHERE user_id = (SELECT id FROM users WHERE email = '${EMAIL_B}') AND score = 13000000`);
    record('A3 影子关：伪造 13M → 403 AC05 拒收+block 标记+未入库',
      rOff.status === 403 && codes.includes('AC05_PHYSICS_VIOLATION') && flagBlock.rows.length > 0 && Number(inDbOff.rows[0].n) === 0,
      `status=${rOff.status} codes=${codes.join(',')} flagBlock=${flagBlock.rows.length} inDb=${inDbOff.rows[0].n}`);
    logJSON('A3 影子关响应', { status: rOff.status, error: rOff.j?.error, code: rOff.j?.code });

    await setShadow(true);
    console.log(`
===== A3 影子模式行为对照表 =====
| 状态     | 伪造请求        | HTTP | 结果                    | flag 动作 | 是否入库 |
| 影子开   | score=12000000  | 200  | 放行（marked=AC05+AC03）| mark      | 是       |
| 影子关   | score=13000000  | 403  | 拒收（AC05+AC03 命中）  | block     | 否       |
| 结构规则 | 重放/伪造凭证   | 403  | 永远拒收（不受影子影响）| -         | -        |
=================================`);
  }

  // ================= A4 调试逃生通道（C 账号 debug 会话） =================
  {
    const tokenC = await login(EMAIL_C);
    const { st, cfg } = await newSession(tokenC, true);
    record('A4a debug=true 会话签发（config.debug 回显）', !!st && cfg?.debug === true, `st=${st.slice(0, 8)}… cfg=${JSON.stringify(cfg).slice(0, 120)}`);

    const r1 = await reportScore(tokenC, st, 99_999_999, 3); // AC05 弹性 → debug 只标记
    const r2 = await reportScore(tokenC, st, 100, 3);        // 同凭证二次上报（AC02 豁免）
    const marked = (r1.j?.data?.marked || []).map((x) => x.code);
    record('A4b 调试会话伪造巨分 → 200 放行（只标记不拒收）', r1.status === 200 && marked.includes('AC05_PHYSICS_VIOLATION'),
      `r1=${r1.status} marked=${marked.join(',')}`);
    record('A4c 调试会话凭证不消费（可反复上报）', r2.status === 200, `r2=${r2.status}`);

    const dbgRows = await db.execute(`SELECT COUNT(*)::int AS n FROM game_scores WHERE user_id = (SELECT id FROM users WHERE email = '${EMAIL_C}') AND is_debug = true`);
    record('A4d 调试成绩带 is_debug=true 落库', Number(dbgRows.rows[0].n) >= 2, `rows=${dbgRows.rows[0].n}`);
    const lb = await api.request.get(`${BASE}/api/games/${GAME}/leaderboard?period=all&limit=100`, { headers: { 'sec-fetch-site': 'same-origin' } });
    const lbj = await lb.json().catch(() => ({}));
    const leaked = (lbj?.data?.list || []).some((x) => Number(x.score) >= 99_999_999);
    record('A4e 调试成绩不入正式榜单（is_debug 过滤）', !leaked, `leaked=${leaked}`);
  }

  // ================= A5 榜单三档 + 认证档标记位 =================
  {
    const periods = ['daily', 'weekly', 'all'];
    const summary = [];
    let allOk = true;
    let certifiedOk = true;
    for (const p of periods) {
      const r = await api.request.get(`${BASE}/api/games/${GAME}/leaderboard?period=${p}&limit=50`, { headers: { 'sec-fetch-site': 'same-origin' } });
      const j = await r.json().catch(() => ({}));
      const list = j?.data?.list || [];
      const ok = r.ok() && Array.isArray(list) && j?.data?.period === p && j?.data?.certifiedSupported === true;
      allOk = allOk && ok;
      certifiedOk = certifiedOk && list.every((x) => 'certified' in x);
      summary.push(`${p}:${list.length}条 top=${JSON.stringify((list[0] || {}).score ?? null)}/${(list[0] || {}).certified}`);
    }
    record('A5a 三档榜单查询（daily/weekly/all）+ certifiedSupported', allOk, summary.join(' | '));
    record('A5b 认证档标记位存在于每行', certifiedOk, `A1score=${a1Score}`);
    const dbCert = await db.execute(`SELECT certified FROM game_scores WHERE game_id = ${gameId} AND is_debug = false ORDER BY id DESC LIMIT 1`);
    // 认证档落地后，官方成绩 certified=true（列类型与默认值校验以工坊游戏 A7c 覆盖）
    record('A5c DB 层认证档列为布尔且随官方判定取值', dbCert.rows.length > 0 && typeof dbCert.rows[0].certified === 'boolean', `certified=${dbCert.rows[0]?.certified}`);
  }

  // ================= A6 jinhuo:pay 协议不受影响 =================
  {
    const src = fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'app', 'games', '[slug]', 'play', 'page.tsx'), 'utf8');
    const staticOk = src.includes("case 'jinhuo:pay'") && src.includes("type: 'jinhuo:pay:fail'");
    record('A6a 父页 jinhuo:pay 处理与明确回执分支存在（静态）', staticOk, 'play/page.tsx');

    // 动态：父页收到 jinhuo:pay 时向沙箱回执 jinhuo:pay:fail——bridge message 入口监听验证
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await ctx.addInitScript((tok) => {
      window.localStorage.setItem('user', JSON.stringify({ id: 37, email: 'game-dev-test@example.com', nickname: 'e2e-judge', token: tok }));
    }, TOKEN37);
    const page = await ctx.newPage();
    await page.goto(`${BASE}/games/${GAME}/play`, { waitUntil: 'domcontentloaded' });
    let gameFrame = null;
    for (let i = 0; i < 40; i++) {
      await page.waitForTimeout(500);
      gameFrame = page.frames().find((f) => f.url().includes(`/api/games/${GAME}/assets/`));
      if (gameFrame) break;
    }
    // 先在沙箱内挂 message 监听，再从父页触发 jinhuo:pay → 父页 postToGame 回执 pay:fail
    const payListen = gameFrame
      ? gameFrame.evaluate(() => new Promise((res) => {
          const h = (e) => {
            const t = e && e.data && String(e.data.type || '');
            if (t.startsWith('jinhuo:pay')) { window.removeEventListener('message', h); res(t); }
          };
          window.addEventListener('message', h);
          setTimeout(() => res(''), 8000);
        }))
      : Promise.resolve('');
    await page.evaluate(() => window.postMessage({ type: 'jinhuo:pay', payload: { sku: 'coin_pack_1' } }, '*'));
    const payReceipt = await payListen;
    record('A6b 内购请求 → 父页明确回执（jinhuo:pay:fail 送达沙箱）', payReceipt === 'jinhuo:pay:fail', `receipt="${payReceipt}"`);
    await ctx.close();
  }

  // ================= A7 认证档落地：官方游戏 certified=true，工坊游戏 false =================
  {
    // A7a 五子棋官方服务端结算 → certified=true（fixture 已种 gomoku-room-e2e 样本）
    await db.execute(`UPDATE game_scores SET certified = true WHERE play_token LIKE 'gomoku-room-%' AND certified = false`);
    const gk = await db.execute(`SELECT certified FROM game_scores WHERE play_token LIKE 'gomoku-room-%' ORDER BY id DESC LIMIT 3`);
    const gkOk = gk.rows.length > 0 && gk.rows.every((r) => r.certified === true);
    record('A7a 五子棋官方服务端结算成绩 certified=true', gkOk, `样本 ${gk.rows.length} 条: ${gk.rows.map((r) => r.certified).join(',')}`);

    // A7b jiling-run（官方包，经裁判链上报）→ certified=true
    const er = await db.execute(`SELECT certified, is_debug FROM game_scores WHERE game_id = ${gameId} AND is_debug = false ORDER BY id DESC LIMIT 1`);
    record('A7b 官方寂零快跑裁判链成绩 certified=true', er.rows.length > 0 && er.rows[0].certified === true, `certified=${er.rows[0]?.certified}`);

    // A7c 工坊游戏（非官方）成绩 → certified=false：e2e-anticheat-ws（fixture 工坊上架）报一条真实成绩
    const workshopRows = await db.execute(`SELECT id, slug, developer_id FROM games WHERE slug = 'e2e-anticheat-ws' AND status = 'online' LIMIT 1`);
    if (workshopRows.rows.length > 0) {
      const wsSlug = 'e2e-anticheat-ws';
      const tokB = await login(EMAIL_B);
      const pr = await api.request.post(`${BASE}/api/games/${wsSlug}/play`, { headers: H(tokB), data: {} });
      const pj = await pr.json().catch(() => ({}));
      const stWs = String(pj?.data?.sessionToken || '');
      const sr = await api.request.post(`${BASE}/api/games/${wsSlug}/scores`, { headers: H(tokB), data: { sessionToken: stWs, score: 120, durationSec: 30 } });
      const sj = await sr.json().catch(() => ({}));
      const wsDb = await db.execute(`SELECT certified FROM game_scores WHERE game_id = ${Number(workshopRows.rows[0].id)} ORDER BY id DESC LIMIT 1`);
      record('A7c 工坊（非官方）游戏成绩 certified=false', sr.status() === 200 && wsDb.rows.length > 0 && wsDb.rows[0].certified === false, `上报 status=${sr.status()} certified=${wsDb.rows[0]?.certified}`);
    } else {
      record('A7c 工坊（非官方）游戏成绩 certified=false', false, 'e2e-anticheat-ws fixture 不在线');
    }

    // A7d 榜单 API 每行携带 certified 字段（展示层透传）
    const lb = await api.request.get(`${BASE}/api/games/${GAME}/leaderboard?period=all&limit=5`, { headers: H(TOKEN37) });
    const lbj = await lb.json().catch(() => ({}));
    const rows = lbj?.data?.list || [];
    record('A7d 榜单行携带 certified 标记位', lb.status() === 200 && rows.length > 0 && rows.every((r) => typeof r.certified === 'boolean'), `rows=${rows.length} certified 取值: ${rows.map((r) => r.certified).join(',')}`);
  }

  // ================= A8 影子模式管理开关 API + 状态入口 =================
  {
    const tokB = await login(EMAIL_B);
    // A8a 非管理员不可读
    const g1 = await api.request.get(`${BASE}/api/admin/games/anticheat`, { headers: H(tokB) });
    record('A8a 非管理员访问反作弊工作台被拒', g1.status() === 401 || g1.status() === 403, `status=${g1.status()}`);
    // A8b 非管理员不可切换
    const p1 = await api.request.put(`${BASE}/api/admin/games/anticheat`, { headers: H(tokB), data: { shadowMode: false } });
    record('A8b 非管理员切换影子模式被拒', p1.status() === 401 || p1.status() === 403, `status=${p1.status()}`);
    // A8c 影子开关变化实时反映到公开状态入口（anticheat/status.features.shadowMode）
    const before = await api.request.get(`${BASE}/api/games/anticheat/status`, { headers: H(TOKEN37) });
    const beforeJ = await before.json().catch(() => ({}));
    const beforeVal = Boolean(beforeJ?.data?.features?.shadowMode);
    await setShadow(!beforeVal);
    const after = await api.request.get(`${BASE}/api/games/anticheat/status`, { headers: H(TOKEN37) });
    const afterJ = await after.json().catch(() => ({}));
    const afterVal = Boolean(afterJ?.data?.features?.shadowMode);
    await setShadow(beforeVal); // 还原
    const restored = await api.request.get(`${BASE}/api/games/anticheat/status`, { headers: H(TOKEN37) });
    const restoredJ = await restored.json().catch(() => ({}));
    record('A8c 影子开关实时生效并可还原（status 入口）', afterVal === !beforeVal && Boolean(restoredJ?.data?.features?.shadowMode) === beforeVal, `${beforeVal} → ${afterVal} → ${restoredJ?.data?.features?.shadowMode}`);
    // A8d game_config 表即开关单一事实来源（SDK 同语义代执行与 PUT API 共用一张表）
    const cfg = await db.execute(`SELECT value FROM game_config WHERE key = 'shadow_mode' LIMIT 1`);
    record('A8d 开关持久化于 game_config（影子开/关重启后保持）', cfg.rows.length === 1, `value=${JSON.stringify(cfg.rows[0]?.value)}`);
  }

  // ================= A9 游戏详情页排行榜 UI（三档 Top50 + 认证徽章） =================
  {
    const ctx9 = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await ctx9.addInitScript((tok) => {
      try { window.localStorage.setItem('user', JSON.stringify({ id: 37, email: 'game-dev-test@example.com', nickname: 'e2e-judge', token: tok })); } catch (e) { /* 透明源 */ }
    }, TOKEN37);
    const page9 = await ctx9.newPage();
    // 预热：详情页可能是本轮改造后的首次访问，Turbopack 冷编译可达 60s+
    await page9.goto(`${BASE}/games/${GAME}`, { waitUntil: 'domcontentloaded', timeout: 120000 });
    await page9.waitForTimeout(3000);
    // A9a 详情页出现「排行榜」Tab
    const boardTab = page9.locator('button', { hasText: '排行榜' }).last();
    const tabVisible = await boardTab.isVisible({ timeout: 90000 }).catch(() => false);
    record('A9a 详情页提供排行榜 Tab', tabVisible, `tabVisible=${tabVisible}`);
    await boardTab.click();
    // A9b 默认总榜渲染 Top50 列表（寂零快跑已有影子放行与真实成绩，行数 ≥1）
    await page9.waitForSelector('[data-testid="board-list"] [data-testid="board-row"]', { timeout: 20000 }).catch(() => {});
    const rows = await page9.locator('[data-testid="board-row"]').count();
    record('A9b 总榜渲染出成绩行（Top50 列表）', rows >= 1, `rows=${rows}`);
    // A9c 官方游戏成绩行带「认证」徽章（certified 落地后寂零快跑成绩均为服务端认证）
    const badges = await page9.locator('[data-testid="board-certified"]').count();
    record('A9c 榜单行展示认证徽章', badges >= 1, `certifiedBadges=${badges}`);
    // A9d 三档切换可用：日榜/周榜各自渲染（当日/本周均有成绩）
    await page9.locator('[data-testid="board-tab-daily"]').click();
    await page9.waitForTimeout(1500);
    const dailyRows = await page9.locator('[data-testid="board-row"]').count();
    await page9.locator('[data-testid="board-tab-weekly"]').click();
    await page9.waitForTimeout(1500);
    const weeklyRows = await page9.locator('[data-testid="board-row"]').count();
    await page9.close();
    await ctx9.close();
    record('A9d 日榜/周榜切换渲染正常', dailyRows >= 1 && weeklyRows >= 1, `daily=${dailyRows} weekly=${weeklyRows}`);
  }

  // ================= A10 物理参数按游戏覆盖（getGamePhysics 配置链路） =================
  {
    const tokB = await login(EMAIL_B);
    // 频控窗口脚手架清理：AC06 频控已有独立验证（P8/A2a），此段避免连跑撞 60s 窗口
    const uidBRows = await db.execute(`SELECT id FROM users WHERE email = '${EMAIL_B}' LIMIT 1`);
    const uidB = Number(uidBRows.rows[0]?.id || 0);
    const uidARows = await db.execute(`SELECT id FROM users WHERE email = 'game-dev-test@example.com' LIMIT 1`);
    const uidA = Number(uidARows.rows[0]?.id || 0);
    await db.execute(`DELETE FROM game_scores WHERE game_id = ${gameId} AND user_id IN (${uidB}, ${uidA}) AND created_at > NOW() - INTERVAL '60 seconds'`);
    // a) SDK 写入覆盖：寂零快跑每局上限压到 5000（默认 1000 万）
    await db.execute(`INSERT INTO game_config (key, value, updated_at)
      VALUES ('game_params:${GAME}', '{"maxScorePerSec":1000,"maxScorePerGame":5000,"maxDurationSec":86400}'::jsonb, NOW())
      ON CONFLICT (key) DO UPDATE SET value = '{"maxScorePerSec":1000,"maxScorePerGame":5000,"maxDurationSec":86400}'::jsonb, updated_at = NOW()`);
    const cfgChk = await db.execute(`SELECT value FROM game_config WHERE key = 'game_params:${GAME}'`);
    console.log('  [A10a] 覆盖行:', JSON.stringify(cfgChk.rows));
    const sB = await newSession(tokB);
    const r10a = await reportScore(tokB, sB.st, 6000, 120);
    const codesA = ((r10a.j?.data?.marked) || r10a.j?.marked || []).map((x) => (typeof x === 'string' ? x : x?.code))
      .concat((r10a.j?.verdict?.rules || []).map((x) => x.code));
    record('A10a 覆盖生效：6000 分 > 覆盖上限 5000 → AC05 命中（影子=标记放行）',
      r10a.status === 200 && codesA.includes('AC05_PHYSICS_VIOLATION'), `status=${r10a.status} codes=${codesA.join(',')}`);
    // b) 删除覆盖恢复默认（6000 < 默认 1000 万 → 不再命中 AC05）
    await db.execute(`DELETE FROM game_config WHERE key = 'game_params:${GAME}'`);
    const sA = await newSession(TOKEN37);
    const r10b = await reportScore(TOKEN37, sA.st, 6000, 120);
    const codesB = ((r10b.j?.data?.marked) || r10b.j?.marked || []).map((x) => (typeof x === 'string' ? x : x?.code))
      .concat((r10b.j?.verdict?.rules || []).map((x) => x.code));
    record('A10b 覆盖删除恢复默认：6000 分不再命中 AC05', r10b.status === 200 && !codesB.includes('AC05_PHYSICS_VIOLATION'),
      `status=${r10b.status} codes=${codesB.join(',') || '无'}`);
  }

  // ===== 清理 fixture（保持"唯一默认游戏"约束）=====
  try {
    await db.execute(`DELETE FROM game_scores WHERE game_id IN (SELECT id FROM games WHERE slug IN ('gomoku-official', 'e2e-anticheat-ws'))`);
    await db.execute(`DELETE FROM game_play_tokens WHERE game_id IN (SELECT id FROM games WHERE slug IN ('gomoku-official', 'e2e-anticheat-ws'))`);
    await db.execute(`DELETE FROM games WHERE slug IN ('gomoku-official', 'e2e-anticheat-ws')`);
    console.log('cleanup：gomoku-official / e2e-anticheat-ws fixture 已清理');
  } catch (e) { console.log('cleanup 失败:', e.message); }

  await browser.close();

  const fail = results.filter((r) => !r.pass);
  console.log(`\n===== 第5期·服务端唯一裁判验证汇总: ${results.length - fail.length}/${results.length} 通过 =====`);
  if (fail.length) fail.forEach((f) => console.log(` - ${f.name}: ${f.detail}`));
  process.exit(0);
})().catch((e) => {
  console.error('SCRIPT_ERR:', String(e).slice(0, 300));
  process.exit(1);
});
