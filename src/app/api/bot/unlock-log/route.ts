export const dynamic = 'force-dynamic';

/**
 * AstrBot 插件 - 记录功能解锁/使用（审计 + 累计次数）
 * POST /api/bot/unlock-log
 * 鉴权：Authorization: Bearer {BOT_API_KEY}
 *
 * 请求体：{ platform, platform_user_id, feature, detail? }
 * 返回：{ logged, user_id, total_uses }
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
  if (!checkBotRate('unlock-log')) return botFail('RATE_LIMITED', '请求过于频繁，请稍后再试', 429);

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
  const feature = String(body.feature || '').trim().slice(0, 64);
  const detail = String(body.detail || '').trim().slice(0, 500);

  if (!isValidBotPlatform(platform)) return botFail('INVALID_PLATFORM', '不支持的平台类型', 400);
  if (!isValidPlatformUserId(platformUserId)) return botFail('INVALID_PLATFORM_USER', '平台账号标识不合法', 400);
  if (!feature || !/^[a-z0-9_]{1,64}$/.test(feature)) {
    return botFail('INVALID_FEATURE', 'feature 必须是 1~64 位小写字母/数字/下划线（如 premium_reply）', 400);
  }

  const safePlatform = platform.replace(/'/g, "''");
  const safePuid = platformUserId.replace(/'/g, "''");

  // 必须已绑定才允许记录解锁
  const bound = toRows<{ user_id: number }>(await db.execute(
    `SELECT user_id FROM bot_bindings WHERE platform = '${safePlatform}' AND platform_user_id = '${safePuid}' LIMIT 1`
  ));
  if (bound.length === 0) {
    return botFail('NOT_BOUND', '该平台账号未绑定论坛账号，无法解锁功能', 404);
  }
  const userId = bound[0].user_id;

  await db.execute(`
    INSERT INTO bot_unlock_logs (user_id, provider, platform, platform_user_id, feature, detail)
    VALUES (${userId}, 'astrbot', '${safePlatform}', '${safePuid}',
            '${feature.replace(/'/g, "''")}', '${detail.replace(/'/g, "''")}')
  `);

  const countRows = toRows<{ total: number }>(await db.execute(
    `SELECT COUNT(*)::int AS total FROM bot_unlock_logs WHERE user_id = ${userId} AND feature = '${feature.replace(/'/g, "''")}'`
  ));

  return botOk({ logged: true, user_id: userId, feature, total_uses: countRows[0]?.total ?? 1 });
}
