import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureOAuthTables, OAUTH_PERMISSIONS, generateAuthCode, generateAccessToken, hashSecret } from '@/lib/oauth/utils';
import { JWT, Validator } from '@/lib/security';

/**
 * POST /api/oauth/authorize
 * 一键授权登录：用户在授权页点击"授权"后调用
 * 
 * 请求体：
 *   appKey       - 应用 Key（必填）
 *   redirectUri  - 回调地址（必填，需与注册时一致）
 *   scope        - 请求权限，逗号分隔（可选，默认应用注册的全部权限）
 *   state        - CSRF 防伪参数（原样回传）
 * 
 * 逻辑：
 *   1. 验证 appKey + redirectUri
 *   2. 检查用户 JWT
 *   3. 如已绑定 → 直接返回 code（自动授权）
 *   4. 如未绑定 → 创建绑定 + 授权码 → 返回 code
 *   5. 前端拿到 redirectUrl 后跳转
 */
export async function POST(request: NextRequest) {
  const db = await getDb();
  await ensureOAuthTables(db);

  try {
    const body = await request.json();
    const { appKey, redirectUri, scope, state } = body;

    // ---- 参数校验 ----
    if (!appKey || typeof appKey !== 'string') {
      return NextResponse.json({ error: '缺少 appKey' }, { status: 400 });
    }
    if (!redirectUri || typeof redirectUri !== 'string') {
      return NextResponse.json({ error: '缺少 redirectUri' }, { status: 400 });
    }

    const safeAppKey = Validator.sqlString(appKey);
    const safeRedirectUri = Validator.sqlString(redirectUri);
    const safeState = state ? Validator.sqlString(String(state)) : null;

    // ---- 验证应用 ----
    const appResult = await db.execute(
      `SELECT app_name, app_url, redirect_uri, permissions, is_active FROM oauth_apps WHERE app_key = ${safeAppKey}`
    );
    if (!appResult.rows?.length) {
      return NextResponse.json({ error: '应用不存在' }, { status: 400 });
    }
    const app = appResult.rows[0] as any;
    if (!app.is_active) {
      return NextResponse.json({ error: '该应用已被禁用' }, { status: 400 });
    }

    // 验证 redirectUri：注册时若填了 redirect_uri 则必须完全匹配；未填则允许任意
    if (app.redirect_uri && app.redirect_uri !== redirectUri) {
      return NextResponse.json({ error: '回调地址与注册时不一致' }, { status: 400 });
    }

    // ---- 验证用户 JWT ----
    const authHeader = request.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ error: '请先登录' }, { status: 401 });
    }
    const token = authHeader.substring(7);
    let payload: any;
    try {
      payload = await JWT.verify(token);
    } catch {
      return NextResponse.json({ error: '无效或过期的令牌' }, { status: 401 });
    }
    const userId = payload.userId;

    // ---- 确定授权权限 ----
    const appPerms = (typeof app.permissions === 'string' ? JSON.parse(app.permissions) : app.permissions) as string[];
    let requestedPerms: string[];
    if (scope && typeof scope === 'string') {
      const scopePerms = scope.split(',').map((s: string) => s.trim()).filter((s: string) => appPerms.includes(s));
      if (!scopePerms.includes('profile')) scopePerms.unshift('profile');
      requestedPerms = scopePerms;
    } else {
      requestedPerms = [...appPerms];
    }

    // ---- 检查是否已绑定 ----
    const existingBinding = await db.execute(
      `SELECT id, access_token, permissions FROM oauth_bindings WHERE user_id = ${userId} AND app_key = ${safeAppKey} AND is_active = true`
    );

    let accessToken: string;

    if (existingBinding.rows?.length) {
      // 已绑定 — 直接用现有 accessToken
      const binding = existingBinding.rows[0] as any;
      accessToken = binding.access_token;

      // 如果请求的权限比现有绑定更多，更新权限
      const existingPerms = (typeof binding.permissions === 'string' ? JSON.parse(binding.permissions) : binding.permissions) as string[];
      const needsUpdate = requestedPerms.some(p => !existingPerms.includes(p));
      if (needsUpdate) {
        const mergedPerms = [...new Set([...existingPerms, ...requestedPerms])];
        await db.execute(`
          UPDATE oauth_bindings SET permissions = ${Validator.sqlString(JSON.stringify(mergedPerms))}::jsonb
          WHERE id = ${binding.id}
        `);
        requestedPerms = mergedPerms;
      }
    } else {
      // 未绑定 — 检查是否有软删除记录可复用
      accessToken = generateAccessToken();

      const inactiveBinding = await db.execute(
        `SELECT id FROM oauth_bindings WHERE user_id = ${userId} AND app_key = ${safeAppKey} AND is_active = false`
      );
      if (inactiveBinding.rows?.length) {
        const inactiveId = (inactiveBinding.rows[0] as any).id;
        await db.execute(`
          UPDATE oauth_bindings SET is_active = true, access_token = ${Validator.sqlString(accessToken)}, permissions = ${Validator.sqlString(JSON.stringify(requestedPerms))}::jsonb, last_used_at = NULL, created_at = NOW()
          WHERE id = ${inactiveId}
        `);
      } else {
        await db.execute(`
          INSERT INTO oauth_bindings (user_id, app_key, access_token, permissions)
          VALUES (${userId}, ${safeAppKey}, ${Validator.sqlString(accessToken)}, ${Validator.sqlString(JSON.stringify(requestedPerms))}::jsonb)
        `);
      }
    }

    // ---- 生成一次性授权码（用于第三方换 token） ----
    const authCode = generateAuthCode();
    // 使用本地时间字符串存储，与现有逻辑一致（数据库 NOW() 为 UTC+8）
    const now = new Date();
    // 本地时间 = UTC + 8小时
    const localNow = new Date(now.getTime() + 8 * 60 * 60 * 1000);
    const expiresAt = new Date(localNow.getTime() + 10 * 60 * 1000); // 10 分钟
    const expiresAtStr = expiresAt.toISOString().slice(0, 19).replace('T', ' ');

    // 清理该用户同一 appKey 之前的 unused / pending 授权码
    await db.execute(
      `DELETE FROM pending_authorizations WHERE user_id = ${userId} AND app_key = ${safeAppKey} AND status IN ('unused', 'pending')`
    );

    await db.execute(`
      INSERT INTO pending_authorizations (code, user_id, app_key, permissions, status, redirect_uri, state, expires_at)
      VALUES (${Validator.sqlString(authCode)}, ${userId}, ${safeAppKey}, ${Validator.sqlString(JSON.stringify(requestedPerms))}::jsonb, 'confirmed', ${safeRedirectUri}, ${safeState}, '${expiresAtStr}')
    `);

    // ---- 构造回调 URL ----
    const permDetails = requestedPerms.map(p => ({
      key: p,
      label: OAUTH_PERMISSIONS[p as keyof typeof OAUTH_PERMISSIONS]?.label || p,
    }));

    const separator = redirectUri.includes('?') ? '&' : '?';
    let redirectUrl = `${redirectUri}${separator}code=${encodeURIComponent(authCode)}`;
    if (state) {
      redirectUrl += `&state=${encodeURIComponent(String(state))}`;
    }

    return NextResponse.json({
      success: true,
      redirectUrl,
      appName: app.app_name,
      alreadyBound: !!existingBinding.rows?.length,
      permissions: permDetails,
    });
  } catch (error) {
    console.error('授权失败:', error);
    return NextResponse.json({ error: '授权失败' }, { status: 500 });
  }
}
