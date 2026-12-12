/**
 * 游戏成绩上报 - /api/games/[slug]/scores
 * POST：服务端唯一裁判（第 5 期）
 *   - 凭证 = game_sessions.sessionToken（一次性、绑定用户+游戏，禁止 userId 明文）
 *   - 校验链 AC01(凭证)/AC02(一次性)/AC06(频次) 硬拒；AC03(速率)/AC04(时长一致)/AC05(物理) 弹性
 *   - 影子模式（game_config.shadow_mode，前两周默认开）：弹性命中只标记（game_anticheat_flags action='mark'）照常收分
 *   - 调试会话（play 传 debug:true）：弹性规则只记录不拒收、凭证不消费、成绩不入正式榜
 *   - 响应始终携带 {verdict:{accepted, shadow, rules[]}} 说清命中原因
 * GET ：总榜 Top10 兼容（三档榜单见 /api/games/[slug]/leaderboard）
 */
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { toRows } from '@/lib/db/rows';
import { ensureGamesTables } from '../../../lib/ensure-tables';
import { authenticateUser } from '@/lib/security';
import { guardFeature } from '@/lib/aegis/punish';
import { isValidGameSlug } from '@/lib/games/constants';
import {
  loadSession, checkSessionValid, checkOneShot, checkElastic, checkReportRate,
  consumeSession, RefereeSession, VerdictRule,
} from '@/lib/games/referee';
import { getGamePhysics, isShadowMode } from '@/lib/games/config';

async function loadGame(db: Awaited<ReturnType<typeof getDb>>, slug: string) {
  const safeSlug = slug.replace(/'/g, "''");
  const rows = toRows(
    await db.execute(`
      SELECT id, name, slug, status, developer_id, developer_name FROM games
      WHERE slug = '${safeSlug}' AND status = 'online'
      LIMIT 1
    `)
  );
  return rows[0] || null;
}

function verdictResponse(verdict: { accepted: boolean; shadow: boolean; rules: VerdictRule[] }) {
  const primary = verdict.rules[verdict.rules.length - 1];
  const body: Record<string, unknown> = {
    error: primary ? primary.message : '成绩校验未通过',
    code: primary ? primary.code : 'VERDICT_REJECTED',
    verdict,
  };
  return NextResponse.json(body, { status: 403 });
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const { slug: rawSlug } = await params;
    const slug = (rawSlug || '').trim();
    if (!isValidGameSlug(slug)) {
      return NextResponse.json({ error: '无效的游戏地址' }, { status: 400 });
    }

    const db = await getDb();
    const auth = await authenticateUser(db, request.headers.get('authorization'));
    if (!auth.user) {
      return NextResponse.json({ error: '请先登录后再上报成绩' }, { status: 401 });
    }
    const userId = auth.user.id;

    // C1/F1：成绩上报依赖游玩资格——game_play 与 game_score 双门禁
    const deniedPlay = await guardFeature(userId, 'game_play');
    if (deniedPlay) return deniedPlay;
    const denied = await guardFeature(userId, 'game_score');
    if (denied) return denied;

    await ensureGamesTables();

    const game = await loadGame(db, slug);
    if (!game) {
      return NextResponse.json({ error: '游戏不存在或未上架' }, { status: 404 });
    }

    let body: { sessionToken?: unknown; playToken?: unknown; score?: unknown; durationSec?: unknown } = {};
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: '请求格式错误' }, { status: 400 });
    }

    // 凭证：game_sessions.sessionToken（一次性、绑定 user+game；禁止 userId 明文）
    const sessionToken = String(body.sessionToken || '').trim();
    if (!/^[a-f0-9]{32}$/.test(sessionToken)) {
      return NextResponse.json(
        { error: '缺少有效的游玩会话凭证，请从游戏页面重新开始', code: 'AC01_SESSION_MISSING', verdict: { accepted: false, rules: [{ code: 'AC01_SESSION_MISSING', message: '缺少会话凭证' }] } },
        { status: 400 }
      );
    }

    const score = Number(body.score);
    if (!Number.isFinite(score) || Math.floor(score) !== score) {
      return NextResponse.json({ error: '无效的分数', code: 'SCORE_INVALID' }, { status: 400 });
    }
    const durationSec = Math.min(Math.max(Math.floor(Number(body.durationSec) || 0), 0), 86400);

    // AC01：凭证有效性（存在/本人/本游戏/未过期）——硬拒
    const session = await loadSession(db, sessionToken, game.id, userId);
    const invalid = checkSessionValid(session);
    if (invalid) {
      return verdictResponse({ accepted: false, shadow: await isShadowMode(), rules: [invalid] });
    }
    const s = session as RefereeSession;

    // AC02：一次性使用（重放必拒；调试会话豁免）——硬拒
    const consumed = await checkOneShot(db, s);
    if (consumed) {
      return verdictResponse({ accepted: false, shadow: await isShadowMode(), rules: [consumed] });
    }

    // AC06：上报频次——硬拒
    const rate = await checkReportRate(db, userId, game.id);
    if (rate) {
      const retryAfter = rate.code === 'AC06_DAILY_LIMIT' ? 3600 : 60;
      return NextResponse.json(
        { error: rate.message, code: rate.code, verdict: { accepted: false, rules: [rate] } },
        { status: 429, headers: { 'Retry-After': String(retryAfter) } }
      );
    }

    // AC03/AC04/AC05：弹性规则（影子=标记放行 / 硬=拒收；调试会话只记录）
    const physics = await getGamePhysics(slug);
    const elastic = await checkElastic(db, s, score, durationSec, physics);
    const shadow = await isShadowMode();
    const elasticBlocked = !shadow && !s.is_debug && elastic.some((r) => r.severity === 'high' || r.code === 'AC03_SCORE_RATE' || r.code === 'AC04_DURATION_MISMATCH' || r.code === 'AC05_PHYSICS_VIOLATION');
    if (elasticBlocked) {
      return verdictResponse({ accepted: false, shadow, rules: elastic });
    }

    // 越界基础校验（负分等结构性异常始终拒收并记 AEGIS 风险分，沿用 B3）
    if (score < 0) {
      await import('@/lib/games/risk').then((m) => m.addGameRiskScore(db, userId, 15, `score=${String(body.score).slice(0, 40)} game=${slug}`));
      return NextResponse.json({ error: '分数超出合理范围，已记录风控信息', code: 'SCORE_OUT_OF_RANGE' }, { status: 400 });
    }

    // 收分：认证档（certified）——官方游戏（developer_id=0 / 烬火官方）且非调试会话标记为 true；
    // 调试会话不入正式榜（is_debug=true）
    const isOfficial = Number(game.developer_id) === 0 || String(game.developer_name || '') === '烬火官方';
    const certified = isOfficial && !s.is_debug;
    const safeName = String(auth.user.username || '玩家').replace(/'/g, "''").slice(0, 100);
    await db.execute(`
      INSERT INTO game_scores (game_id, user_id, username, score, duration_sec, play_token, session_token, certified, is_debug)
      VALUES (${game.id}, ${userId}, '${safeName}', ${Math.floor(score)}, ${durationSec}, '', '${sessionToken}', ${certified}, ${s.is_debug})
    `);

    // 消费会话（一次性结算凭证；调试会话不消费）
    await consumeSession(db, s, score);

    return NextResponse.json({
      success: true,
      data: {
        message: s.is_debug ? '成绩已记录（调试会话，不入正式榜单）' : '成绩已记录',
        accepted: true,
        shadow,
        marked: elastic.map((r) => ({ code: r.code, severity: r.severity, message: r.message })),
      },
    });
  } catch (error) {
    console.error('[Games] 成绩上报失败:', error);
    return NextResponse.json({ error: '成绩上报失败' }, { status: 500 });
  }
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const { slug: rawSlug } = await params;
    const slug = (rawSlug || '').trim();
    if (!isValidGameSlug(slug)) {
      return NextResponse.json({ error: '无效的游戏地址' }, { status: 400 });
    }

    const db = await getDb();
    await ensureGamesTables();

    const game = await loadGame(db, slug);
    if (!game) {
      return NextResponse.json({ error: '游戏不存在或未上架' }, { status: 404 });
    }

    // Top10：分数降序 + 早达者优先；时间在 SQL 侧格式化为展示标签（避免 JS 解析墙上时间偏移）
    const list = toRows(
      await db.execute(`
        SELECT username, score, duration_sec,
               to_char(created_at AT TIME ZONE 'Asia/Shanghai', 'MM-DD HH24:MI') AS time_label
        FROM game_scores
        WHERE game_id = ${game.id} AND is_debug = false
        ORDER BY score DESC, created_at ASC
        LIMIT 10
      `)
    );

    return NextResponse.json({ success: true, data: { list } });
  } catch (error) {
    console.error('[Games] 榜单查询失败:', error);
    return NextResponse.json({ error: '榜单查询失败' }, { status: 500 });
  }
}
