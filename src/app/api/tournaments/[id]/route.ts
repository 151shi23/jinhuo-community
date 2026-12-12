export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';
import { authenticateUser } from '@/lib/security';
import { Validator } from '@/lib/security';

/**
 * GET - 获取赛事详情（含对阵、选手、新闻）
 * POST - 报名/取消报名
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (!Validator.isPositiveInteger(id)) {
      return NextResponse.json({ error: '无效的赛事ID' }, { status: 400 });
    }
    const safeId = Validator.parsePositiveInt(id);

    await ensureAllTables();
    const db = await getDb();

    // 赛事基本信息
    const tournament = await db.execute(`
      SELECT t.*, g.display_name as game_name, g.icon as game_icon, g.name as game_key,
        (SELECT COUNT(*) FROM tournament_participants WHERE tournament_id = t.id) as participant_count,
        (SELECT COUNT(*) FROM tournament_matches WHERE tournament_id = t.id) as total_matches,
        (SELECT COUNT(*) FROM tournament_matches WHERE tournament_id = t.id AND status = 'completed') as completed_matches
      FROM tournaments t
      LEFT JOIN tournament_games g ON t.game_id = g.id
      WHERE t.id = ${safeId} AND t.status != 'draft'
    `);

    if (tournament.rows.length === 0) {
      return NextResponse.json({ error: '赛事不存在' }, { status: 404 });
    }

    // 选手列表
    const participants = await db.execute(`
      SELECT tp.id, tp.seed, tp.group_label, tp.status, tp.wins, tp.losses, tp.draws, tp.points,
        u.nickname, u.avatar_url, u.id as user_id
      FROM tournament_participants tp
      LEFT JOIN users u ON tp.user_id = u.id
      WHERE tp.tournament_id = ${safeId}
      ORDER BY tp.seed ASC NULLS LAST
    `);

    // 对阵表
    const matches = await db.execute(`
      SELECT m.id, m.round, m.match_number, m.stage, m.group_label,
        m.participant1_id, m.participant2_id, m.winner_id, m.score1, m.score2,
        m.status, m.scheduled_at, m.best_of, m.is_third_place, m.bracket_position,
        p1.seed as p1_seed, p2.seed as p2_seed,
        u1.nickname as p1_nickname, u1.avatar_url as p1_avatar,
        u2.nickname as p2_nickname, u2.avatar_url as p2_avatar,
        (SELECT COUNT(*) FROM tournament_bets WHERE match_id = m.id) as bet_count,
        (SELECT COALESCE(SUM(amount), 0) FROM tournament_bets WHERE match_id = m.id AND participant_id = m.participant1_id) as bet_amount_p1,
        (SELECT COALESCE(SUM(amount), 0) FROM tournament_bets WHERE match_id = m.id AND participant_id = m.participant2_id) as bet_amount_p2
      FROM tournament_matches m
      LEFT JOIN tournament_participants p1 ON m.participant1_id = p1.id
      LEFT JOIN tournament_participants p2 ON m.participant2_id = p2.id
      LEFT JOIN users u1 ON p1.user_id = u1.id
      LEFT JOIN users u2 ON p2.user_id = u2.id
      WHERE m.tournament_id = ${safeId}
      ORDER BY m.round ASC, m.match_number ASC
    `);

    // 新闻/预告
    const news = await db.execute(`
      SELECT tn.id, tn.title, tn.content, tn.type, tn.is_pinned, tn.created_at,
        u.nickname as author_name
      FROM tournament_news tn
      LEFT JOIN users u ON tn.created_by = u.id
      WHERE tn.tournament_id = ${safeId}
      ORDER BY tn.is_pinned DESC, tn.created_at DESC
      LIMIT 20
    `);

    // 押注配置
    const bettingConfig = await db.execute(`
      SELECT enabled, min_bet, max_bet, lock_minutes_before, odds_mode,
        currency_name, allow_live_betting
      FROM tournament_betting_config WHERE tournament_id = ${safeId}
    `);

    // 检查当前用户是否已报名
    let isRegistered = false;
    let userParticipantId: number | null = null;
    const authHeader = request.headers.get('authorization');
    const token = authHeader?.replace('Bearer ', '');
    if (token) {
      const { JWT } = await import('@/lib/security');
      const payload = await JWT.verify(token);
      if (payload?.userId) {
        const safeUserId = Validator.parsePositiveInt(payload.userId);
        const regCheck = await db.execute(
          `SELECT id FROM tournament_participants WHERE tournament_id = ${safeId} AND user_id = ${safeUserId}`
        );
        isRegistered = regCheck.rows.length > 0;
        userParticipantId = Number(regCheck.rows[0]?.id) || null;
      }
    }

    return NextResponse.json({
      success: true,
      tournament: tournament.rows[0],
      participants: participants.rows,
      matches: matches.rows,
      news: news.rows,
      bettingConfig: bettingConfig.rows[0] || null,
      isRegistered,
      userParticipantId,
    });
  } catch (error) {
    console.error('获取赛事详情失败:', error);
    return NextResponse.json({ error: '获取赛事详情失败' }, { status: 500 });
  }
}

/**
 * POST - 报名/取消报名
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    if (!Validator.isPositiveInteger(id)) {
      return NextResponse.json({ error: '无效的赛事ID' }, { status: 400 });
    }
    const safeId = Validator.parsePositiveInt(id);

    await ensureAllTables();
    const db = await getDb();

    const auth = await authenticateUser(db, request.headers.get('authorization'));
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error || '未授权' }, { status: 401 });
    }

    const body = await request.json();
    const { action } = body;

    // 检查赛事状态
    const tournament = await db.execute(`SELECT * FROM tournaments WHERE id = ${safeId}`);
    if (tournament.rows.length === 0) {
      return NextResponse.json({ error: '赛事不存在' }, { status: 404 });
    }
    const t = tournament.rows[0] as any;

    if (action === 'register') {
      if (t.status !== 'registration' && t.status !== 'upcoming') {
        return NextResponse.json({ error: '当前不在报名时间内' }, { status: 400 });
      }

      // 检查是否已满
      if (t.max_participants > 0) {
        const countResult = await db.execute(
          `SELECT COUNT(*) as cnt FROM tournament_participants WHERE tournament_id = ${safeId}`
        );
        if (Number(countResult.rows[0]?.cnt) >= t.max_participants) {
          return NextResponse.json({ error: '报名人数已满' }, { status: 400 });
        }
      }

      // 检查是否已报名
      const existCheck = await db.execute(
        `SELECT id FROM tournament_participants WHERE tournament_id = ${safeId} AND user_id = ${auth.user.id}`
      );
      if (existCheck.rows.length > 0) {
        return NextResponse.json({ error: '你已经报名了' }, { status: 400 });
      }

      const maxSeed = await db.execute(
        `SELECT COALESCE(MAX(seed), 0) as max_seed FROM tournament_participants WHERE tournament_id = ${safeId}`
      );
      const nextSeed = (Number(maxSeed.rows[0]?.max_seed) || 0) + 1;

      await db.execute(`
        INSERT INTO tournament_participants (tournament_id, user_id, seed)
        VALUES (${safeId}, ${auth.user.id}, ${nextSeed})
      `);

      return NextResponse.json({ success: true, message: '报名成功' });
    }

    if (action === 'unregister') {
      if (t.status === 'ongoing') {
        return NextResponse.json({ error: '赛事进行中，无法取消报名' }, { status: 400 });
      }

      await db.execute(
        `DELETE FROM tournament_participants WHERE tournament_id = ${safeId} AND user_id = ${auth.user.id}`
      );

      return NextResponse.json({ success: true, message: '已取消报名' });
    }

    return NextResponse.json({ error: '未知操作' }, { status: 400 });
  } catch (error) {
    console.error('报名操作失败:', error);
    return NextResponse.json({ error: '操作失败' }, { status: 500 });
  }
}
