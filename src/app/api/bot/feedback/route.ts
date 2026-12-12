/**
 * POST /api/bot/feedback - 机器人代收用户反馈
 *
 * 鉴权：Bearer BOT_API_KEY
 * body: { platform, platform_user_id, content, category?, contact? }
 * - 已绑定的平台账号会关联论坛用户并发站内感谢通知；未绑定也接受（仅记平台账号）
 */

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { toRows } from '@/lib/db/rows';
import {
  ensureBotTables,
  verifyBotKey,
  botFail,
  botOk,
  checkBotRate,
  isValidBotPlatform,
  isValidFeedbackCategory,
  isValidPlatformUserId,
  resolveBinding,
  notifyUser,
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
  const content = String(body.content || '').trim();
  const category = String(body.category || 'other').trim().toLowerCase();
  const contact = String(body.contact || '').trim();

  if (!isValidBotPlatform(platform)) {
    return botFail('INVALID_PLATFORM', `platform 必须是：qq / wechat / telegram / discord / dingtalk / feishu`, 400);
  }
  if (!isValidPlatformUserId(platformUserId)) {
    return botFail('INVALID_PLATFORM_USER', 'platform_user_id 无效（3~128 位字母数字）', 400);
  }
  if (content.length < 5 || content.length > 2000) {
    return botFail('INVALID_CONTENT', '反馈内容长度需在 5~2000 字之间', 400);
  }
  if (!isValidFeedbackCategory(category)) {
    return botFail('INVALID_CATEGORY', 'category 必须是：bug / suggestion / complaint / other', 400);
  }
  if (contact.length > 255) {
    return botFail('INVALID_CONTACT', '联系方式过长（≤255 字符）', 400);
  }
  if (!checkBotRate(`feedback:${platform}:${platformUserId}`, 10)) {
    return botFail('RATE_LIMITED', '反馈提交过于频繁，请稍后再试', 429);
  }

  await ensureBotTables();
  const db = await getDb();

  // 解析绑定（可选：未绑定也收反馈，绑定则关联论坛账号）
  const binding = await resolveBinding(db, platform, platformUserId);
  const userId = binding?.userId || 0;

  const safeContent = content.replace(/'/g, "''");
  const safeContact = contact.replace(/'/g, "''");

  const rows = toRows(
    await db.execute(`
      INSERT INTO bot_feedbacks (user_id, platform, platform_user_id, category, content, contact)
      VALUES (${userId}, '${platform}', '${platformUserId.replace(/'/g, "''")}', '${category}', '${safeContent}', ${safeContact ? `'${safeContact}'` : 'NULL'})
      RETURNING id, created_at
    `)
  );
  const fb = rows[0];

  // 已绑定用户：发站内感谢通知
  if (binding) {
    await notifyUser(db, binding.userId, `收到你通过机器人提交的反馈（编号 #${fb.id}），感谢你的意见，我们会认真处理！`);
  }

  return botOk({
    feedback_id: Number(fb.id),
    bound: !!binding,
    linked_user: binding ? { user_id: binding.userId, username: binding.username } : null,
    message: binding
      ? '反馈已提交并关联论坛账号，已向用户发送感谢通知。'
      : '反馈已提交（用户未绑定论坛账号，仅记录平台账号）。',
  });
}
