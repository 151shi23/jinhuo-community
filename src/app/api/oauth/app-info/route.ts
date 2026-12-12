export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureOAuthTables, OAUTH_PERMISSIONS } from '@/lib/oauth/utils';
import { Validator } from '@/lib/security';

/**
 * GET /api/oauth/app-info
 * 根据 appKey 获取应用信息（公开接口）
 * 用于在生成授权码前展示应用支持的权限
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const appKey = searchParams.get('appKey');

  if (!appKey) {
    return NextResponse.json({ error: '请提供 appKey' }, { status: 400 });
  }

  const db = await getDb();
  await ensureOAuthTables(db);

  const safeAppKey = Validator.sqlString(appKey);

  const result = await db.execute(
    `SELECT app_name, app_url, redirect_uri, description, permissions, is_active FROM oauth_apps WHERE app_key = ${safeAppKey}`
  );

  if (!result.rows?.length) {
    return NextResponse.json({ error: '应用不存在' }, { status: 404 });
  }

  const app = result.rows[0] as any;

  if (!app.is_active) {
    return NextResponse.json({ error: '该应用已被禁用' }, { status: 400 });
  }

  const appPerms = (typeof app.permissions === 'string'
    ? JSON.parse(app.permissions)
    : app.permissions) as string[];

  const permDetails = appPerms.map((p: string) => ({
    key: p,
    label: OAUTH_PERMISSIONS[p as keyof typeof OAUTH_PERMISSIONS]?.label || p,
    description: OAUTH_PERMISSIONS[p as keyof typeof OAUTH_PERMISSIONS]?.description || '',
  }));

  return NextResponse.json({
    success: true,
    app: {
      appName: app.app_name,
      appUrl: app.app_url,
      redirectUri: app.redirect_uri || '',
      description: app.description,
      permissions: permDetails,
    },
  });
}
