export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';

/**
 * GET - 获取公开赛事列表
 */
export async function GET(request: NextRequest) {
  try {
    await ensureAllTables();
    const db = await getDb();

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const gameId = searchParams.get('game_id');

    let whereClause = "WHERE t.status != 'draft'";
    if (status) {
      whereClause += ` AND t.status = '${status}'`;
    }
    if (gameId) {
      whereClause += ` AND t.game_id = ${parseInt(gameId)}`;
    }

    const result = await db.execute(`
      SELECT t.id, t.title, t.description, t.format, t.status, t.start_time, t.end_time,
        t.registration_deadline, t.prize_pool, t.cover_image, t.is_featured,
        t.betting_enabled, t.max_participants, t.min_participants, t.best_of,
        g.display_name as game_name, g.icon as game_icon, g.name as game_key,
        (SELECT COUNT(*) FROM tournament_participants WHERE tournament_id = t.id) as participant_count,
        (SELECT COUNT(*) FROM tournament_matches WHERE tournament_id = t.id AND status = 'completed') as completed_matches,
        (SELECT COUNT(*) FROM tournament_matches WHERE tournament_id = t.id) as total_matches
      FROM tournaments t
      LEFT JOIN tournament_games g ON t.game_id = g.id
      ${whereClause}
      ORDER BY t.is_featured DESC, t.start_time DESC
    `);

    return NextResponse.json({ success: true, tournaments: result.rows });
  } catch (error) {
    console.error('获取赛事列表失败:', error);
    return NextResponse.json({ error: '获取赛事列表失败' }, { status: 500 });
  }
}
