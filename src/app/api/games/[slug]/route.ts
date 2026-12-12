/**
 * 游戏平台 - 游戏详情
 * GET /api/games/[slug]
 * 公开返回 status='online' 的游戏；非公开仅作者本人/管理员可见（需 Bearer token）
 */
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { toRows } from '@/lib/db/rows';
import { ensureGamesTables } from '../../lib/ensure-tables';
import { authenticateUser, maskEmail } from '@/lib/security';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';

export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  try {
    await ensureGamesTables();
    const db = await getDb();
    const { slug } = await params;
    const safeSlug = String(slug).slice(0, 80).replace(/'/g, "''");

    const rows = toRows(await db.execute(`
      SELECT id, slug, name, description, category, cover_url, game_type, version, status,
             developer_id, developer_name, price_coins, play_count, like_count,
             created_at, updated_at, published_at, review_note
      FROM games WHERE slug = '${safeSlug}' LIMIT 1
    `));

    const game = rows[0];
    if (!game) {
      return NextResponse.json({ error: '游戏不存在' }, { status: 404 });
    }

    // 非公开游戏需要作者或管理员身份
    if (game.status !== 'online') {
      const authHeader = request.headers.get('authorization');
      const auth = await authenticateUser(db, authHeader);
      if (!auth.user) {
        return NextResponse.json({ error: '该游戏暂未上架' }, { status: 403 });
      }
      const isOwner = auth.user.id === Number(game.developer_id);
      const isAdmin = ADMIN_EMAILS.includes(auth.user.email);
      if (!isOwner && !isAdmin) {
        return NextResponse.json({ error: '该游戏暂未上架' }, { status: 403 });
      }
    }

    // 评论列表（最新 10 条）
    const reviews = toRows(await db.execute(`
      SELECT r.id, r.content, r.rating, r.created_at, r.user_id,
             COALESCE(u.username, '*') AS username, u.email
      FROM game_reviews r
      LEFT JOIN users u ON u.id = r.user_id
      WHERE r.game_id = ${Number(game.id)}
      ORDER BY r.created_at DESC
      LIMIT 10
    `)).map((r) => ({
      id: r.id,
      content: r.content,
      rating: r.rating,
      created_at: r.created_at,
      user_id: r.user_id,
      username: r.username && r.username !== '*' ? r.username : maskEmail(String(r.email || '')),
    }));

    const reviewCountRows = toRows(await db.execute(`
      SELECT COUNT(*)::int AS total, COALESCE(AVG(rating), 0) AS avg_rating
      FROM game_reviews WHERE game_id = ${Number(game.id)}
    `));

    return NextResponse.json({
      success: true,
      data: {
        game,
        reviews,
        reviewStats: {
          total: reviewCountRows[0]?.total ?? 0,
          avgRating: Math.round((Number(reviewCountRows[0]?.avg_rating) || 0) * 10) / 10,
        },
      },
    });
  } catch (error) {
    console.error('[Games] 游戏详情查询失败:', error);
    return NextResponse.json({ error: '获取游戏详情失败' }, { status: 500 });
  }
}
