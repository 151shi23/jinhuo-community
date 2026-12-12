import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { authenticateUser, Validator } from '@/lib/security';
import { ensureOAuthTables, generateAccessToken, OAUTH_PERMISSIONS } from '@/lib/oauth/utils';

/**
 * POST /api/user/oauth/confirm/[code]
 * 用户确认绑定
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ code: string }> }
) {
  const db = await getDb();
  const authCheck = await authenticateUser(db, request.headers.get('authorization'));
  if (authCheck.error || !authCheck.user) {
    return NextResponse.json({ error: authCheck.error || '未授权' }, { status: 401 });
  }

  await ensureOAuthTables(db);

  try {
    const { code } = await params;
    const safeCode = Validator.sqlString(code.trim().toUpperCase());

    // 查找待确认记录（仅 pending 状态，unused 状态说明第三方还没提交）
    const pendingResult = await db.execute(`
      SELECT pa.id, pa.user_id, pa.app_key, pa.permissions, pa.status, pa.expires_at, oa.app_name
      FROM pending_authorizations pa
      JOIN oauth_apps oa ON pa.app_key = oa.app_key
      WHERE pa.code = ${safeCode} AND pa.user_id = ${authCheck.user.id}
    `);

    if (!pendingResult.rows?.length) {
      return NextResponse.json({ error: '绑定码不存在或不属于您' }, { status: 404 });
    }

    const pending = pendingResult.rows[0] as any;

    if (pending.status === 'confirmed') {
      return NextResponse.json({ error: '该绑定码已使用' }, { status: 400 });
    }
    if (pending.status === 'rejected' || pending.status === 'expired') {
      return NextResponse.json({ error: '该绑定码已失效' }, { status: 400 });
    }
    if (pending.status === 'unused') {
      return NextResponse.json({ error: '该授权码尚未被第三方应用提交，请等待第三方提交后再确认' }, { status: 400 });
    }

    // status === 'pending'：第三方已提交，检查是否过期
    const expiryCheck = await db.execute(
      `SELECT id FROM pending_authorizations WHERE code = ${safeCode} AND status = 'pending' AND expires_at > NOW()`
    );
    if (!expiryCheck.rows?.length) {
      await db.execute(`UPDATE pending_authorizations SET status = 'expired' WHERE id = ${pending.id}`);
      return NextResponse.json({ error: '绑定码已过期，请重新生成' }, { status: 400 });
    }

    const body = await request.json().catch(() => ({}));
    const action = body.action || 'confirm';

    if (action === 'reject') {
      await db.execute(`UPDATE pending_authorizations SET status = 'rejected' WHERE id = ${pending.id}`);
      return NextResponse.json({ success: true, message: '已拒绝绑定' });
    }

    // 检查是否已绑定（活跃状态）
    const existingActiveBinding = await db.execute(
      `SELECT id FROM oauth_bindings WHERE user_id = ${authCheck.user.id} AND app_key = ${Validator.sqlString(pending.app_key)} AND is_active = true`
    );
    if (existingActiveBinding.rows?.length) {
      return NextResponse.json({ error: '您已绑定该应用' }, { status: 400 });
    }

    // 生成 Access Token
    const accessToken = generateAccessToken();
    const perms = typeof pending.permissions === 'string' ? JSON.parse(pending.permissions) : pending.permissions;

    // 检查是否有已软删除的绑定记录（用户之前解绑过）
    const existingInactiveBinding = await db.execute(
      `SELECT id FROM oauth_bindings WHERE user_id = ${authCheck.user.id} AND app_key = ${Validator.sqlString(pending.app_key)} AND is_active = false`
    );

    if (existingInactiveBinding.rows?.length) {
      // 重新激活已有记录并更新 token 和权限
      const inactiveId = (existingInactiveBinding.rows[0] as any).id;
      await db.execute(`
        UPDATE oauth_bindings SET is_active = true, access_token = ${Validator.sqlString(accessToken)}, permissions = ${Validator.sqlString(JSON.stringify(perms))}::jsonb, last_used_at = NULL, created_at = NOW()
        WHERE id = ${inactiveId}
      `);
    } else {
      // 创建新绑定
      await db.execute(`
        INSERT INTO oauth_bindings (user_id, app_key, access_token, permissions)
        VALUES (${authCheck.user.id}, ${Validator.sqlString(pending.app_key)}, ${Validator.sqlString(accessToken)}, ${Validator.sqlString(JSON.stringify(perms))}::jsonb)
      `);
    }

    // 更新待确认记录为已确认
    await db.execute(`UPDATE pending_authorizations SET status = 'confirmed' WHERE id = ${pending.id}`);

    return NextResponse.json({
      success: true,
      binding: {
        appName: pending.app_name,
        appKey: pending.app_key,
        permissions: perms,
        permissionLabels: perms.map((p: string) => OAUTH_PERMISSIONS[p as keyof typeof OAUTH_PERMISSIONS]?.label || p),
        createdAt: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error('确认绑定失败:', error);
    return NextResponse.json({ error: '确认绑定失败' }, { status: 500 });
  }
}
