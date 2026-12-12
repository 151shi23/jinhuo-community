import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureOAuthTables, verifySecret, validateDisplayData } from '@/lib/oauth/utils';
import { Validator } from '@/lib/security';

/**
 * POST /api/oauth/token
 * 第三方应用用授权码换取 access_token（OAuth 2.0 Token Endpoint）
 *
 * 支持可选参数 display_data：第三方可推送结构化展示数据
 */
export async function POST(request: NextRequest) {
  const db = await getDb();
  await ensureOAuthTables(db);

  try {
    const body = await request.json();
    const { grant_type, code, appKey, appSecret, redirectUri, display_data } = body;

    // ---- 参数校验 ----
    if (grant_type !== 'authorization_code') {
      return NextResponse.json({ error: 'unsupported_grant_type', error_description: '仅支持 authorization_code' }, { status: 400 });
    }
    if (!code || typeof code !== 'string') {
      return NextResponse.json({ error: 'invalid_request', error_description: '缺少 code' }, { status: 400 });
    }
    if (!appKey || typeof appKey !== 'string') {
      return NextResponse.json({ error: 'invalid_request', error_description: '缺少 appKey' }, { status: 400 });
    }
    if (!appSecret || typeof appSecret !== 'string') {
      return NextResponse.json({ error: 'invalid_request', error_description: '缺少 appSecret' }, { status: 400 });
    }

    // 校验 display_data
    if (display_data !== undefined) {
      const validation = validateDisplayData(display_data);
      if (!validation.valid) {
        return NextResponse.json({ error: 'invalid_display_data', error_description: validation.error }, { status: 400 });
      }
    }

    const safeCode = Validator.sqlString(code);
    const safeAppKey = Validator.sqlString(appKey);

    // ---- 验证应用 ----
    const appResult = await db.execute(
      `SELECT id, app_secret, redirect_uri, is_active FROM oauth_apps WHERE app_key = ${safeAppKey}`
    );
    if (!appResult.rows?.length) {
      return NextResponse.json({ error: 'invalid_client', error_description: '应用不存在' }, { status: 400 });
    }
    const app = appResult.rows[0] as { id: number; app_secret: string; redirect_uri: string; is_active: boolean };
    if (!app.is_active) {
      return NextResponse.json({ error: 'invalid_client', error_description: '应用已被禁用' }, { status: 400 });
    }

    // 验证 App Secret
    const secretValid = verifySecret(appSecret, app.app_secret);
    if (!secretValid) {
      return NextResponse.json({ error: 'invalid_client', error_description: 'App Secret 无效' }, { status: 401 });
    }

    // 验证 redirectUri
    if (redirectUri && app.redirect_uri && redirectUri !== app.redirect_uri) {
      return NextResponse.json({ error: 'invalid_request', error_description: 'redirectUri 与注册时不一致' }, { status: 400 });
    }

    // ---- 查找授权码 ----
    const codeResult = await db.execute(
      `SELECT id, user_id, app_key, permissions, status, redirect_uri, expires_at FROM pending_authorizations WHERE code = ${safeCode}`
    );
    if (!codeResult.rows?.length) {
      return NextResponse.json({ error: 'invalid_grant', error_description: '授权码不存在' }, { status: 400 });
    }

    const authRecord = codeResult.rows[0] as { id: number; user_id: number; app_key: string; permissions: string; status: string; redirect_uri: string; expires_at: string };

    if (authRecord.app_key !== appKey) {
      return NextResponse.json({ error: 'invalid_grant', error_description: '授权码与应用不匹配' }, { status: 400 });
    }

    if (authRecord.redirect_uri && redirectUri && authRecord.redirect_uri !== redirectUri) {
      return NextResponse.json({ error: 'invalid_grant', error_description: 'redirectUri 不匹配' }, { status: 400 });
    }

    if (authRecord.status !== 'confirmed') {
      if (authRecord.status === 'unused') {
        return NextResponse.json({ error: 'invalid_grant', error_description: '授权码尚未被确认' }, { status: 400 });
      }
      if (authRecord.status === 'expired') {
        return NextResponse.json({ error: 'invalid_grant', error_description: '授权码已过期' }, { status: 400 });
      }
      return NextResponse.json({ error: 'invalid_grant', error_description: '授权码无效' }, { status: 400 });
    }

    // 验证过期
    const expiresAtStr = typeof authRecord.expires_at === 'string'
      ? authRecord.expires_at.slice(0, 19).replace('T', ' ')
      : new Date(authRecord.expires_at).toISOString().slice(0, 19).replace('T', ' ');
    const expiryCheck = await db.execute(
      `SELECT CASE WHEN '${expiresAtStr}' < NOW() THEN true ELSE false END as is_expired`
    );
    if ((expiryCheck.rows?.[0] as { is_expired: boolean })?.is_expired) {
      await db.execute(`UPDATE pending_authorizations SET status = 'expired' WHERE id = ${authRecord.id}`);
      return NextResponse.json({ error: 'invalid_grant', error_description: '授权码已过期' }, { status: 400 });
    }

    // ---- 码一次性：标记为已使用 ----
    await db.execute(`UPDATE pending_authorizations SET status = 'used' WHERE id = ${authRecord.id}`);

    // ---- 获取 access_token ----
    const bindingResult = await db.execute(
      `SELECT id, access_token, permissions FROM oauth_bindings WHERE user_id = ${authRecord.user_id} AND app_key = ${safeAppKey} AND is_active = true`
    );
    if (!bindingResult.rows?.length) {
      return NextResponse.json({ error: 'invalid_grant', error_description: '绑定不存在，请重新授权' }, { status: 400 });
    }

    const binding = bindingResult.rows[0] as { id: number; access_token: string; permissions: string | string[] };
    const perms = (typeof binding.permissions === 'string' ? JSON.parse(binding.permissions) : binding.permissions) as string[];

    // 更新最后使用时间
    await db.execute(
      `UPDATE oauth_bindings SET last_used_at = NOW() WHERE user_id = ${authRecord.user_id} AND app_key = ${safeAppKey}`
    );

    // ---- 保存 display_data（如果提供了） ----
    if (display_data !== undefined) {
      const safeDisplayData = Validator.sqlString(JSON.stringify(display_data));
      const safeLayout = Validator.sqlString(display_data.layout || 'compact');

      // 使用 UPSERT
      await db.execute(`
        INSERT INTO oauth_binding_display (binding_id, display_data, display_layout, updated_at)
        VALUES (${binding.id}, ${safeDisplayData}::jsonb, ${safeLayout}, NOW())
        ON CONFLICT (binding_id)
        DO UPDATE SET display_data = ${safeDisplayData}::jsonb, display_layout = ${safeLayout}, updated_at = NOW(), is_active = true
      `);
    }

    // ---- 返回标准 OAuth 2.0 Token 响应 ----
    return NextResponse.json({
      access_token: binding.access_token,
      token_type: 'Bearer',
      scope: perms.join(' '),
      expires_in: 0,
      binding_id: binding.id,
      display_url: `/api/oauth/bindings/display`,
    });
  } catch (error) {
    console.error('令牌交换失败:', error);
    return NextResponse.json({ error: 'server_error', error_description: '令牌交换失败' }, { status: 500 });
  }
}
