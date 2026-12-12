/**
 * 管理端 - 游戏审核列表 + 统计
 * GET /api/admin/games?status=&search=&page=&pageSize=
 * 鉴权：ADMIN_EMAILS 白名单
 */
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { toRows } from '@/lib/db/rows';
import { ensureGamesTables } from '../../lib/ensure-tables';
import { requireAdmin } from '@/lib/security';
import { escapeLike, GAME_STATUS_LABELS } from '@/lib/games/constants';

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(await getDb(), request.headers.get('authorization'));
  if (!auth.user) {
    return NextResponse.json({ error: auth.error || '无权限' }, { status: 401 });
  }

  try {
    await ensureGamesTables();
    const db = await getDb();
    const { searchParams } = new URL(request.url);
    const status = (searchParams.get('status') || '').trim();
    const search = (searchParams.get('search') || '').trim();
    const page = Math.max(1, parseInt(searchParams.get('page') || '1') || 1);
    const pageSize = Math.min(50, Math.max(1, parseInt(searchParams.get('pageSize') || '20') || 20));
    const offset = (page - 1) * pageSize;

    const conditions: string[] = [];
    if (status && status in GAME_STATUS_LABELS) {
      conditions.push(`status = '${status}'`);
    }
    if (search) {
      const safe = escapeLike(search);
      conditions.push(`(name ILIKE '%${safe}%' OR developer_name ILIKE '%${safe}%')`);
    }
    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const list = toRows(await db.execute(`
      SELECT id, slug, name, description, category, cover_url, version, status,
             developer_id, developer_name, file_size, price_coins, play_count, like_count,
             created_at, updated_at, published_at, review_note
      FROM games ${where}
      ORDER BY CASE WHEN status = 'pending' THEN 0 ELSE 1 END, created_at DESC
      LIMIT ${pageSize} OFFSET ${offset}
    `));

    const countRows = toRows(await db.execute(`
      SELECT COUNT(*)::int AS total FROM games ${where}
    `));

    const statRows = toRows(await db.execute(`
      SELECT status, COUNT(*)::int AS count FROM games GROUP BY status
    `));
    const stats: Record<string, number> = { pending: 0, online: 0, rejected: 0, draft: 0, offline: 0 };
    for (const row of statRows) {
      stats[String(row.status)] = Number(row.count) || 0;
    }

    return NextResponse.json({
      success: true,
      data: { list, total: countRows[0]?.total ?? 0, stats, page, pageSize },
    });
  } catch (error) {
    console.error('[AdminGames] 审核列表查询失败:', error);
    return NextResponse.json({ error: '获取审核列表失败' }, { status: 500 });
  }
}
