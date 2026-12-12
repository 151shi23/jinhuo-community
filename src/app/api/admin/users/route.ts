export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';
import { checkAdminAuth } from '@/lib/security';

export async function GET(request: NextRequest) {
  try {
    await ensureAllTables();

    const db = await getDb();

    // 安全加固：管理端 API 必须通过管理员认证
    const adminCheck = await checkAdminAuth(request, db);
    if (!adminCheck.isAdmin) {
      return NextResponse.json(
        { error: adminCheck.error || '需要管理员权限' },
        { status: adminCheck.userId ? 403 : 401 }
      );
    }

    const searchParams = request.nextUrl.searchParams;
    const limit = parseInt(searchParams.get('limit') || '20');
    const offset = parseInt(searchParams.get('offset') || '0');
    const status = searchParams.get('status'); // all, active, banned

    // 构建查询条件
    let whereClause = '';
    if (status === 'active') {
      whereClause = "WHERE ban_status = 'active'";
    } else if (status === 'banned') {
      whereClause = "WHERE ban_status = 'banned'";
    }

    // 获取用户列表
    const result = await db.execute(
      `SELECT u.id, u.email, u.username, u.ban_status, u.ban_reason, u.created_at, u.contribution_points,
              (SELECT COUNT(*) FROM posts WHERE user_id = u.id) as post_count,
              (SELECT COUNT(*) FROM post_comments WHERE user_id = u.id) as comment_count
       FROM users u
       ${whereClause}
       ORDER BY u.created_at DESC
       LIMIT ${limit} OFFSET ${offset}`
    );

    // 获取总数
    let countQuery = 'SELECT COUNT(*) as total FROM users';
    if (status === 'active') {
      countQuery = "SELECT COUNT(*) as total FROM users WHERE ban_status = 'active'";
    } else if (status === 'banned') {
      countQuery = "SELECT COUNT(*) as total FROM users WHERE ban_status = 'banned'";
    }

    const countResult = await db.execute(countQuery);

    const users = (result?.rows || []).map((user: any) => ({
      id: user.id,
      email: user.email,
      username: user.username || user.email?.split('@')[0],
      banStatus: user.ban_status || 'active',
      banReason: user.ban_reason,
      createdAt: new Date(user.created_at).toLocaleString('zh-CN'),
      contributionPoints: user.contribution_points || 0,
      postCount: parseInt(user.post_count || '0'),
      commentCount: parseInt(user.comment_count || '0'),
    }));

    return NextResponse.json({
      success: true,
      users,
      total: parseInt(String(countResult?.rows?.[0]?.total || '0')),
    });
  } catch (error) {
    console.error('获取用户列表失败:', error);
    return NextResponse.json(
      { error: '获取用户列表失败' },
      { status: 500 }
    );
  }
}
