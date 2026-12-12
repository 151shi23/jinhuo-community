/**
 * POST /api/bot/forum/comment - 机器人代用户评论
 *
 * 鉴权：Bearer BOT_API_KEY；平台账号必须已绑定论坛账号
 * body: { platform, platform_user_id, post_id, content }
 * 安全：AEGIS 评论功能限制 + 内容检测（与网页端一致），违规自动处罚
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
import { guardFeature } from '@/lib/aegis/punish';
import { checkCommentContent, ensureContentLogTables } from '@/app/api/lib/aegis-middleware';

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
  const content = String(body.content || '').trim();

  if (!isValidBotPlatform(platform)) {
    return botFail('INVALID_PLATFORM', 'platform 无效', 400);
  }
  if (!isValidPlatformUserId(platformUserId)) {
    return botFail('INVALID_PLATFORM_USER', 'platform_user_id 无效', 400);
  }
  if (!Number.isFinite(postId) || postId <= 0) {
    return botFail('INVALID_POST_ID', 'post_id 无效', 400);
  }
  if (content.length < 2 || content.length > 2000) {
    return botFail('INVALID_CONTENT', '评论长度需在 2~2000 字之间', 400);
  }
  if (!checkBotRate(`forum:${platform}:${platformUserId}`, 10)) {
    return botFail('RATE_LIMITED', '操作过于频繁，请稍后再试', 429);
  }

  await ensureBotTables();
  await ensureContentLogTables();
  const db = await getDb();

  const binding = await resolveBinding(db, platform, platformUserId);
  if (!binding) {
    return botFail('NOT_BOUND', '该平台账号尚未绑定论坛账号', 404);
  }
  const userId = binding.userId;

  // 帖子必须存在且已发布
  const posts = toRows(
    await db.execute(`SELECT id, user_id, status, title FROM posts WHERE id = ${postId} LIMIT 1`)
  );
  const post = posts[0];
  if (!post) {
    return botFail('POST_NOT_FOUND', '帖子不存在', 404);
  }
  if (post.status !== 'published') {
    return botFail('POST_NOT_PUBLISHED', '帖子当前不可评论（待审或已下架）', 400);
  }

  const denied = await guardFeature(userId, 'comment');
  if (denied) {
    const j = await denied.json().catch(() => ({}));
    return botFail('AEGIS_RESTRICTED', j?.message || '该用户被限制评论（AEGIS 处罚中）', 403);
  }

  const aegis = await checkCommentContent(content, userId);
  if (!aegis.passed) {
    return botFail('CONTENT_BLOCKED', `内容审核未通过：${aegis.message}`, 403);
  }

  const safeContent = content.replace(/'/g, "''");
  const safeReason = aegis.message.replace(/'/g, "''");
  const commentStatus = aegis.shouldReview ? 'pending' : 'approved';
  const reviewResult = aegis.detection.riskLevel === 'safe' ? 'approved' : 'reviewed';

  const rows = toRows(
    await db.execute(`
      INSERT INTO comments (news_id, user_id, content, status, ai_review_result, ai_review_reason, created_at)
      VALUES (${postId}, ${userId}, '${safeContent}', '${commentStatus}', '${reviewResult}', '${safeReason}', NOW())
      RETURNING id, status
    `)
  );
  const comment = rows[0];

  // 通知帖子作者（非本人评论时）
  const authorId = Number(post.user_id) || 0;
  if (authorId > 0 && authorId !== userId) {
    await db.execute(`
      INSERT INTO notifications (user_id, type, content, is_read, created_at)
      VALUES (${authorId}, 'comment', '${`你的帖子《${String(post.title).replace(/'/g, "''").slice(0, 60)}》收到一条新评论`.replace(/'/g, "''")}', FALSE, NOW())
    `);
  }

  return botOk({
    comment_id: Number(comment.id),
    post_id: postId,
    status: comment.status,
    linked_user: { user_id: userId, username: binding.username },
    message: commentStatus === 'approved' ? '评论已发布。' : '评论已提交，审核通过后展示。',
  });
}
