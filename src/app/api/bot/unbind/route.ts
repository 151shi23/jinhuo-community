export const dynamic = 'force-dynamic';

/**
 * AstrBot 插件 - 解除绑定
 * POST /api/bot/unbind
 * 鉴权：Authorization: Bearer {BOT_API_KEY}
 *
 * 请求体：{ platform, platform_user_id }
 * 返回：{ unbound, user_id? }
 */

import { NextRequest } from 'next/server';
import { getDb } from '@/lib/db';
import { toRows } from '@/lib/db/rows';
import {
  ensureBotTables, verifyBotKey, botFail, botOk, checkBotRate,
  isValidBotPlatform, isValidPlatformUserId,
} from '@/lib/bot';

export async function POST(request: NextRequest) {
  const auth = verifyBotKey(request);
  if (!auth.ok) return botFail('UNAUTHORIZED', auth.error || '鉴权失败', auth.status || 401);
  if (!checkBotRate('unbind')) return botFail('RATE_LIMITED', '请求过于频繁，请稍后再试', 429);

  await ensureBotTables();
  const db = await getDb();

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return botFail('INVALID_BODY', '请求体必须是 JSON', 400);
  }

  const platform = String(body.platform || '').trim().toLowerCase();
  const platformUserId = String(body.platform_user_id || '').trim();

  if (!isValidBotPlatform(platform)) return botFail('INVALID_PLATFORM', '不支持的平台类型', 400);
  if (!isValidPlatformUserId(platformUserId)) return botFail('INVALID_PLATFORM_USER', '平台账号标识不合法', 400);

  const safePlatform = platform.replace(/'/g, "''");
  const safePuid = platformUserId.replace(/'/g, "''");

  const existing = toRows<{ user_id: number }>(await db.execute(
    `SELECT user_id FROM bot_bindings WHERE platform = '${safePlatform}' AND platform_user_id = '${safePuid}' LIMIT 1`
  ));
  if (existing.length === 0) {
    return botOk({ unbound: false, message: '该平台账号未绑定论坛账号' });
  }

  await db.execute(`DELETE FROM bot_bindings WHERE platform = '${safePlatform}' AND platform_user_id = '${safePuid}'`);

  // 通知被解绑用户
  const notice = `机器人绑定已解除：您的论坛账号与 ${safePlatform} 账号的绑定已解除`;
  await db.execute(`
    INSERT INTO notifications (user_id, type, content, is_read, created_at)
    VALUES (${existing[0].user_id}, 'system', '${notice.replace(/'/g, "''")}', false, NOW())
  `).catch(() => { /* 通知失败不影响解绑 */ });

  return botOk({ unbound: true, user_id: existing[0].user_id });
}
