export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { authenticateUser } from '@/lib/security';
import { ensureOAuthTables, OAUTH_PERMISSIONS } from '@/lib/oauth/utils';

export async function GET(request: NextRequest) {
  try {
    const db = await getDb();
    await ensureOAuthTables(db);

    // 验证用户身份
    const authCheck = await authenticateUser(db, request.headers.get('authorization'));
    if (authCheck.error || !authCheck.user) {
      return NextResponse.json({ error: authCheck.error || '未授权' }, { status: 401 });
    }

    // 清理过期记录（使用 SQL NOW() 比较）
    await db.execute(
      `UPDATE pending_authorizations SET status = 'expired' WHERE user_id = ${authCheck.user.id} AND status IN ('unused', 'pending') AND expires_at < NOW()`
    );

    // 只获取 status='pending' 的记录（第三方已提交，等待用户确认）
    const result = await db.execute(
      `SELECT p.code, p.app_key, p.permissions, p.expires_at, p.created_at, o.app_name, o.app_url, o.description
       FROM pending_authorizations p
       JOIN oauth_apps o ON p.app_key = o.app_key
       WHERE p.user_id = ${authCheck.user.id} AND p.status = 'pending'
       ORDER BY p.created_at DESC`
    );

    const pending = (result.rows || []).map((row: any) => {
      const perms = typeof row.permissions === 'string' ? JSON.parse(row.permissions) : row.permissions;
      return {
        code: row.code,
        appKey: row.app_key,
        appName: row.app_name,
        appUrl: row.app_url,
        description: row.description,
        permissions: perms,
        permissionLabels: perms.map((p: string) => 
          OAUTH_PERMISSIONS[p as keyof typeof OAUTH_PERMISSIONS]?.label || p
        ),
        expiresAt: row.expires_at,
        createdAt: row.created_at,
        confirmUrl: `/oauth/confirm/${row.code}`
      };
    });

    return NextResponse.json({
      success: true,
      pending
    });
  } catch (error) {
    console.error('获取待确认授权失败:', error);
    return NextResponse.json({ error: '获取待确认授权失败' }, { status: 500 });
  }
}
