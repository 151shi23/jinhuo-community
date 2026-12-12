export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureUsersTable } from '../lib/ensure-tables';

/**
 * 获取排行榜
 */
export async function GET(request: NextRequest) {
  try {
    await ensureUsersTable();

    const db = await getDb();

    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get('limit') || '50');
    const type = searchParams.get('type') || 'points'; // points 或 posts

    let query = '';
    let orderField = '';

    if (type === 'posts') {
      // 按帖子数排序
      query = `
        SELECT 
          u.id,
          u.email,
          u.contribution_points,
          u.created_at,
          COUNT(p.id) as post_count
        FROM users u
        LEFT JOIN posts p ON u.id = p.user_id
        WHERE u.email NOT IN ('admin1@example.com', 'admin2@example.com', 'superadmin@example.com', 'admin3@example.com')
        GROUP BY u.id, u.email, u.contribution_points, u.created_at
        ORDER BY post_count DESC
        LIMIT ${limit}
      `;
    } else {
      // 按贡献点排序（默认）
      query = `
        SELECT 
          id,
          email,
          contribution_points,
          created_at,
          0 as post_count
        FROM users
        WHERE email NOT IN ('admin1@example.com', 'admin2@example.com', 'superadmin@example.com', 'admin3@example.com')
        ORDER BY contribution_points DESC
        LIMIT ${limit}
      `;
    }

    const result = await db.execute(query);

    return NextResponse.json({ 
      success: true, 
      leaderboard: result.rows,
      type: type
    }, { status: 200 });
  } catch (error) {
    console.error('获取排行榜失败:', error);
    return NextResponse.json(
      { 
        success: false, 
        error: '获取排行榜失败', 
        details: error instanceof Error ? error.message : 'Unknown error' 
      },
      { status: 500 }
    );
  }
}
