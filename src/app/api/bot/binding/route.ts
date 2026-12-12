export const dynamic = 'force-dynamic';

/**
 * AstrBot 插件 - 查询平台账号绑定状态（功能解锁依据）
 * GET /api/bot/binding?platform=qq&platform_user_id=123456
 * 鉴权：Authorization: Bearer {BOT_API_KEY}
 *
 * 返回：{ bound, user?: { user_id, username, email_masked, member_days }, bound_at }
 */

import { NextRequest } from 'next/server';
import { getDb } from '@/lib/db';
import { toRows } from '@/lib/db/rows';
import {
  ensureBotTables, verifyBotKey, botFail, botOk, checkBotRate,
  isValidBotPlatform, isValidPlatformUserId, maskEmail,
} from '@/lib/bot';

export async function GET(request: NextRequest) {
  const auth = verifyBotKey(request);
  if (!auth.ok) return botFail('UNAUTHORIZED', auth.error || '鉴权失败', auth.status || 401);
  if (!checkBotRate('binding')) return botFail('RATE_LIMITED', '请求过于频繁，请稍后再试', 429);

  await ensureBotTables();
  const db = await getDb();

  const platform = (request.nextUrl.searchParams.get('platform') || '').trim().toLowerCase();
  const platformUserId = (request.nextUrl.searchParams.get('platform_user_id') || '').trim();
  const withStats = request.nextUrl.searchParams.get('with_stats') === '1';

  if (!isValidBotPlatform(platform)) return botFail('INVALID_PLATFORM', '不支持的平台类型', 400);
  if (!isValidPlatformUserId(platformUserId)) return botFail('INVALID_PLATFORM_USER', '平台账号标识不合法', 400);

  const safePlatform = platform.replace(/'/g, "''");
  const safePuid = platformUserId.replace(/'/g, "''");

  const rows = toRows<{
    user_id: number;
    username: string | null;
    email: string;
    bound_at: string | null;
    created_at: string | null;
  }>(await db.execute(`
    SELECT b.user_id, u.username, u.email, b.bound_at, u.created_at
    FROM bot_bindings b JOIN users u ON u.id = b.user_id
    WHERE b.platform = '${safePlatform}' AND b.platform_user_id = '${safePuid}'
    LIMIT 1
  `));

  if (rows.length === 0) {
    return botOk({ bound: false, platform, platform_user_id: platformUserId });
  }

  const r = rows[0];
  const data: Record<string, unknown> = {
    bound: true,
    platform,
    platform_user_id: platformUserId,
    user: {
      user_id: r.user_id,
      username: r.username || maskEmail(r.email),
      email_masked: maskEmail(r.email),
      member_days: r.created_at
        ? Math.max(1, Math.floor((Date.now() - new Date(r.created_at.replace(' ', 'T')).getTime()) / 86_400_000))
        : null,
    },
    bound_at: r.bound_at,
    features: { bot_linked: true },
  };

  // 可选：附带论坛数据统计（发帖/评论/获赞）
  if (withStats) {
    const stats = toRows<{ posts: number; comments: number; likes: number }>(await db.execute(`
      SELECT
        (SELECT COUNT(*)::int FROM posts WHERE user_id = ${r.user_id} AND status = 'published') AS posts,
        (SELECT COUNT(*)::int FROM comments WHERE user_id = ${r.user_id} AND status = 'published') AS comments,
        COALESCE((SELECT SUM(likes)::int FROM posts WHERE user_id = ${r.user_id} AND status = 'published'), 0) AS likes
    `));
    data.stats = stats[0] || { posts: 0, comments: 0, likes: 0 };
  }

  return botOk(data);
}
