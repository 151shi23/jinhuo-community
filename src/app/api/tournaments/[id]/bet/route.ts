export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';
import { authenticateUser } from '@/lib/security';
import { Validator } from '@/lib/security';
import { guardFeature } from '@/lib/aegis/punish';
import { calculateOdds } from '@/lib/tournament/engine';

/**
 * GET - 获取当前用户在该赛事的押注记录
 * POST - 下注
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

    const auth = await authenticateUser(db, request.headers.get('authorization'));
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error || '未授权' }, { status: 401 });
    }

    // AEGIS 处罚检查：赛事押注限制
    const aegisBetDenial = await guardFeature(auth.user.id, 'tournament_bet');
    if (aegisBetDenial) return aegisBetDenial;

    const bets = await db.execute(`
      SELECT b.*, m.round, m.match_number, m.stage,
        p1_nickname.nickname as p1_nickname,
        p2_nickname.nickname as p2_nickname,
        bet_on.nickname as bet_on_nickname
      FROM tournament_bets b
      JOIN tournament_matches m ON b.match_id = m.id
      LEFT JOIN tournament_participants p1 ON m.participant1_id = p1.id
      LEFT JOIN tournament_participants p2 ON m.participant2_id = p2.id
      LEFT JOIN users p1_nickname ON p1.user_id = p1_nickname.id
      LEFT JOIN users p2_nickname ON p2.user_id = p2_nickname.id
      LEFT JOIN tournament_participants bp ON b.participant_id = bp.id
      LEFT JOIN users bet_on ON bp.user_id = bet_on.id
      WHERE m.tournament_id = ${safeId} AND b.user_id = ${auth.user.id}
      ORDER BY b.created_at DESC
    `);

    return NextResponse.json({ success: true, bets: bets.rows });
  } catch (error) {
    console.error('获取押注记录失败:', error);
    return NextResponse.json({ error: '获取押注记录失败' }, { status: 500 });
  }
}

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

    const { match_id, participant_id, amount } = body;

    if (!Validator.isPositiveInteger(match_id)) {
      return NextResponse.json({ error: '无效的比赛ID' }, { status: 400 });
    }
    if (!Validator.isPositiveInteger(participant_id)) {
      return NextResponse.json({ error: '无效的选手ID' }, { status: 400 });
    }
    if (!Validator.isPositiveInteger(amount)) {
      return NextResponse.json({ error: '无效的押注金额' }, { status: 400 });
    }

    const safeMatchId = Validator.parsePositiveInt(match_id);
    const safeParticipantId = Validator.parsePositiveInt(participant_id);
    const safeAmount = Validator.parsePositiveInt(amount);

    // 获取押注配置
    const config = await db.execute(`
      SELECT * FROM tournament_betting_config WHERE tournament_id = ${safeId} AND enabled = TRUE
    `);
    if (config.rows.length === 0) {
      return NextResponse.json({ error: '该赛事未开放押注' }, { status: 400 });
    }
    const cfg = config.rows[0] as any;

    // 检查金额范围
    if (safeAmount < cfg.min_bet) {
      return NextResponse.json({ error: `最低押注 ${cfg.min_bet} ${cfg.currency_name}` }, { status: 400 });
    }
    if (safeAmount > cfg.max_bet) {
      return NextResponse.json({ error: `最高押注 ${cfg.max_bet} ${cfg.currency_name}` }, { status: 400 });
    }

    // 检查比赛状态
    const match = await db.execute(`
      SELECT * FROM tournament_matches WHERE id = ${safeMatchId} AND tournament_id = ${safeId}
    `);
    if (match.rows.length === 0) {
      return NextResponse.json({ error: '比赛不存在' }, { status: 404 });
    }
    const m = match.rows[0] as any;
    if (m.status === 'completed') {
      return NextResponse.json({ error: '比赛已结束，无法押注' }, { status: 400 });
    }

    // 检查锁定时间
    if (m.scheduled_at && cfg.lock_minutes_before > 0) {
      const lockTime = new Date(m.scheduled_at).getTime() - cfg.lock_minutes_before * 60 * 1000;
      if (Date.now() > lockTime) {
        return NextResponse.json({ error: '押注已锁定' }, { status: 400 });
      }
    }

    // 检查用户余额（fire_coins）
    const user = await db.execute(`SELECT fire_coins FROM users WHERE id = ${auth.user.id}`);
    const balance = Number(user.rows[0]?.fire_coins) || 0;
    if (balance < safeAmount) {
      return NextResponse.json({ error: `余额不足，当前 ${balance} ${cfg.currency_name}` }, { status: 400 });
    }

    // 计算赔率
    const betOnP1 = await db.execute(
      `SELECT COALESCE(SUM(amount), 0) as total FROM tournament_bets WHERE match_id = ${safeMatchId} AND participant_id = ${m.participant1_id} AND status = 'pending'`
    );
    const betOnP2 = await db.execute(
      `SELECT COALESCE(SUM(amount), 0) as total FROM tournament_bets WHERE match_id = ${safeMatchId} AND participant_id = ${m.participant2_id} AND status = 'pending'`
    );

    let totalP1 = Number(betOnP1.rows[0]?.total) || 0;
    let totalP2 = Number(betOnP2.rows[0]?.total) || 0;

    // 加上当前押注
    if (safeParticipantId === m.participant1_id) totalP1 += safeAmount;
    else totalP2 += safeAmount;

    const { odds1, odds2 } = calculateOdds(totalP1, totalP2, cfg.commission_rate);
    const odds = safeParticipantId === m.participant1_id ? odds1 : odds2;
    const potentialWin = Math.floor(safeAmount * odds);

    // 扣除余额
    await db.execute(`
      UPDATE users SET fire_coins = fire_coins - ${safeAmount} WHERE id = ${auth.user.id}
    `);

    // 记录积分扣除
    await db.execute(`
      INSERT INTO point_histories (user_id, amount, type, description, created_at)
      VALUES (${auth.user.id}, -${safeAmount}, 'tournament_bet',
        '赛事押注 (比赛#${safeMatchId})', NOW())
    `);

    // 创建押注记录
    await db.execute(`
      INSERT INTO tournament_bets (match_id, user_id, participant_id, amount, odds, potential_win)
      VALUES (${safeMatchId}, ${auth.user.id}, ${safeParticipantId}, ${safeAmount}, ${odds}, ${potentialWin})
    `);

    return NextResponse.json({
      success: true,
      message: `押注成功，赔率 ${odds}，潜在收益 ${potentialWin} ${cfg.currency_name}`,
      odds,
      potentialWin,
    });
  } catch (error) {
    console.error('押注失败:', error);
    return NextResponse.json({ error: '押注失败' }, { status: 500 });
  }
}
