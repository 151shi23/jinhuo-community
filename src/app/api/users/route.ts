export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';

/**
 * 获取所有用户列表
 */
export async function GET(request: NextRequest) {
  try {
    await ensureAllTables();

    const db = await getDb();
    const result = await db.execute(
      `SELECT id, email, username, bio, experience, created_at FROM users ORDER BY created_at DESC`
    );

    const users = result.rows.map((row: any) => ({
      id: row.id,
      email: row.email,
      username: row.username || null,
      displayName: row.username || row.email.split('@')[0],
      bio: row.bio || null,
      experience: row.experience || 0,
      createdAt: row.created_at,
      isMascot: row.email === 'mascot@example.com',
      isAdmin: ['admin1@example.com', 'admin2@example.com', 'superadmin@example.com'].includes(row.email),
      isTechSupport: ['techsupport@example.com'].includes(row.email),
    }));

    return NextResponse.json({
      success: true,
      users,
    });
  } catch (error) {
    console.error('获取用户列表失败:', error);
    return NextResponse.json(
      { error: '获取用户列表失败' },
      { status: 500 }
    );
  }
}
