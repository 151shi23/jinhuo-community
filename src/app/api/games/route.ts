/**
 * 游戏平台 - 公共游戏列表
 * GET /api/games?category=&search=&sort=latest|hot&page=&pageSize=
 * 仅返回 status='online' 的游戏
 */
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { toRows } from '@/lib/db/rows';
import { ensureGamesTables } from '../lib/ensure-tables';
import { isGameCategory, escapeLike } from '@/lib/games/constants';

export async function GET(request: NextRequest) {
  try {
    await ensureGamesTables();
    const db = await getDb();
    const { searchParams } = new URL(request.url);
    const category = (searchParams.get('category') || '').trim();
    const search = (searchParams.get('search') || '').trim();
    const sort = searchParams.get('sort') === 'hot' ? 'hot' : 'latest';
    const page = Math.max(1, parseInt(searchParams.get('page') || '1') || 1);
    const pageSize = Math.min(48, Math.max(1, parseInt(searchParams.get('pageSize') || '24') || 24));
    const offset = (page - 1) * pageSize;

    const conditions = ["status = 'online'"];
    if (category && isGameCategory(category)) {
      conditions.push(`category = '${category}'`);
    }
    if (search) {
      const safe = escapeLike(search);
      conditions.push(`(name ILIKE '%${safe}%' OR description ILIKE '%${safe}%')`);
    }
    const where = `WHERE ${conditions.join(' AND ')}`;
    const order = sort === 'hot' ? 'play_count DESC, like_count DESC' : 'COALESCE(published_at, created_at) DESC';

    const list = toRows(await db.execute(`
      SELECT id, slug, name, description, category, cover_url, developer_name,
             price_coins, play_count, like_count, version, published_at
      FROM games ${where}
      ORDER BY ${order}
      LIMIT ${pageSize} OFFSET ${offset}
    `));

    const countRows = toRows(await db.execute(`
      SELECT COUNT(*)::int AS total FROM games ${where}
    `));

    return NextResponse.json({
      success: true,
      data: { list, total: countRows[0]?.total ?? 0, page, pageSize },
    });
  } catch (error) {
    console.error('[Games] 游戏列表查询失败:', error);
    return NextResponse.json({ error: '获取游戏列表失败' }, { status: 500 });
  }
}
