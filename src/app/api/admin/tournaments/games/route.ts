export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';
import { requireAdmin } from '@/lib/security';

/**
 * GET - 获取游戏列表（管理员）
 * POST - 添加/编辑游戏
 */
export async function GET(request: NextRequest) {
  try {
    await ensureAllTables();
    const db = await getDb();

    const auth = await requireAdmin(db, request.headers.get('authorization'));
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error || '未授权' }, { status: 401 });
    }

    const result = await db.execute(`
      SELECT g.*,
        (SELECT COUNT(*) FROM tournaments WHERE game_id = g.id) as tournament_count
      FROM tournament_games g
      ORDER BY g.sort_order ASC, g.id ASC
    `);

    return NextResponse.json({ success: true, games: result.rows });
  } catch (error) {
    console.error('获取游戏列表失败:', error);
    return NextResponse.json({ error: '获取游戏列表失败' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();
    const db = await getDb();

    const auth = await requireAdmin(db, request.headers.get('authorization'));
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error || '未授权' }, { status: 401 });
    }

    const body = await request.json();

    const { name, display_name, icon, description, is_active, sort_order, game_id } = body;

    // 编辑已有游戏
    if (game_id) {
      const updates: string[] = [];
      if (display_name) updates.push(`display_name = '${display_name}'`);
      if (icon !== undefined) updates.push(`icon = '${icon}'`);
      if (description !== undefined) updates.push(`description = '${description}'`);
      if (is_active !== undefined) updates.push(`is_active = ${is_active ? 'TRUE' : 'FALSE'}`);
      if (sort_order !== undefined) updates.push(`sort_order = ${sort_order}`);

      if (updates.length > 0) {
        await db.execute(`UPDATE tournament_games SET ${updates.join(', ')} WHERE id = ${game_id}`);
      }
      return NextResponse.json({ success: true });
    }

    // 添加新游戏
    if (!name || !display_name) {
      return NextResponse.json({ error: '游戏标识和名称不能为空' }, { status: 400 });
    }

    await db.execute(`
      INSERT INTO tournament_games (name, display_name, icon, description, is_active, sort_order)
      VALUES ('${name}', '${display_name}', '${icon || ''}', '${description || ''}',
        ${is_active !== false ? 'TRUE' : 'FALSE'}, ${sort_order || 0})
      ON CONFLICT (name) DO UPDATE SET
        display_name = EXCLUDED.display_name,
        icon = EXCLUDED.icon,
        description = EXCLUDED.description
    `);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('添加游戏失败:', error);
    return NextResponse.json({ error: '添加游戏失败' }, { status: 500 });
  }
}
