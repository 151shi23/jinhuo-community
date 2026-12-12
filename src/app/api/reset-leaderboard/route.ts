import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../lib/ensure-tables';

// 管理员邮箱列表
const ADMIN_EMAILS = [
  'admin1@example.com',
  'admin2@example.com',
  'superadmin@example.com',
  'admin3@example.com',
];

// 重置排行榜（清除贡献点历史记录）
export async function POST(request: NextRequest) {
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

    // 验证用户是否是管理员
    const userResult = await db.execute(
      `SELECT email FROM users WHERE id = ${userId}`
    );

    if (!userResult || userResult.rows.length === 0) {
      return NextResponse.json({ error: '用户不存在' }, { status: 404 });
    }

    const userEmail = userResult.rows[0].email as string;

    if (!ADMIN_EMAILS.includes(userEmail)) {
      return NextResponse.json({ error: '权限不足，仅管理员可重置排行榜' }, { status: 403 });
    }

    // 清除 point_histories 表的所有记录
    await db.execute(`DELETE FROM point_histories`);

    return NextResponse.json({ message: '排行榜已重置，贡献点历史记录已清除' }, { status: 200 });
  } catch (error) {
    console.error('重置排行榜失败:', error);
    return NextResponse.json(
      { error: '重置排行榜失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
