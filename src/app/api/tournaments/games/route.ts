export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';

/**
 * GET - 获取游戏列表（公开）
 */
export async function GET() {
  try {
    await ensureAllTables();
    const db = await getDb();

    const result = await db.execute(`
      SELECT id, name, display_name, icon, description, is_active
      FROM tournament_games
      WHERE is_active = TRUE
      ORDER BY sort_order ASC
    `);

    return NextResponse.json({ success: true, games: result.rows });
  } catch (error) {
    console.error('获取游戏列表失败:', error);
    return NextResponse.json({ error: '获取游戏列表失败' }, { status: 500 });
  }
}
