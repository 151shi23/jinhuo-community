export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';

// 管理员邮箱列表
const ADMIN_EMAILS = [
  'admin1@example.com',
  'admin2@example.com',
  'superadmin@example.com',
  'admin3@example.com',
];

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ email: string }> }
) {
  try {
    await ensureAllTables();

    const { email } = await params;
    const db = await getDb();

    // 检查是否是管理员
    const isAdmin = ADMIN_EMAILS.includes(email);

    // 获取用户ID
    const userResult = await db.execute(
      `SELECT id FROM users WHERE email = '${email}'`
    );
    const userId = (userResult?.rows?.[0] as any)?.id;

    // 检查是否是审核员（同时检查 user_id 和 user_email）
    let isModerator = false;
    
    if (userId) {
      const moderatorByIdResult = await db.execute(
        `SELECT id FROM moderators WHERE user_id = ${userId}`
      );
      isModerator = (moderatorByIdResult?.rows?.length || 0) > 0;
    }
    
    if (!isModerator) {
      const moderatorByEmailResult = await db.execute(
        `SELECT id FROM moderators WHERE user_email = '${email}'`
      );
      isModerator = (moderatorByEmailResult?.rows?.length || 0) > 0;
    }

    return NextResponse.json({
      success: true,
      isAdmin,
      isModerator,
      role: isAdmin ? 'admin' : (isModerator ? 'moderator' : 'user'),
    });
  } catch (error) {
    console.error('检查用户角色失败:', error);
    return NextResponse.json(
      { error: '检查用户角色失败' },
      { status: 500 }
    );
  }
}
