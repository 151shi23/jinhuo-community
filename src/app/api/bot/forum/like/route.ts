/**
 * POST /api/bot/forum/like - 机器人代用户点赞
 *
 * 鉴权：Bearer BOT_API_KEY；平台账号必须已绑定论坛账号
 * body: { platform, platform_user_id, post_id }
 * 已赞过的返回 already_liked=true，不重复计数。
 */

import { NextRequest } from 'next/server';
import { getDb } from '@/lib/db';
import { toRows } from '@/lib/db/rows';
import {
  ensureBotTables,
  verifyBotKey,
  botFail,
  botOk,
  checkBotRate,
  isValidBotPlatform,
  isValidPlatformUserId,
  resolveBinding,
} from '@/lib/bot';

export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  const auth = verifyBotKey(request);
  if (!auth.ok) return botFail('UNAUTHORIZED', auth.error || '鉴权失败', auth.status || 401);

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return botFail('INVALID_BODY', '请求体必须是 JSON', 400);
  }

  const platform = String(body.platform || '').trim().toLowerCase();
  const platformUserId = String(body.platform_user_id || '').trim();
  const postId = parseInt(String(body.post_id ?? ''), 10);

  if (!isValidBotPlatform(platform) || !isValidPlatformUserId(platformUserId)) {
    return botFail('INVALID_PARAMS', 'platform / platform_user_id 无效', 400);
  }
  if (!Number.isFinite(postId) || postId <= 0) {
    return botFail('INVALID_POST_ID', 'post_id 无效', 400);
  }
  if (!checkBotRate(`forum:${platform}:${platformUserId}`, 10)) {
    return botFail('RATE_LIMITED', '操作过于频繁，请稍后再试', 429);
  }

  await ensureBotTables();
  const db = await getDb();

  const binding = await resolveBinding(db, platform, platformUserId);
  if (!binding) {
    return botFail('NOT_BOUND', '该平台账号尚未绑定论坛账号', 404);
  }
  const userId = binding.userId;

  const posts = toRows(
    await db.execute(`SELECT id, likes FROM posts WHERE id = ${postId} AND status = 'published' LIMIT 1`)
  );
  if (!posts[0]) {
    return botFail('POST_NOT_FOUND', '帖子不存在或不可点赞', 404);
  }

  const inserted = await db.execute(`
    INSERT INTO post_likes (post_id, user_id) VALUES (${postId}, ${userId})
    ON CONFLICT (post_id, user_id) DO NOTHING
  `);
  const isNew = (inserted?.rowCount ?? 0) > 0;

  if (isNew) {
    await db.execute(`UPDATE posts SET likes = likes + 1 WHERE id = ${postId}`);
  }

  const after = toRows(await db.execute(`SELECT likes FROM posts WHERE id = ${postId} LIMIT 1`));

  return botOk({
    post_id: postId,
    already_liked: !isNew,
    likes: Number(after[0]?.likes) || 0,
    linked_user: { user_id: userId, username: binding.username },
    message: isNew ? '点赞成功。' : '你已经赞过这个帖子了。',
  });
}
