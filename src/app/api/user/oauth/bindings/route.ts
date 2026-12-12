export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { authenticateUser } from '@/lib/security';
import { ensureOAuthTables, OAUTH_PERMISSIONS } from '@/lib/oauth/utils';

/**
 * GET /api/user/oauth/bindings
 * 查看已授权的应用列表
 */
export async function GET(request: NextRequest) {
  const db = await getDb();
  const authCheck = await authenticateUser(db, request.headers.get('authorization'));
  if (authCheck.error || !authCheck.user) {
    return NextResponse.json({ error: authCheck.error || '未授权' }, { status: 401 });
  }

  await ensureOAuthTables(db);

  try {
    const result = await db.execute(`
      SELECT ob.id, ob.app_key, ob.permissions, ob.is_active, ob.last_used_at, ob.created_at,
             oa.app_name, oa.app_url, oa.description
      FROM oauth_bindings ob
      JOIN oauth_apps oa ON ob.app_key = oa.app_key
      WHERE ob.user_id = ${authCheck.user.id} AND ob.is_active = true
      ORDER BY ob.created_at DESC
    `);

    const bindings = (result.rows || []).map((row: any) => ({
      id: row.id,
      appKey: row.app_key,
      appName: row.app_name,
      appUrl: row.app_url,
      description: row.description,
      permissions: typeof row.permissions === 'string' ? JSON.parse(row.permissions) : row.permissions,
      permissionLabels: (typeof row.permissions === 'string' ? JSON.parse(row.permissions) : row.permissions || [])
        .map((p: string) => OAUTH_PERMISSIONS[p as keyof typeof OAUTH_PERMISSIONS]?.label || p),
      lastUsedAt: row.last_used_at,
      createdAt: row.created_at,
    }));

    return NextResponse.json({ success: true, bindings });
  } catch (error) {
    console.error('获取绑定列表失败:', error);
    return NextResponse.json({ error: '获取绑定列表失败' }, { status: 500 });
  }
}
