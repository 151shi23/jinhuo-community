export const dynamic = 'force-dynamic';

/**
 * 用户确认绑定（网页端 /bot-bind 弹窗调用）
 * POST /api/bot/bind-confirm
 * 鉴权：Authorization Bearer JWT（论坛登录态）
 *
 * 请求体：{ token }
 * 校验：登录用户邮箱必须与发起绑定时填写的邮箱一致
 * 返回：{ user_id, platform, platform_user_id, bound_at }
 */

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { toRows } from '@/lib/db/rows';
import { authenticateUser } from '@/lib/security';
import { ensureBotTables } from '@/lib/bot';

export async function POST(request: NextRequest) {
  await ensureBotTables();
  const db = await getDb();

  // 登录态
  const auth = await authenticateUser(db, request.headers.get('authorization'));
  if (!auth.user) {
    return NextResponse.json({ success: false, code: 'UNAUTHORIZED', message: '请先登录论坛账号' }, { status: 401 });
  }

  let body: { token?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ success: false, code: 'INVALID_BODY', message: '请求体必须是 JSON' }, { status: 400 });
  }

  const token = String(body.token || '').trim();
  if (!token || token.length < 16 || token.length > 64 || !/^[A-Za-z0-9_-]+$/.test(token)) {
    return NextResponse.json({ success: false, code: 'INVALID_TOKEN', message: '绑定链接无效或已失效，请在机器人聊天窗口重新发送"绑定"指令获取新链接' }, { status: 400 });
  }

  // 查令牌
  const rows = toRows<{
    id: number;
    email: string;
    platform: string;
    platform_user_id: string;
    status: string;
    remaining_ms: number;
  }>(await db.execute(`
    SELECT id, email, platform, platform_user_id, status,
           EXTRACT(EPOCH FROM (expires_at - NOW())) * 1000 AS remaining_ms
    FROM bot_bind_tokens WHERE token = '${token}' LIMIT 1
  `));
  if (rows.length === 0) {
    return NextResponse.json({ success: false, code: 'TOKEN_NOT_FOUND', message: '绑定请求不存在或已失效' }, { status: 404 });
  }
  const t = rows[0];
  if (t.status !== 'pending') {
    return NextResponse.json({ success: false, code: 'TOKEN_USED', message: '该绑定请求已处理过' }, { status: 409 });
  }
  if (Number(t.remaining_ms || 0) <= 0) {
    return NextResponse.json({ success: false, code: 'TOKEN_EXPIRED', message: '绑定链接已过期，请在机器人处重新发起' }, { status: 410 });
  }

  // 邮箱一致性校验（核心：绑定账号使用用户注册的邮箱）
  const userEmail = (auth.user.email || '').trim().toLowerCase();
  const tokenEmail = (t.email || '').trim().toLowerCase();
  if (!userEmail || userEmail !== tokenEmail) {
    return NextResponse.json({
      success: false,
      code: 'EMAIL_MISMATCH',
      message: '当前登录账号的邮箱与发起绑定时填写的邮箱不一致，请使用正确的论坛账号登录',
    }, { status: 403 });
  }

  // 占用检查（发起后可能被其他绑定抢先完成）
  const safePlatform = t.platform.replace(/'/g, "''");
  const safePuid = t.platform_user_id.replace(/'/g, "''");
  const boundRows = toRows<{ user_id: number }>(await db.execute(
    `SELECT user_id FROM bot_bindings WHERE platform = '${safePlatform}' AND platform_user_id = '${safePuid}' LIMIT 1`
  ));
  if (boundRows.length > 0 && boundRows[0].user_id !== auth.user.id) {
    return NextResponse.json({ success: false, code: 'ALREADY_BOUND', message: '该平台账号刚被其他论坛账号绑定' }, { status: 409 });
  }

  // 写绑定关系（幂等：同用户重复确认覆盖）
  await db.execute(`
    INSERT INTO bot_bindings (user_id, provider, platform, platform_user_id, bound_at)
    VALUES (${auth.user.id}, 'astrbot', '${safePlatform}', '${safePuid}', NOW())
    ON CONFLICT (platform, platform_user_id)
    DO UPDATE SET user_id = EXCLUDED.user_id, provider = EXCLUDED.provider, bound_at = NOW()
  `);

  // 标记令牌已确认
  await db.execute(`UPDATE bot_bind_tokens SET status = 'confirmed', confirmed_at = NOW() WHERE id = ${t.id}`);

  // 站内通知（notifications 表只有 user_id/type/content/is_read/created_at）
  const maskedPuid = t.platform_user_id.length <= 6
    ? t.platform_user_id.slice(0, 1) + '***'
    : t.platform_user_id.slice(0, 3) + '***' + t.platform_user_id.slice(-3);
  const notice = `机器人绑定成功：您的论坛账号已与 ${safePlatform} 账号 ${maskedPuid} 完成绑定，聊天机器人专属功能已解锁`;
  await db.execute(`
    INSERT INTO notifications (user_id, type, content, is_read, created_at)
    VALUES (${auth.user.id}, 'system', '${notice.replace(/'/g, "''")}', false, NOW())
  `);

  return NextResponse.json({
    success: true,
    data: {
      user_id: auth.user.id,
      platform: t.platform,
      platform_user_id: maskedPuid,
      bound_at: new Date().toISOString(),
    },
  });
}
