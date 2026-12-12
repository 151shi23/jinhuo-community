export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../lib/ensure-tables';

// 获取当前用户信息
export async function GET(request: NextRequest) {
  try {
    // 确保所有表存在
    await ensureAllTables();
    // 从Authorization header获取用户ID
    const authHeader = request.headers.get('authorization');
    const userId = authHeader?.split(' ')[1];

    if (!userId) {
      return NextResponse.json({ error: '未授权访问' }, { status: 401 });
    }

    const db = await getDb();
    const result = await db.execute(
      `SELECT id, email, contribution_points, ban_status, ban_reason, created_at, updated_at FROM users WHERE id = ${userId}`
    );

    if (!result || result.rows.length === 0) {
      return NextResponse.json({ error: '用户不存在' }, { status: 404 });
    }

    const user = result.rows[0];

    // 如果用户被封禁，返回403状态码和封禁信息
    if (user.ban_status === 'banned') {
      return NextResponse.json(
        {
          error: '账号已被封禁',
          banReason: user.ban_reason || '违反社区规定',
        },
        { status: 403 }
      );
    }

    return NextResponse.json({ user: result.rows[0] }, { status: 200 });
  } catch (error) {
    console.error('获取用户信息失败:', error);
    return NextResponse.json(
      { error: '获取用户信息失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
