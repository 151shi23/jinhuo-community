export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../lib/ensure-tables';
import { maskEmail } from '@/lib/security';

// 获取活跃用户列表
export async function GET(request: NextRequest) {
  try {
    // 确保所有表存在
    await ensureAllTables();

    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get('limit') || '10');

    const db = await getDb();

    // 获取活跃用户，按经验值排序
    const result = await db.execute(`
      SELECT 
        id, 
        email,
        username,
        experience
      FROM users
      WHERE ban_status IS NULL OR ban_status != 'banned'
      ORDER BY COALESCE(experience, 0) DESC
      LIMIT ${limit}
    `);

    // 判断身份的邮箱列表
    const isAdminEmails = ['admin1@example.com', 'admin2@example.com', 'superadmin@example.com'];
    const isMascotEmail = 'mascot@example.com';
    const isTechSupportEmails = ['techsupport@example.com'];

    const users = result.rows.map((row: any) => ({
      id: row.id,
      email: undefined,
      username: row.username || maskEmail(row.email || ''),
      experience: row.experience || 0,
      isAdmin: isAdminEmails.includes(row.email),
      isMascot: row.email === isMascotEmail,
      isTechSupport: isTechSupportEmails.includes(row.email),
    }));

    return NextResponse.json({ success: true, users }, { status: 200 });
  } catch (error) {
    console.error('获取活跃用户失败:', error);
    return NextResponse.json(
      { success: false, error: '获取活跃用户失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
