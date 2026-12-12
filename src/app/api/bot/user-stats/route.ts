export const dynamic = 'force-dynamic';

/**
 * AstrBot 插件 - 查询绑定用户的论坛数据（机器人展示用）
 * GET /api/bot/user-stats?platform=qq&platform_user_id=123456
 * 鉴权：Authorization: Bearer {BOT_API_KEY}
 *
 * 返回：{ user: { user_id, username, member_days }, stats: { posts, comments, likes, recent_posts[] } }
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
  if (!checkBotRate('user-stats')) return botFail('RATE_LIMITED', '请求过于频繁，请稍后再试', 429);

  await ensureBotTables();
  const db = await getDb();

  const platform = (request.nextUrl.searchParams.get('platform') || '').trim().toLowerCase();
  const platformUserId = (request.nextUrl.searchParams.get('platform_user_id') || '').trim();

  if (!isValidBotPlatform(platform)) return botFail('INVALID_PLATFORM', '不支持的平台类型', 400);
  if (!isValidPlatformUserId(platformUserId)) return botFail('INVALID_PLATFORM_USER', '平台账号标识不合法', 400);

  const safePlatform = platform.replace(/'/g, "''");
  const safePuid = platformUserId.replace(/'/g, "''");

  // 必须已绑定
  const bound = toRows<{ user_id: number; bound_at: string | null }>(await db.execute(
    `SELECT user_id, bound_at FROM bot_bindings WHERE platform = '${safePlatform}' AND platform_user_id = '${safePuid}' LIMIT 1`
  ));
  if (bound.length === 0) {
    return botOk({ bound: false, message: '该平台账号未绑定论坛账号' });
  }
  const userId = bound[0].user_id;

  const users = toRows<{ username: string | null; email: string; created_at: string | null }>(
    await db.execute(`SELECT username, email, created_at FROM users WHERE id = ${userId} LIMIT 1`)
  );
  if (users.length === 0) {
    return botFail('USER_NOT_FOUND', '论坛用户不存在', 404);
  }
  const u = users[0];

  const stats = toRows<{ posts: number; comments: number; likes: number }>(await db.execute(`
    SELECT
      (SELECT COUNT(*)::int FROM posts WHERE user_id = ${userId} AND status = 'published') AS posts,
      (SELECT COUNT(*)::int FROM comments WHERE user_id = ${userId} AND status = 'published') AS comments,
      COALESCE((SELECT SUM(likes)::int FROM posts WHERE user_id = ${userId} AND status = 'published'), 0) AS likes
  `));

  const recent = toRows<{ id: number; title: string; created_at: string }>(await db.execute(`
    SELECT id, title, created_at FROM posts
    WHERE user_id = ${userId} AND status = 'published'
    ORDER BY created_at DESC LIMIT 5
  `));

  return botOk({
    bound: true,
    user: {
      user_id: userId,
      username: u.username || maskEmail(u.email),
      member_days: u.created_at
        ? Math.max(1, Math.floor((Date.now() - new Date(u.created_at.replace(' ', 'T')).getTime()) / 86_400_000))
        : null,
    },
    stats: stats[0] || { posts: 0, comments: 0, likes: 0 },
    recent_posts: recent.map((p) => ({
      id: p.id,
      title: p.title,
      url_path: `/posts/${p.id}`,
      created_at: p.created_at,
    })),
  });
}
