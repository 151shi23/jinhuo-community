import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { authenticateUser } from '@/lib/security';
import { Validator } from '@/lib/security';
import { ensureOAuthTables, generateBindingCode, generateAccessToken, OAUTH_PERMISSIONS } from '@/lib/oauth/utils';

export async function POST(request: NextRequest) {
  try {
    const db = await getDb();
    await ensureOAuthTables(db);

    // 验证用户身份
    const authCheck = await authenticateUser(db, request.headers.get('authorization'));
    if (authCheck.error || !authCheck.user) {
      return NextResponse.json({ error: authCheck.error || '未授权' }, { status: 401 });
    }

    const body = await request.json();
    const { appKey, permissions } = body;

    if (!appKey) {
      return NextResponse.json({ error: '请提供 appKey' }, { status: 400 });
    }

    const safeAppKey = Validator.sqlString(appKey);

    // 检查应用是否存在且活跃
    const appResult = await db.execute(
      `SELECT id, app_name, is_active, permissions FROM oauth_apps WHERE app_key = ${safeAppKey}`
    );
    if (!appResult.rows?.length) {
      return NextResponse.json({ error: '应用不存在' }, { status: 404 });
    }
    const app = appResult.rows[0] as any;
    if (!app.is_active) {
      return NextResponse.json({ error: '该应用已被禁用' }, { status: 400 });
    }

    // 检查是否已绑定（已绑定时仍可生成新码，复用现有绑定）
    const existingBinding = await db.execute(
      `SELECT id, access_token, permissions FROM oauth_bindings WHERE user_id = ${authCheck.user.id} AND app_key = ${safeAppKey} AND is_active = true`
    );
    const alreadyBound = !!existingBinding.rows?.length;

    // 验证请求的权限
    const appPerms = (typeof app.permissions === 'string' ? JSON.parse(app.permissions) : app.permissions) as string[];
    const requestedPerms = Array.isArray(permissions) ? permissions : ['profile'];
    
    // profile 为必选权限
    if (!requestedPerms.includes('profile')) {
      requestedPerms.unshift('profile');
    }

    // 过滤掉应用未申请的权限
    const validPerms = requestedPerms.filter((p: string) => appPerms.includes(p));

    // 生成唯一绑定码
    let code = generateBindingCode();
    let attempts = 0;
    while (attempts < 5) {
      const existingCode = await db.execute(
        `SELECT id FROM pending_authorizations WHERE code = ${Validator.sqlString(code)} AND status IN ('unused', 'pending', 'confirmed')`
      );
      if (!existingCode.rows?.length) break;
      code = generateBindingCode();
      attempts++;
    }

    // 计算过期时间（10分钟后）
    // 数据库 NOW() 返回 UTC+8，因此需要存储 UTC+8 本地时间而非 UTC 时间
    const now = new Date();
    const localNow = new Date(now.getTime() + 8 * 60 * 60 * 1000);
    const expiresAtDate = new Date(localNow.getTime() + 10 * 60 * 1000);
    const pad = (n: number) => n.toString().padStart(2, '0');
    const expiresAtStr = `${expiresAtDate.getFullYear()}-${pad(expiresAtDate.getMonth() + 1)}-${pad(expiresAtDate.getDate())} ${pad(expiresAtDate.getHours())}:${pad(expiresAtDate.getMinutes())}:${pad(expiresAtDate.getSeconds())}`;
    const expiresAt = expiresAtDate.toISOString();

    // 清理该用户同一 appKey 之前的未使用记录
    await db.execute(
      `DELETE FROM pending_authorizations WHERE user_id = ${authCheck.user.id} AND app_key = ${safeAppKey} AND status IN ('unused', 'pending')`
    );

    const safePerms = Validator.sqlString(JSON.stringify(validPerms));

    if (alreadyBound) {
      // 已绑定：复用现有绑定，仅更新权限（如请求了更多权限）
      const binding = existingBinding.rows![0] as any;
      const existingPerms = (typeof binding.permissions === 'string' ? JSON.parse(binding.permissions) : binding.permissions) as string[];
      const needsUpdate = validPerms.some((p: string) => !existingPerms.includes(p));
      if (needsUpdate) {
        const mergedPerms = [...new Set([...existingPerms, ...validPerms])];
        await db.execute(`
          UPDATE oauth_bindings SET permissions = ${Validator.sqlString(JSON.stringify(mergedPerms))}::jsonb
          WHERE id = ${binding.id}
        `);
      }
    } else {
      // 未绑定：创建新绑定
      const accessToken = generateAccessToken();

      // 检查是否有已软删除的绑定记录可复用
      const existingInactiveBinding = await db.execute(
        `SELECT id FROM oauth_bindings WHERE user_id = ${authCheck.user.id} AND app_key = ${safeAppKey} AND is_active = false`
      );

      if (existingInactiveBinding.rows?.length) {
        const inactiveId = (existingInactiveBinding.rows[0] as any).id;
        await db.execute(`
          UPDATE oauth_bindings SET is_active = true, access_token = ${Validator.sqlString(accessToken)}, permissions = ${safePerms}::jsonb, last_used_at = NULL, created_at = NOW()
          WHERE id = ${inactiveId}
        `);
      } else {
        await db.execute(`
          INSERT INTO oauth_bindings (user_id, app_key, access_token, permissions)
          VALUES (${authCheck.user.id}, ${safeAppKey}, ${Validator.sqlString(accessToken)}, ${safePerms}::jsonb)
        `);
      }
    }

    // 插入授权码记录，status='confirmed'（第三方可直接换取 token）
    await db.execute(`
      INSERT INTO pending_authorizations (code, user_id, app_key, permissions, status, expires_at)
      VALUES (${Validator.sqlString(code)}, ${authCheck.user.id}, ${safeAppKey}, ${safePerms}::jsonb, 'confirmed', '${expiresAtStr}')
    `);

    // 构建权限标签
    const permissionLabels = validPerms.map((p: string) => 
      OAUTH_PERMISSIONS[p as keyof typeof OAUTH_PERMISSIONS]?.label || p
    );

    return NextResponse.json({
      success: true,
      code,
      appName: app.app_name,
      permissions: validPerms,
      permissionLabels,
      expiresAt,
      alreadyBound,
      message: alreadyBound
        ? '已生成新的授权码，第三方应用输入此码即可获取授权'
        : '请将此授权码复制到第三方应用中输入，第三方即可直接获取授权'
    });
  } catch (error) {
    console.error('生成授权码失败:', error);
    return NextResponse.json({ error: '生成授权码失败' }, { status: 500 });
  }
}
