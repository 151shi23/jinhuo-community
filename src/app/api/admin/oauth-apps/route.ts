export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { requireAdmin } from '@/lib/security';
import { ensureOAuthTables, generateAppKey, generateAppSecret, hashSecret, OAUTH_PERMISSIONS } from '@/lib/oauth/utils';

/**
 * GET /api/admin/oauth-apps
 * 获取所有第三方应用列表
 */
export async function GET(request: NextRequest) {
  const db = await getDb();
  const adminCheck = await requireAdmin(db, request.headers.get('authorization'));
  if (adminCheck.error || !adminCheck.user) {
    return NextResponse.json({ error: adminCheck.error || '未授权' }, { status: 401 });
  }

  await ensureOAuthTables(db);

  try {
    const result = await db.execute(
      `SELECT id, app_name, app_key, app_url, redirect_uri, description, icon_url, display_config, permissions, is_active, created_by, created_at, updated_at 
       FROM oauth_apps ORDER BY created_at DESC`
    );

    return NextResponse.json({ success: true, apps: result.rows || [] });
  } catch (error) {
    console.error('获取应用列表失败:', error);
    return NextResponse.json({ error: '获取应用列表失败' }, { status: 500 });
  }
}

/**
 * POST /api/admin/oauth-apps
 * 注册新的第三方应用
 */
export async function POST(request: NextRequest) {
  const db = await getDb();
  const adminCheck = await requireAdmin(db, request.headers.get('authorization'));
  if (adminCheck.error || !adminCheck.user) {
    return NextResponse.json({ error: adminCheck.error || '未授权' }, { status: 401 });
  }

  await ensureOAuthTables(db);

  try {
    const body = await request.json();
    const { appName, appUrl, redirectUri, description, permissions, iconUrl, displayConfig } = body;

    if (!appName || typeof appName !== 'string' || appName.trim().length === 0) {
      return NextResponse.json({ error: '应用名称不能为空' }, { status: 400 });
    }

    const safeAppName = appName.trim().replace(/'/g, "''");
    const safeAppUrl = (appUrl || '').trim().replace(/'/g, "''");
    const safeRedirectUri = (redirectUri || '').trim().replace(/'/g, "''");
    const safeDescription = (description || '').trim().replace(/'/g, "''");
    const safeIconUrl = (iconUrl || '').trim().replace(/'/g, "''");
    const safeDisplayConfig = displayConfig ? JSON.stringify(displayConfig).replace(/'/g, "''") : '{}';

    // 生成 Key 和 Secret
    const appKey = generateAppKey();
    const appSecret = generateAppSecret();
    const secretHash = hashSecret(appSecret);

    // 验证权限
    const validPerms = Array.isArray(permissions)
      ? permissions.filter((p: string) => OAUTH_PERMISSIONS[p])
      : ['profile'];
    if (validPerms.length === 0) validPerms.push('profile');

    await db.execute(`
      INSERT INTO oauth_apps (app_name, app_key, app_secret, app_url, redirect_uri, description, icon_url, display_config, permissions, created_by)
      VALUES ('${safeAppName}', '${appKey}', '${secretHash}', '${safeAppUrl}', '${safeRedirectUri}', '${safeDescription}', '${safeIconUrl}', '${safeDisplayConfig}'::jsonb, '${JSON.stringify(validPerms).replace(/'/g, "''")}'::jsonb, ${adminCheck.user.id})
    `);

    return NextResponse.json({
      success: true,
      app: {
        appKey,
        appSecret, // 仅在创建时返回一次
        appName: appName.trim(),
        redirectUri: (redirectUri || '').trim(),
        permissions: validPerms,
      },
      warning: 'App Secret 仅显示一次，请妥善保管！',
    });
  } catch (error) {
    console.error('注册应用失败:', error);
    return NextResponse.json({ error: '注册应用失败' }, { status: 500 });
  }
}
