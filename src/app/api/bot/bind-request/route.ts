export const dynamic = 'force-dynamic';

/**
 * AstrBot 插件 - 发起论坛账号绑定
 * POST /api/bot/bind-request
 * 鉴权：Authorization: Bearer {BOT_API_KEY}
 *
 * 请求体：{ email, platform, platform_user_id, platform_user_name? }
 * 返回：{ bind_url, expires_in, masked_email, already_bound? }
 */

import { NextRequest } from 'next/server';
import { getDb } from '@/lib/db';
import { toRows } from '@/lib/db/rows';
import { Validator } from '@/lib/security';
import {
  ensureBotTables, verifyBotKey, botFail, botOk, checkBotRate,
  isValidBotPlatform, isValidEmail, isValidPlatformUserId,
  maskEmail, maskPlatformId, generateBindToken, siteOrigin,
} from '@/lib/bot';

export async function POST(request: NextRequest) {
  const auth = verifyBotKey(request);
  if (!auth.ok) return botFail('UNAUTHORIZED', auth.error || '鉴权失败', auth.status || 401);
  if (!checkBotRate('bind-req')) return botFail('RATE_LIMITED', '请求过于频繁，请稍后再试', 429);

  await ensureBotTables();
  const db = await getDb();

  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return botFail('INVALID_BODY', '请求体必须是 JSON', 400);
  }

  const email = String(body.email || '').trim().toLowerCase();
  const platform = String(body.platform || '').trim().toLowerCase();
  const platformUserId = String(body.platform_user_id || '').trim();
  const platformUserName = Validator.sanitizeString(String(body.platform_user_name || '').trim().slice(0, 128));

  if (!isValidEmail(email)) return botFail('INVALID_EMAIL', '邮箱格式不正确', 400);
  if (!isValidBotPlatform(platform)) return botFail('INVALID_PLATFORM', '不支持的平台类型', 400);
  if (!isValidPlatformUserId(platformUserId)) return botFail('INVALID_PLATFORM_USER', '平台账号标识不合法（3~128 位字母数字）', 400);

  const safeEmail = Validator.sqlString(email);
  const safePlatform = Validator.sqlString(platform);
  const safePlatformUserId = Validator.sqlString(platformUserId);

  // 查论坛用户
  const userRows = toRows<{ id: number; username: string | null }>(
    await db.execute(`SELECT id, username FROM users WHERE lower(email) = ${safeEmail} LIMIT 1`)
  );
  if (userRows.length === 0) {
    return botFail('EMAIL_NOT_FOUND', '该邮箱未在论坛注册', 404);
  }
  const forumUser = userRows[0];

  // 已绑定检查
  const boundRows = toRows<{ user_id: number }>(await db.execute(
    `SELECT user_id FROM bot_bindings WHERE platform = ${safePlatform} AND platform_user_id = ${safePlatformUserId} LIMIT 1`
  ));
  if (boundRows.length > 0) {
    const sameUser = boundRows[0].user_id === forumUser.id;
    if (sameUser) {
      return botOk({
        already_bound: true,
        message: '该平台账号已绑定此论坛账号，无需重复绑定',
        user_id: forumUser.id,
        username: forumUser.username,
      });
    }
    return botFail('ALREADY_BOUND', `该${platform}账号已绑定其他论坛账号，需先解绑`, 409);
  }

  // 一次性令牌（15 分钟有效，DB 侧 NOW() 计算避免时区偏移）
  const token = generateBindToken();
  const safeName = Validator.sqlString(platformUserName);
  await db.execute(`
    INSERT INTO bot_bind_tokens (token, email, provider, platform, platform_user_id, platform_user_name, status, expires_at)
    VALUES ('${token}', ${safeEmail}, 'astrbot', ${safePlatform}, ${safePlatformUserId}, ${safeName}, 'pending', NOW() + INTERVAL '15 minutes')
  `);

  // 参数名必须用 bt：平台公网网关会过滤名为 token 的查询参数（用户点开即"链接无效"）
  const bindUrl = `${siteOrigin()}/bot-bind?bt=${token}`;

  // 服务端固定的用户提示文本：插件应原样发送，不要让 LLM 改写链接
  // （LLM 自由发挥的 markdown 会导致长链接在 QQ 等客户端被截断/变形）
  const userMessage = [
    `✅ 已找到论坛账号：${forumUser.username || maskEmail(email)}`,
    '',
    '请在 15 分钟内打开下面的链接，确认绑定你的机器人账号：',
    bindUrl,
    '',
    '⚠️ 链接 15 分钟后失效，且仅可使用一次。绑定成功后聊天专属功能即解锁。',
  ].join('\n');

  return botOk({
    bind_url: bindUrl,
    expires_in: 900,
    masked_email: maskEmail(email),
    masked_platform_id: maskPlatformId(platformUserId),
    forum_username: forumUser.username,
    // 直接发送给用户的完整提示文本（纯文本，链接独立成行，请勿改写）
    message: userMessage,
    hint: '请将 message 字段原样发送给用户（不要用 markdown 包裹链接），15 分钟内有效',
  });
}
