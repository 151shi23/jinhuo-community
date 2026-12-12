/**
 * 安全的终端命令处理器
 * 所有 SQL 查询都使用验证后的输入（由于 SDK 不支持参数化查询）
 */

import { ADMIN_EMAILS, SUPER_ADMIN_EMAIL } from '@/app/config/admin-emails';
import { Validator } from '@/lib/security';

/**
 * 安全的查询执行（使用模板字符串拼接，所有输入必须验证）
 */
async function safeQuery(db: any, query: string) {
  return await db.execute(query);
}

/**
 * 安全更新用户
 */
async function safeUpdateUserBanStatus(db: any, userId: number, status: 'banned' | 'active', reason?: string) {
  const safeReason = reason ? Validator.sqlString(reason) : 'NULL';
  return await safeQuery(db, `UPDATE users SET ban_status = '${status}', ban_reason = ${safeReason} WHERE id = ${userId}`);
}

/**
 * 安全更新禁言状态
 */
async function safeUpdateMuteStatus(db: any, userId: number, bannedUntil?: string) {
  const timestamp = bannedUntil ? Validator.sqlString(bannedUntil) : 'NULL';
  return await safeQuery(db, `UPDATE users SET comment_banned_until = ${timestamp} WHERE id = ${userId}`);
}

/**
 * 安全更新贡献点
 */
async function safeUpdateContributionPoints(db: any, userId: number, amount: number, isAdd: boolean) {
  const operator = isAdd ? '+' : '-';
  return await safeQuery(db, `UPDATE users SET contribution_points = contribution_points ${operator} ${amount} WHERE id = ${userId}`);
}

// ============ 用户管理命令 ============

/**
 * /jy 用户ID y/n 禁言时长（分钟）
 */
export async function handleJyCommand(db: any, parts: string[]) {
  if (parts.length < 3) {
    return { output: '用法: /jy 用户ID y/n 禁言时长（分钟）', success: false };
  }

  const userId = parseInt(parts[1]);
  const action = parts[2].toLowerCase();
  const duration = parseInt(parts[3]) || 0;

  if (isNaN(userId) || userId <= 0) {
    return { output: '错误: 用户ID必须是正整数', success: false };
  }

  if (action === 'y') {
    await safeUpdateMuteStatus(db, userId);
    return { output: `✓ 用户 ${userId} 已解除评论禁言`, success: true };
  } else if (action === 'n') {
    const bannedUntil = new Date(Date.now() + duration * 60 * 1000).toISOString();
    await safeUpdateMuteStatus(db, userId, bannedUntil);
    return { output: `✓ 用户 ${userId} 已禁言 ${duration} 分钟`, success: true };
  } else {
    return { output: '错误: 操作必须是 y (解除) 或 n (增加)', success: false };
  }
}

/**
 * /k 用户id y - y是解封，没有y则是封禁
 */
export async function handleKCommand(db: any, parts: string[]) {
  if (parts.length < 2) {
    return { output: '用法: /k 用户ID [y]', success: false };
  }

  const userId = parseInt(parts[1]);
  const unban = parts[2]?.toLowerCase() === 'y';

  if (isNaN(userId) || userId <= 0) {
    return { output: '错误: 用户ID必须是正整数', success: false };
  }

  if (unban) {
    await safeUpdateUserBanStatus(db, userId, 'active');
    return { output: `✓ 用户 ${userId} 已解封`, success: true };
  } else {
    await safeUpdateUserBanStatus(db, userId, 'banned', '管理员封禁');
    return { output: `✓ 用户 ${userId} 已封禁`, success: true };
  }
}

/**
 * /j 用户id y/n 数量 - y加贡献点，n减贡献点
 */
export async function handleJCommand(db: any, parts: string[]) {
  if (parts.length < 4) {
    return { output: '用法: /j 用户ID y/n 数量', success: false };
  }

  const userId = parseInt(parts[1]);
  const action = parts[2].toLowerCase();
  const amount = parseInt(parts[3]);

  if (isNaN(userId) || isNaN(amount) || userId <= 0 || amount <= 0) {
    return { output: '错误: 用户ID和数量必须是正整数', success: false };
  }

  const isAdd = action === 'y';
  await safeUpdateContributionPoints(db, userId, amount, isAdd);

  const actionText = isAdd ? '增加' : '扣除';
  return { output: `✓ 用户 ${userId} 已${actionText} ${amount} 贡献点`, success: true };
}

/**
 * /reset-failures 用户ID
 */
export async function handleResetFailuresCommand(db: any, parts: string[]) {
  if (parts.length < 2) {
    return { output: '用法: /reset-failures 用户ID', success: false };
  }

  const userId = parseInt(parts[1]);

  if (isNaN(userId) || userId <= 0) {
    return { output: '错误: 用户ID必须是正整数', success: false };
  }

  await safeQuery(db, `DELETE FROM user_task_failures WHERE user_id = ${userId}`);
  return { output: `✓ 用户 ${userId} 的任务失败次数已重置`, success: true };
}

/**
 * /points 用户ID
 */
export async function handlePointsCommand(db: any, parts: string[]) {
  if (parts.length < 2) {
    return { output: '用法: /points 用户ID', success: false };
  }

  const userId = parseInt(parts[1]);

  if (isNaN(userId) || userId <= 0) {
    return { output: '错误: 用户ID必须是正整数', success: false };
  }

  const result = await safeQuery(db, `SELECT id, email, contribution_points FROM users WHERE id = ${userId}`);
  if (result.rows.length === 0) {
    return { output: `用户 ${userId} 不存在`, success: false };
  }

  const user = result.rows[0];
  return { output: `用户 ${userId}: ${user.email}\n贡献点: ${user.contribution_points}`, success: true };
}

/**
 * /ban 用户ID 原因
 */
export async function handleBanCommand(db: any, parts: string[]) {
  if (parts.length < 3) {
    return { output: '用法: /ban 用户ID 原因', success: false };
  }

  const userId = parseInt(parts[1]);
  const reason = parts.slice(2).join(' ');

  if (isNaN(userId) || userId <= 0) {
    return { output: '错误: 用户ID必须是正整数', success: false };
  }

  await safeUpdateUserBanStatus(db, userId, 'banned', reason);
  return { output: `✓ 用户 ${userId} 已封禁\n原因: ${reason}`, success: true };
}

/**
 * /unban 用户ID
 */
export async function handleUnbanCommand(db: any, parts: string[]) {
  if (parts.length < 2) {
    return { output: '用法: /unban 用户ID', success: false };
  }

  const userId = parseInt(parts[1]);

  if (isNaN(userId) || userId <= 0) {
    return { output: '错误: 用户ID必须是正整数', success: false };
  }

  await safeUpdateUserBanStatus(db, userId, 'active');
  return { output: `✓ 用户 ${userId} 已解封`, success: true };
}

/**
 * /mute 用户ID 时长(分钟)
 */
export async function handleMuteCommand(db: any, parts: string[]) {
  if (parts.length < 3) {
    return { output: '用法: /mute 用户ID 时长(分钟)', success: false };
  }

  const userId = parseInt(parts[1]);
  const duration = parseInt(parts[2]);

  if (isNaN(userId) || isNaN(duration) || userId <= 0 || duration <= 0) {
    return { output: '错误: 用户ID和时长必须是正整数', success: false };
  }

  const bannedUntil = new Date(Date.now() + duration * 60 * 1000).toISOString();
  await safeUpdateMuteStatus(db, userId, bannedUntil);
  return { output: `✓ 用户 ${userId} 已被禁言 ${duration} 分钟`, success: true };
}

/**
 * /unmute 用户ID
 */
export async function handleUnmuteCommand(db: any, parts: string[]) {
  if (parts.length < 2) {
    return { output: '用法: /unmute 用户ID', success: false };
  }

  const userId = parseInt(parts[1]);

  if (isNaN(userId) || userId <= 0) {
    return { output: '错误: 用户ID必须是正整数', success: false };
  }

  await safeUpdateMuteStatus(db, userId);
  return { output: `✓ 用户 ${userId} 已解除禁言`, success: true };
}

/**
 * /user 用户ID - 查看用户信息
 */
export async function handleUserCommand(db: any, parts: string[]) {
  if (parts.length < 2) {
    return { output: '用法: /user 用户ID', success: false };
  }

  const userId = parseInt(parts[1]);

  if (isNaN(userId) || userId <= 0) {
    return { output: '错误: 用户ID必须是正整数', success: false };
  }

  const result = await safeQuery(
    db,
    `SELECT id, username, email, role, contribution_points, fire_coins, ban_status, ban_reason, 
            comment_banned_until, created_at, updated_at 
     FROM users WHERE id = ${userId}`
  );

  if (result.rows.length === 0) {
    return { output: `用户 ${userId} 不存在`, success: false };
  }

  const user = result.rows[0];
  const roleBadge = ADMIN_EMAILS.includes(user.email) ? '[管理员] ' : '';
  const bannedInfo = user.ban_status === 'banned' ? `\n封禁状态: 是 (原因: ${user.ban_reason})` : '\n封禁状态: 否';
  const mutedInfo = user.comment_banned_until
    ? `\n禁言至: ${new Date(user.comment_banned_until).toLocaleString('zh-CN')}`
    : '\n禁言状态: 否';

  return {
    output: `=== 用户信息 (ID: ${userId}) ===\n` +
      `${roleBadge}${user.username || ''} (${user.email})\n` +
      `贡献点: ${user.contribution_points}\n` +
      `🔥币: ${user.fire_coins}\n` +
      `角色: ${user.role}\n` +
      `注册时间: ${new Date(user.created_at).toLocaleString('zh-CN')}` +
      `${bannedInfo}${mutedInfo}`,
    success: true
  };
}

/**
 * /ai 用户ID - 增强用户（用于AI反作弊系统）
 */
export async function handleAiCommand(db: any, parts: string[]) {
  if (parts.length < 2) {
    return { output: '用法: /ai 用户ID', success: false };
  }

  const userId = parseInt(parts[1]);

  if (isNaN(userId) || userId <= 0) {
    return { output: '错误: 用户ID必须是正整数', success: false };
  }

  const result = await safeQuery(db, `SELECT id FROM users WHERE id = ${userId}`);
  if (result.rows.length === 0) {
    return { output: `用户 ${userId} 不存在`, success: false };
  }

  // 更新用户为增强状态
  await safeQuery(db, `UPDATE users SET is_ai_enhanced = true WHERE id = ${userId}`);

  return { output: `✓ 用户 ${userId} 已标记为AI增强用户`, success: true };
}
