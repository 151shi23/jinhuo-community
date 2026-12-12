import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureOAuthTables, verifySecret } from '@/lib/oauth/utils';
import { Validator } from '@/lib/security';

export async function POST(request: NextRequest) {
  try {
    const db = await getDb();
    await ensureOAuthTables(db);

    const body = await request.json();
    const { code, appKey, appSecret } = body;

    if (!code || !appKey || !appSecret) {
      return NextResponse.json({ error: '缺少必要参数 (code, appKey, appSecret)' }, { status: 400 });
    }

    const safeCode = Validator.sqlString(code);
    const safeAppKey = Validator.sqlString(appKey);
    const safeAppSecret = Validator.sqlString(appSecret);

    // 验证应用身份（appKey + appSecret）
    const appResult = await db.execute(
      `SELECT id, app_name, app_secret, is_active FROM oauth_apps WHERE app_key = ${safeAppKey}`
    );
    if (!appResult.rows?.length) {
      return NextResponse.json({ error: '无效的 App Key' }, { status: 401 });
    }
    const app = appResult.rows[0] as any;
    if (!app.is_active) {
      return NextResponse.json({ error: '该应用已被禁用' }, { status: 400 });
    }

    // 验证 App Secret
    const secretValid = await verifySecret(appSecret, app.app_secret);
    if (!secretValid) {
      return NextResponse.json({ error: '无效的 App Secret' }, { status: 401 });
    }

    // 查找授权码记录
    const authResult = await db.execute(
      `SELECT id, user_id, permissions, status, expires_at FROM pending_authorizations WHERE code = ${safeCode} AND app_key = ${safeAppKey}`
    );
    if (!authResult.rows?.length) {
      return NextResponse.json({ error: '无效的授权码' }, { status: 400 });
    }

    const pendingAuth = authResult.rows[0] as any;

    // 检查状态
    if (pendingAuth.status === 'confirmed') {
      // 用户已确认，返回 access_token
      const bindingResult = await db.execute(
        `SELECT access_token, permissions FROM oauth_bindings WHERE user_id = ${pendingAuth.user_id} AND app_key = ${safeAppKey} AND is_active = true`
      );
      if (bindingResult.rows?.length) {
        const binding = bindingResult.rows[0] as any;
        const perms = typeof binding.permissions === 'string' ? JSON.parse(binding.permissions) : binding.permissions;
        return NextResponse.json({
          success: true,
          status: 'confirmed',
          accessToken: binding.access_token,
          permissions: perms,
          message: '授权已确认'
        });
      }
      return NextResponse.json({ error: '绑定记录不存在' }, { status: 400 });
    }
    if (pendingAuth.status === 'rejected') {
      return NextResponse.json({ error: '用户已拒绝绑定' }, { status: 400 });
    }
    if (pendingAuth.status === 'expired') {
      return NextResponse.json({ error: '授权码已过期' }, { status: 400 });
    }
    if (pendingAuth.status === 'pending') {
      // 已有第三方提交过，但用户还未确认
      const domain = process.env.COZE_PROJECT_DOMAIN_DEFAULT || '';
      const confirmUrl = domain ? `${domain}/oauth/confirm/${code}` : `/oauth/confirm/${code}`;
      // 获取用户名
      const userResult = await db.execute(
        `SELECT username FROM users WHERE id = ${pendingAuth.user_id}`
      );
      const username = userResult.rows?.length ? (userResult.rows[0] as any).username : '用户';
      return NextResponse.json({
        success: true,
        status: 'pending',
        redirectUrl: confirmUrl,
        message: '请引导用户前往确认页面完成授权',
        username
      });
    }

    // status === 'unused'：这是第一次第三方提交
    // 检查是否过期
    const expiryCheck = await db.execute(`
      SELECT id FROM pending_authorizations
      WHERE code = ${safeCode} AND app_key = ${safeAppKey} AND status = 'unused' AND expires_at > NOW()
    `);
    if (!expiryCheck.rows?.length) {
      await db.execute(
        `UPDATE pending_authorizations SET status = 'expired' WHERE id = ${pendingAuth.id}`
      );
      return NextResponse.json({ error: '授权码已过期' }, { status: 400 });
    }

    // 将状态从 'unused' 更新为 'pending'，表示第三方已提交，等待用户确认
    await db.execute(
      `UPDATE pending_authorizations SET status = 'pending' WHERE id = ${pendingAuth.id}`
    );

    // 构建确认页面 URL
    const domain = process.env.COZE_PROJECT_DOMAIN_DEFAULT || '';
    const confirmUrl = domain ? `${domain}/oauth/confirm/${code}` : `/oauth/confirm/${code}`;

    // 获取用户名
    const userResult = await db.execute(
      `SELECT username FROM users WHERE id = ${pendingAuth.user_id}`
    );
    const username = userResult.rows?.length ? (userResult.rows[0] as any).username : '用户';

    return NextResponse.json({
      success: true,
      status: 'pending',
      redirectUrl: confirmUrl,
      message: '授权码已接受，请引导用户前往确认页面完成授权',
      username
    });
  } catch (error) {
    console.error('提交授权码失败:', error);
    return NextResponse.json({ error: '提交授权码失败' }, { status: 500 });
  }
}
