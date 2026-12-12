export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

/**
 * GET /api/theme-store/combinations
 * 获取用户的主题组合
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

    const result = await db.execute(
      `SELECT * FROM theme_combinations WHERE user_id = ${userId} ORDER BY is_default DESC, updated_at DESC`
    );

    return NextResponse.json({
      success: true,
      combinations: result.rows,
      total: result.rows.length,
    });
  } catch (error) {
    console.error('获取主题组合失败:', error);
    return NextResponse.json(
      { error: '获取主题组合失败' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/theme-store/combinations
 * 创建主题组合
 */
export async function POST(request: NextRequest) {
  try {
    const db = await getDb();
    const body = await request.json();
    const { userId, name, description, themeIds } = body;

    if (!userId || !name || !themeIds || themeIds.length === 0) {
      return NextResponse.json(
        { error: '缺少必要参数' },
        { status: 400 }
      );
    }

    const result = await db.execute(`
      INSERT INTO theme_combinations (user_id, name, description, theme_ids, is_default, created_at, updated_at)
      VALUES (${userId}, '${name}', ${description ? `'${description}'` : 'NULL'}, ARRAY[${themeIds.join(',')}], false, '${new Date().toISOString()}', '${new Date().toISOString()}')
      RETURNING *
    `);

    return NextResponse.json({
      success: true,
      combination: result.rows[0],
      message: '主题组合创建成功',
    });
  } catch (error) {
    console.error('创建主题组合失败:', error);
    return NextResponse.json(
      { error: '创建主题组合失败' },
      { status: 500 }
    );
  }
}
