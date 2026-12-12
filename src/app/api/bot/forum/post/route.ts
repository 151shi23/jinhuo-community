/**
 * POST /api/bot/forum/post - 机器人代用户发帖
 *
 * 鉴权：Bearer BOT_API_KEY；平台账号必须已绑定论坛账号
 * body: { platform, platform_user_id, title, content, categoryId? }
 * 安全：AEGIS 发帖功能限制 + 封禁检查 + 内容检测（与网页端完全一致），违规自动处罚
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
  notifyUser,
} from '@/lib/bot';
import { guardFeature } from '@/lib/aegis/punish';
import { checkPostContent, ensureContentLogTables } from '@/app/api/lib/aegis-middleware';
import { checkUserBanStatus } from '@/app/api/lib/ban-check';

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
  const title = String(body.title || '').trim();
  const content = String(body.content || '').trim();
  const categoryIdRaw = parseInt(String(body.categoryId ?? ''), 10);

  if (!isValidBotPlatform(platform)) {
    return botFail('INVALID_PLATFORM', 'platform 无效', 400);
  }
  if (!isValidPlatformUserId(platformUserId)) {
    return botFail('INVALID_PLATFORM_USER', 'platform_user_id 无效', 400);
  }
  if (title.length < 5 || title.length > 150) {
    return botFail('INVALID_TITLE', '标题长度需在 5~150 字之间', 400);
  }
  if (content.length < 10 || content.length > 20000) {
    return botFail('INVALID_CONTENT', '正文长度需在 10~20000 字之间', 400);
  }
  if (!checkBotRate(`forum:${platform}:${platformUserId}`, 10)) {
    return botFail('RATE_LIMITED', '操作过于频繁，请稍后再试', 429);
  }

  await ensureBotTables();
  await ensureContentLogTables();
  const db = await getDb();

  const binding = await resolveBinding(db, platform, platformUserId);
  if (!binding) {
    return botFail('NOT_BOUND', '该平台账号尚未绑定论坛账号，请先让用户完成绑定', 404);
  }
  const userId = binding.userId;

  // 与网页端一致的三重检查
  const denied = await guardFeature(userId, 'post');
  if (denied) {
    const j = await denied.json().catch(() => ({}));
    return botFail('AEGIS_RESTRICTED', j?.message || '该用户被限制发帖（AEGIS 处罚中）', 403);
  }

  const banCheck = await checkUserBanStatus(userId);
  if (banCheck.banned) {
    return botFail('USER_BANNED', `无法发帖：${banCheck.reason}`, 403);
  }

  const aegis = await checkPostContent(title, content, userId);
  if (!aegis.passed) {
    return botFail('CONTENT_BLOCKED', `内容审核未通过：${aegis.message}`, 403);
  }

  // 分类：未传则取最小 id 的分类
  let categoryId = Number.isFinite(categoryIdRaw) && categoryIdRaw > 0 ? categoryIdRaw : 0;
  if (!categoryId) {
    const cats = toRows(await db.execute(`SELECT MIN(id)::int AS id FROM categories`));
    categoryId = Number(cats[0]?.id) || 0;
  }
  if (!categoryId) {
    return botFail('NO_CATEGORY', '论坛暂无可用分类', 500);
  }
  const catExists = toRows(await db.execute(`SELECT id FROM categories WHERE id = ${categoryId} LIMIT 1`));
  if (!catExists[0]) {
    return botFail('INVALID_CATEGORY', 'categoryId 不存在', 400);
  }

  const safeTitle = title.replace(/'/g, "''");
  const safeContent = content.replace(/'/g, "''");

  const rows = toRows(
    await db.execute(`
      INSERT INTO posts (user_id, category_id, channel_id, title, content, likes, comments_count, status, link_recognition, link_settings, post_type)
      VALUES (${userId}, ${categoryId}, NULL, '${safeTitle}', '${safeContent}', 0, 0, 'pending', TRUE, '{}', 'post')
      RETURNING id, status
    `)
  );
  const post = rows[0];

  await notifyUser(db, userId, `你通过机器人发布的帖子《${title.slice(0, 60)}》已提交，审核通过后将在论坛展示。`);

  return botOk({
    post_id: Number(post.id),
    status: post.status,
    linked_user: { user_id: userId, username: binding.username },
    message: '帖子已提交审核，通过后将在论坛展示。',
  });
}
