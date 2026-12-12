export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

/**
 * GET /api/theme-store/favorites
 * 获取用户的主题收藏列表
 */
export async function GET(request: NextRequest) {
  try {
    const db = await getDb();
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json(
        { error: '缺少用户ID' },
        { status: 400 }
      );
    }

    const result = await db.execute(`
      SELECT
        tf.*,
        t.name,
        t.type,
        t.sub_type as sub_type,
        t.price,
        t.rarity,
        t.preview_urls,
        t.description,
        t.tags,
        t.creator_id,
        t.created_at
      FROM theme_favorites tf
      INNER JOIN themes t ON tf.theme_id = t.id
      WHERE tf.user_id = ${userId}
      ORDER BY tf.created_at DESC
    `);

    return NextResponse.json({
      success: true,
      favorites: result.rows,
      total: result.rows.length,
    });
  } catch (error) {
    console.error('获取收藏列表失败:', error);
    return NextResponse.json(
      { error: '获取收藏列表失败' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/theme-store/favorites
 * 添加主题到收藏
 */
export async function POST(request: NextRequest) {
  try {
    const db = await getDb();
    const body = await request.json();
    const { userId, themeId } = body;

    if (!userId || !themeId) {
      return NextResponse.json(
        { error: '缺少必要参数' },
        { status: 400 }
      );
    }

    // 检查是否已收藏
    const existsResult = await db.execute(
      `SELECT id FROM theme_favorites WHERE user_id = ${userId} AND theme_id = ${themeId}`
    );

    if (existsResult.rows.length > 0) {
      return NextResponse.json(
        { error: '已经收藏过该主题' },
        { status: 400 }
      );
    }

    // 添加收藏
    await db.execute(`
      INSERT INTO theme_favorites (user_id, theme_id, created_at)
      VALUES (${userId}, ${themeId}, '${new Date().toISOString()}')
    `);

    return NextResponse.json({
      success: true,
      message: '收藏成功',
    });
  } catch (error) {
    console.error('添加收藏失败:', error);
    return NextResponse.json(
      { error: '添加收藏失败' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/theme-store/favorites
 * 取消收藏主题
 */
export async function DELETE(request: NextRequest) {
  try {
    const db = await getDb();
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const themeId = searchParams.get('themeId');

    if (!userId || !themeId) {
      return NextResponse.json(
        { error: '缺少必要参数' },
        { status: 400 }
      );
    }

    const result = await db.execute(
      `DELETE FROM theme_favorites WHERE user_id = ${userId} AND theme_id = ${themeId}`
    );

    if (result.rowCount === 0) {
      return NextResponse.json(
        { error: '收藏记录不存在' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: '取消收藏成功',
    });
  } catch (error) {
    console.error('取消收藏失败:', error);
    return NextResponse.json(
      { error: '取消收藏失败' },
      { status: 500 }
    );
  }
}
