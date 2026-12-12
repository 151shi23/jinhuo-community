export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';
import { requireAdmin } from '@/lib/security';
import { Validator } from '@/lib/security';
import { generateBracket, autoSelectFormat, TournamentFormat } from '@/lib/tournament/engine';

/**
 * GET - 获取赛事所有对阵
 * POST - 生成对阵 / 更新比赛结果
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureAllTables();
    const db = await getDb();

    const auth = await requireAdmin(db, request.headers.get('authorization'));
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error || '未授权' }, { status: 401 });
    }

    const { id } = await params;
    if (!Validator.isPositiveInteger(id)) {
      return NextResponse.json({ error: '无效的赛事ID' }, { status: 400 });
    }
    const safeId = Validator.parsePositiveInt(id);

    const matches = await db.execute(`
      SELECT m.*,
        p1.user_id as p1_user_id, u1.nickname as p1_nickname, u1.avatar_url as p1_avatar,
        p2.user_id as p2_user_id, u2.nickname as p2_nickname, u2.avatar_url as p2_avatar,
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

    return NextResponse.json({ success: true, matches: matches.rows });
  } catch (error) {
    console.error('获取对阵列表失败:', error);
    return NextResponse.json({ error: '获取对阵列表失败' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureAllTables();
    const db = await getDb();

    const auth = await requireAdmin(db, request.headers.get('authorization'));
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error || '未授权' }, { status: 401 });
    }

    const { id } = await params;
    if (!Validator.isPositiveInteger(id)) {
      return NextResponse.json({ error: '无效的赛事ID' }, { status: 400 });
    }
    const safeId = Validator.parsePositiveInt(id);

    const body = await request.json();

    const { action } = body;

    // 生成对阵表
    if (action === 'generate_bracket') {
      // 获取赛事信息
      const tournament = await db.execute(`SELECT * FROM tournaments WHERE id = ${safeId}`);
      if (tournament.rows.length === 0) {
        return NextResponse.json({ error: '赛事不存在' }, { status: 404 });
      }
      const t = tournament.rows[0] as any;

      // 获取选手列表
      const participants = await db.execute(`
        SELECT * FROM tournament_participants
        WHERE tournament_id = ${safeId} AND status = 'registered'
        ORDER BY seed ASC
      `);

      if (participants.rows.length < 2) {
        return NextResponse.json({ error: '至少需要2名选手才能生成对阵' }, { status: 400 });
      }

      const playerCount = participants.rows.length;

      // 确定赛制
      let format = t.format as TournamentFormat;
      if (t.auto_format) {
        format = autoSelectFormat(playerCount);
        await db.execute(`UPDATE tournaments SET format = '${format}' WHERE id = ${safeId}`);
      }

      // 清除旧对阵
      await db.execute(`DELETE FROM tournament_bets WHERE match_id IN (SELECT id FROM tournament_matches WHERE tournament_id = ${safeId})`);
      await db.execute(`DELETE FROM tournament_matches WHERE tournament_id = ${safeId}`);

      // 生成新对阵
      const slots = generateBracket(format, playerCount, {
        groupSize: t.group_size || 4,
        bestOf: t.best_of || 1,
      });

      // 写入数据库
      for (const slot of slots) {
        const p1 = slot.seed1 ? participants.rows[slot.seed1 - 1] : null;
        const p2 = slot.seed2 ? participants.rows[slot.seed2 - 1] : null;

        const p1Id = p1 ? (p1 as any).id : 'NULL';
        const p2Id = p2 ? (p2 as any).id : 'NULL';
        const groupLabel = slot.groupLabel ? `'${slot.groupLabel}'` : 'NULL';
        const nextMatchId = slot.nextMatchId || 'NULL';
        const nextMatchSlot = slot.nextMatchSlot || 'NULL';
        const isThirdPlace = slot.isThirdPlace ? 'TRUE' : 'FALSE';

        // 如果一方轮空，直接晋级
        let status = 'pending';
        let winnerId = 'NULL';
        if (p1 && !p2) {
          status = 'completed';
          winnerId = String((p1 as any).id);
        } else if (!p1 && p2) {
          status = 'completed';
          winnerId = String((p2 as any).id);
        }

        await db.execute(`
          INSERT INTO tournament_matches (
            tournament_id, round, match_number, stage, group_label,
            participant1_id, participant2_id, winner_id, status,
            best_of, next_match_id, next_match_slot, is_third_place, bracket_position
          ) VALUES (
            ${safeId}, ${slot.round}, ${slot.matchNumber}, '${slot.stage}', ${groupLabel},
            ${p1Id}, ${p2Id}, ${winnerId}, '${status}',
            ${t.best_of || 1}, ${nextMatchId}, ${nextMatchSlot}, ${isThirdPlace}, ${slot.bracketPosition}
          )
        `);
      }

      // 更新赛事状态
      if (t.status === 'registration' || t.status === 'draft') {
        await db.execute(`UPDATE tournaments SET status = 'ongoing', updated_at = NOW() WHERE id = ${safeId}`);
      }

      return NextResponse.json({ success: true, matchCount: slots.length, format });
    }

    // 更新比赛结果
    if (action === 'update_result') {
      const { match_id, score1, score2, winner_id } = body;

      if (!Validator.isPositiveInteger(match_id)) {
        return NextResponse.json({ error: '无效的比赛ID' }, { status: 400 });
      }
      const safeMatchId = Validator.parsePositiveInt(match_id);
      const safeScore1 = Validator.parsePositiveInt(score1 || 0);
      const safeScore2 = Validator.parsePositiveInt(score2 || 0);

      // 获取比赛信息
      const matchInfo = await db.execute(`
        SELECT * FROM tournament_matches WHERE id = ${safeMatchId} AND tournament_id = ${safeId}
      `);
      if (matchInfo.rows.length === 0) {
        return NextResponse.json({ error: '比赛不存在' }, { status: 404 });
      }
      const match = matchInfo.rows[0] as any;

      // 确定胜者
      let finalWinnerId: number | null = null;
      let loserId: number | null = null;
      if (winner_id && Validator.isPositiveInteger(winner_id)) {
        finalWinnerId = Validator.parsePositiveInt(winner_id);
      } else if (safeScore1 > safeScore2 && match.participant1_id) {
        finalWinnerId = match.participant1_id;
        loserId = match.participant2_id;
      } else if (safeScore2 > safeScore1 && match.participant2_id) {
        finalWinnerId = match.participant2_id;
        loserId = match.participant1_id;
      }

      const winnerIdSql = finalWinnerId ? String(finalWinnerId) : 'NULL';
      const loserIdSql = loserId ? String(loserId) : 'NULL';

      await db.execute(`
        UPDATE tournament_matches SET
          score1 = ${safeScore1}, score2 = ${safeScore2},
          winner_id = ${winnerIdSql}, loser_id = ${loserIdSql},
          status = 'completed', completed_at = NOW()
        WHERE id = ${safeMatchId}
      `);

      // 更新选手战绩
      if (finalWinnerId) {
        await db.execute(`
          UPDATE tournament_participants SET wins = wins + 1, points = points + 3
          WHERE id = ${finalWinnerId}
        `);
      }
      if (loserId) {
        await db.execute(`
          UPDATE tournament_participants SET losses = losses + 1
          WHERE id = ${loserId}
        `);
      }

      // 晋级：将胜者填入下一场比赛
      if (match.next_match_id && finalWinnerId) {
        const slot = match.next_match_slot === 1 ? 'participant1_id' : 'participant2_id';
        await db.execute(`
          UPDATE tournament_matches SET ${slot} = ${finalWinnerId}
          WHERE id = ${match.next_match_id}
        `);
      }

      // 结算押注
      if (finalWinnerId) {
        await settleBets(safeMatchId, finalWinnerId, db);
      }

      return NextResponse.json({ success: true });
    }

    // 重置比赛结果
    if (action === 'reset_match') {
      const { match_id } = body;
      if (!Validator.isPositiveInteger(match_id)) {
        return NextResponse.json({ error: '无效的比赛ID' }, { status: 400 });
      }
      const safeMatchId = Validator.parsePositiveInt(match_id);

      await db.execute(`
        UPDATE tournament_matches SET
          score1 = 0, score2 = 0, winner_id = NULL, loser_id = NULL,
          status = 'pending', completed_at = NULL
        WHERE id = ${safeMatchId}
      `);

      // 重置押注
      await db.execute(`
        UPDATE tournament_bets SET status = 'pending', actual_win = 0, settled_at = NULL
        WHERE match_id = ${safeMatchId}
      `);

      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: '未知操作' }, { status: 400 });
  } catch (error) {
    console.error('对阵管理操作失败:', error);
    return NextResponse.json({ error: '操作失败' }, { status: 500 });
  }
}

/**
 * 结算押注
 */
async function settleBets(matchId: number, winnerParticipantId: number, db: any) {
  try {
    // 获取所有押注
    const bets = await db.execute(`
      SELECT * FROM tournament_bets WHERE match_id = ${matchId} AND status = 'pending'
    `);

    for (const bet of bets.rows) {
      const b = bet as any;
      const isWin = b.participant_id === winnerParticipantId;
      const actualWin = isWin ? Math.floor(b.amount * b.odds) : 0;

      await db.execute(`
        UPDATE tournament_bets SET
          status = '${isWin ? 'won' : 'lost'}',
          actual_win = ${actualWin},
          settled_at = NOW()
        WHERE id = ${b.id}
      `);

      // 如果赢了，给用户加积分
      if (isWin && actualWin > 0) {
        await db.execute(`
          UPDATE users SET fire_coins = COALESCE(fire_coins, 0) + ${actualWin}
          WHERE id = ${b.user_id}
        `);
        // 记录积分历史
        await db.execute(`
          INSERT INTO point_histories (user_id, amount, type, description, created_at)
          VALUES (${b.user_id}, ${actualWin}, 'tournament_bet_win',
            '赛事押注获胜 (比赛#${matchId})', NOW())
        `);
      }
    }
  } catch (error) {
    console.error('结算押注失败:', error);
  }
}
