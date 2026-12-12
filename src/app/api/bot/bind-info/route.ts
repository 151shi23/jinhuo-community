export const dynamic = 'force-dynamic';

/**
 * 绑定意图信息查询（公开，/bot-bind 页面弹窗展示用）
 * GET /api/bot/bind-info?token=xxx
 *
 * 返回：{ status, platform, masked_platform_id, platform_user_name, masked_email, expires_in, forum_username? }
 */

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { toRows } from '@/lib/db/rows';
import {
  ensureBotTables, maskEmail, maskPlatformId,
} from '@/lib/bot';

export async function GET(request: NextRequest) {
  await ensureBotTables();
  const db = await getDb();

  // 参数名兼容 bt（新）/ token（旧）；公网网关会过滤 token 查询参数，链接统一用 bt
  const token = (request.nextUrl.searchParams.get('bt') || request.nextUrl.searchParams.get('token') || '').trim();
  if (!token || token.length < 16 || token.length > 64 || !/^[A-Za-z0-9_-]+$/.test(token)) {
    return NextResponse.json({ success: false, code: 'INVALID_TOKEN', message: '绑定链接无效或已失效，请在机器人聊天窗口重新发送"绑定"指令获取新链接' }, { status: 400 });
  }

  const rows = toRows<{
    status: string;
    email: string;
    platform: string;
    platform_user_id: string;
    platform_user_name: string | null;
    expires_at: string;
    remaining_ms: number;
  }>(await db.execute(`
    SELECT status, email, platform, platform_user_id, platform_user_name, expires_at,
           EXTRACT(EPOCH FROM (expires_at - NOW())) * 1000 AS remaining_ms
    FROM bot_bind_tokens WHERE token = '${token}' LIMIT 1
  `));

  if (rows.length === 0) {
    return NextResponse.json({ success: false, code: 'TOKEN_NOT_FOUND', message: '绑定请求不存在或已失效' }, { status: 404 });
  }

  const t = rows[0];
  const remainingMs = Math.max(0, Number(t.remaining_ms || 0));
  if (t.status === 'pending' && remainingMs <= 0) {
    return NextResponse.json({ success: false, code: 'TOKEN_EXPIRED', message: '绑定链接已过期，请在机器人处重新发起绑定' }, { status: 410 });
  }

  return NextResponse.json({
    success: true,
    data: {
      status: t.status,
      platform: t.platform,
      masked_platform_id: maskPlatformId(t.platform_user_id),
      platform_user_name: t.platform_user_name,
      masked_email: maskEmail(t.email),
      expires_in: Math.floor(remainingMs / 1000),
    },
  });
}
