/**
 * 安全的终端命令处理器（第二部分）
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
 * 安全插入
 */
async function safeInsert(db: any, query: string) {
  return await db.execute(query + ' RETURNING id');
}

/**
 * 安全删除
 */
async function safeDelete(db: any, query: string) {
  return await db.execute(query);
}

/**
 * /search-email 邮箱
 */
export async function handleSearchEmailCommand(db: any, parts: string[]) {
  if (parts.length < 2) {
    return { output: '用法: /search-email 邮箱', success: false };
  }

  const email = parts[1];
  // 验证邮箱格式并转义
  const safeEmail = email.replace(/[^a-zA-Z0-9@._-]/g, '');

  const result = await safeQuery(
    db,
    `SELECT id, email, contribution_points, ban_status, ban_reason, comment_banned_until, created_at
     FROM users WHERE email ILIKE '%${safeEmail}%' ORDER BY id DESC LIMIT 20`
  );

  if (result.rows.length === 0) {
    return { output: `未找到匹配邮箱的用户`, success: false };
  }

  let output = `=== 搜索结果 (${result.rows.length} 条) ===\n`;
  for (const user of result.rows) {
    const roleBadge = ADMIN_EMAILS.includes(user.email) ? ' [管理员]' : '';
    const bannedInfo = user.ban_status === 'banned' ? ` [封禁: ${user.ban_reason}]` : '';
    const mutedInfo = user.comment_banned_until ? ` [禁言至${new Date(user.comment_banned_until).toLocaleString('zh-CN')}]` : '';
    output += `ID: ${user.id} | ${user.email}${roleBadge}\n`;
    output += `  贡献点: ${user.contribution_points} | 注册时间: ${new Date(user.created_at).toLocaleString('zh-CN')}\n`;
    if (bannedInfo || mutedInfo) {
      output += `  状态: ${bannedInfo}${mutedInfo}\n`;
    }
    output += '\n';
  }

  return { output: output.trim(), success: true };
}

/**
 * /restore-stock 商品ID 数量
 */
export async function handleRestoreStockCommand(db: any, parts: string[]) {
  if (parts.length < 3) {
    return { output: '用法: /restore-stock 商品ID 数量', success: false };
  }

  const productId = parseInt(parts[1]);
  const quantity = parseInt(parts[2]);

  if (isNaN(productId) || isNaN(quantity) || productId <= 0 || quantity <= 0) {
    return { output: '错误: 商品ID和数量必须是正整数', success: false };
  }

  const productResult = await safeQuery(db, `SELECT id, name, stock FROM products WHERE id = ${productId}`);
  if (productResult.rows.length === 0) {
    return { output: `错误: 商品 ${productId} 不存在`, success: false };
  }

  const product = productResult.rows[0];
  const oldStock = product.stock;

  await safeQuery(db, `UPDATE products SET stock = stock + ${quantity} WHERE id = ${productId}`);

  const updatedProduct = (await safeQuery(db, `SELECT stock FROM products WHERE id = ${productId}`)).rows[0];

  return {
    output: `✓ 商品 "${product.name}" (ID: ${productId}) 库存已恢复\n  原库存: ${oldStock}\n  增加数量: ${quantity}\n  当前库存: ${updatedProduct.stock}`,
    success: true
  };
}

/**
 * /add-task 标题 奖励 描述
 */
export async function handleAddTaskCommand(db: any, parts: string[]) {
  if (parts.length < 4) {
    return { output: '用法: /add-task 标题 奖励 描述', success: false };
  }

  const title = parts[1];
  const reward = parseInt(parts[2]);
  const description = parts.slice(3).join(' ');

  if (isNaN(reward) || reward <= 0) {
    return { output: '错误: 奖励必须是正整数', success: false };
  }

  const safeTitle = Validator.sqlString(title);
  const safeDesc = Validator.sqlString(description);

  const result = await safeInsert(
    db,
    `INSERT INTO tasks (title, reward, description, created_at) VALUES (${safeTitle}, ${reward}, ${safeDesc}, NOW())`
  );

  const taskId = result.rows[0].id;
  return { output: `✓ 任务已创建 (ID: ${taskId})\n  标题: ${title}\n  奖励: ${reward} 贡献点`, success: true };
}

/**
 * /delete-task 任务ID
 */
export async function handleDeleteTaskCommand(db: any, parts: string[]) {
  if (parts.length < 2) {
    return { output: '用法: /delete-task 任务ID', success: false };
  }

  const taskId = parseInt(parts[1]);

  if (isNaN(taskId) || taskId <= 0) {
    return { output: '错误: 任务ID必须是正整数', success: false };
  }

  const taskResult = await safeQuery(db, `SELECT id, title FROM tasks WHERE id = ${taskId}`);
  if (taskResult.rows.length === 0) {
    return { output: `错误: 任务 ${taskId} 不存在`, success: false };
  }

  const task = taskResult.rows[0];
  const submissionCount = (await safeQuery(db, `SELECT COUNT(*) as count FROM task_submissions WHERE task_id = ${taskId}`)).rows[0].count;

  if (submissionCount > 0) {
    return { output: `警告: 任务 "${task.title}" 有 ${submissionCount} 条提交记录，建议不要删除`, success: false };
  }

  await safeDelete(db, `DELETE FROM tasks WHERE id = ${taskId}`);
  return { output: `✓ 任务 "${task.title}" (ID: ${taskId}) 已删除`, success: true };
}

/**
 * /user-details 用户ID
 */
export async function handleUserDetailsCommand(db: any, parts: string[]) {
  if (parts.length < 2) {
    return { output: '用法: /user-details 用户ID', success: false };
  }

  const userId = parseInt(parts[1]);

  if (isNaN(userId) || userId <= 0) {
    return { output: '错误: 用户ID必须是正整数', success: false };
  }

  const userResult = await safeQuery(
    db,
    `SELECT id, email, contribution_points, ban_status, ban_reason, comment_banned_until, created_at
     FROM users WHERE id = ${userId}`
  );

  if (userResult.rows.length === 0) {
    return { output: `用户 ${userId} 不存在`, success: false };
  }

  const user = userResult.rows[0];
  const isAdmin = ADMIN_EMAILS.includes(user.email);
  const roleBadge = isAdmin ? ' [管理员]' : '';

  const orderStats = await safeQuery(
    db,
    `SELECT 
      COUNT(*) as total,
      COUNT(*) FILTER (WHERE status = 'pending') as pending,
      COUNT(*) FILTER (WHERE status = 'approved') as approved,
      COUNT(*) FILTER (WHERE status = 'rejected') as rejected,
      SUM(CASE WHEN status = 'approved' THEN contribution_points ELSE 0 END) as total_spent
    FROM orders WHERE user_id = ${userId}`
  );

  const taskStats = await safeQuery(
    db,
    `SELECT 
      COUNT(*) as total,
      COUNT(*) FILTER (WHERE status = 'pending') as pending,
      COUNT(*) FILTER (WHERE status = 'approved') as approved,
      COUNT(*) FILTER (WHERE status = 'rejected') as rejected,
      SUM(CASE WHEN status = 'approved' THEN reward ELSE 0 END) as total_earned
    FROM task_submissions WHERE user_id = ${userId}`
  );

  const failureCount = (await safeQuery(db, `SELECT COUNT(*) as count FROM user_task_failures WHERE user_id = ${userId}`)).rows[0].count;
  const commentCount = (await safeQuery(db, `SELECT COUNT(*) as count FROM comments WHERE user_id = ${userId}`)).rows[0].count;
  const violationCount = (await safeQuery(db, `SELECT COUNT(*) as count FROM comment_violations WHERE user_id = ${userId}`)).rows[0].count;

  const bannedInfo = user.ban_status === 'banned' ? `\n  封禁原因: ${user.ban_reason}` : '';
  const mutedInfo = user.comment_banned_until ? `\n  禁言至: ${new Date(user.comment_banned_until).toLocaleString('zh-CN')}` : '';

  return {
    output: `=== 用户详细信息 (ID: ${userId}) ===

【基本信息】
邮箱: ${user.email}${roleBadge}
角色: ${isAdmin ? '管理员' : '普通用户'}
贡献点: ${user.contribution_points}
注册时间: ${new Date(user.created_at).toLocaleString('zh-CN')}
账号状态: ${user.ban_status}${bannedInfo}${mutedInfo}

【订单统计】
总订单: ${orderStats.rows[0].total}
待审批: ${orderStats.rows[0].pending}
已通过: ${orderStats.rows[0].approved}
已拒绝: ${orderStats.rows[0].rejected}
累计消费: ${orderStats.rows[0].total_spent || 0} 贡献点

【任务统计】
总提交: ${taskStats.rows[0].total}
待审核: ${taskStats.rows[0].pending}
已通过: ${taskStats.rows[0].approved}
已拒绝: ${taskStats.rows[0].rejected}
累计获得: ${taskStats.rows[0].total_earned || 0} 贡献点
失败次数: ${failureCount}

【评论统计】
总评论: ${commentCount}
违规次数: ${violationCount}`,
    success: true
  };
}

/**
 * /broadcast 标题 内容
 */
export async function handleBroadcastCommand(db: any, parts: string[]) {
  if (parts.length < 3) {
    return { output: '用法: /broadcast 标题 内容', success: false };
  }

  const title = parts[1];
  const content = parts.slice(2).join(' ');

  const safeTitle = Validator.sqlString(title);
  const safeContent = Validator.sqlString(content);

  const result = await safeInsert(
    db,
    `INSERT INTO news (title, content, author_id, created_at) VALUES (${safeTitle}, ${safeContent}, 1, NOW())`
  );

  const newsId = result.rows[0].id;
  return { output: `✓ 全局公告已发布 (新闻ID: ${newsId})\n  标题: ${title}`, success: true };
}

/**
 * /list-tasks
 */
export async function handleListTasksCommand(db: any) {
  const result = await safeQuery(db, 'SELECT id, title, reward, description, created_at FROM tasks ORDER BY id DESC LIMIT 50');

  if (result.rows.length === 0) {
    return { output: '暂无任务', success: true };
  }

  let output = `=== 任务列表 (${result.rows.length} 个) ===\n`;
  for (const task of result.rows) {
    output += `ID: ${task.id} | ${task.title}\n`;
    output += `  奖励: ${task.reward} 贡献点\n`;
    output += `  创建时间: ${new Date(task.created_at).toLocaleString('zh-CN')}\n`;
    output += `  描述: ${task.description ? task.description.substring(0, 50) : ''}${task.description && task.description.length > 50 ? '...' : ''}\n\n`;
  }

  return { output: output.trim(), success: true };
}

/**
 * /list-products
 */
export async function handleListProductsCommand(db: any) {
  const result = await safeQuery(db, 'SELECT id, name, points, stock, created_at FROM products ORDER BY id DESC LIMIT 50');

  if (result.rows.length === 0) {
    return { output: '暂无商品', success: true };
  }

  let output = `=== 商品列表 (${result.rows.length} 个) ===\n`;
  for (const product of result.rows) {
    const stockStatus = product.stock === 0 ? '[已售罄]' : `[库存: ${product.stock}]`;
    output += `ID: ${product.id} | ${product.name} | ${product.points} 点 ${stockStatus}\n`;
    output += `  创建时间: ${new Date(product.created_at).toLocaleString('zh-CN')}\n\n`;
  }

  return { output: output.trim(), success: true };
}

/**
 * /set-points 用户ID 数量
 */
export async function handleSetPointsCommand(db: any, parts: string[]) {
  if (parts.length < 3) {
    return { output: '用法: /set-points 用户ID 数量', success: false };
  }

  const userId = parseInt(parts[1]);
  const points = parseInt(parts[2]);

  if (isNaN(userId) || isNaN(points) || userId <= 0 || points < 0) {
    return { output: '错误: 用户ID必须是正整数，数量必须是非负整数', success: false };
  }

  const userResult = await safeQuery(db, `SELECT id, email, contribution_points FROM users WHERE id = ${userId}`);
  if (userResult.rows.length === 0) {
    return { output: `错误: 用户 ${userId} 不存在`, success: false };
  }

  const user = userResult.rows[0];
  const oldPoints = user.contribution_points;

  await safeQuery(db, `UPDATE users SET contribution_points = ${points} WHERE id = ${userId}`);

  return {
    output: `✓ 用户 ${userId} (${user.email}) 贡献点已设置\n  原贡献点: ${oldPoints}\n  新贡献点: ${points}`,
    success: true
  };
}

/**
 * /export-users
 */
export async function handleExportUsersCommand(db: any) {
  const result = await safeQuery(db, 'SELECT id, email, contribution_points, ban_status, created_at FROM users ORDER BY id ASC');

  if (result.rows.length === 0) {
    return { output: '暂无用户数据', success: true };
  }

  let output = `=== 用户导出 (${result.rows.length} 条记录) ===\n`;
  output += `ID,邮箱,角色,贡献点,状态,注册时间\n`;

  for (const user of result.rows) {
    const role = ADMIN_EMAILS.includes(user.email) ? 'admin' : 'user';
    output += `${user.id},${user.email},${role},${user.contribution_points},${user.ban_status},${new Date(user.created_at).toLocaleString('zh-CN')}\n`;
  }

  return { output: output.trim(), success: true };
}

/**
 * /recent-orders [数量]
 */
export async function handleRecentOrdersCommand(db: any, parts: string[]) {
  const limit = Math.min(parseInt(parts[1]) || 20, 100);

  const result = await safeQuery(
    db,
    `SELECT 
      o.id, o.user_id, u.email, o.product_id, p.name as product_name,
      o.status, o.points_used, o.created_at
    FROM orders o
    LEFT JOIN users u ON o.user_id = u.id
    LEFT JOIN products p ON o.product_id = p.id
    ORDER BY o.id DESC
    LIMIT ${limit}`
  );

  if (result.rows.length === 0) {
    return { output: '暂无订单记录', success: true };
  }

  let output = `=== 最近订单 (${result.rows.length} 条) ===\n`;
  for (const order of result.rows) {
    const statusMap: Record<string, string> = {
      'pending': '待审批',
      'approved': '已通过',
      'rejected': '已拒绝'
    };
    output += `ID: ${order.id} | 用户: ${order.email || '未知'} | 商品: ${order.product_name || '未知'}\n`;
    output += `  状态: ${statusMap[order.status] || order.status} | 贡献点: ${order.points_used}\n`;
    output += `  时间: ${new Date(order.created_at).toLocaleString('zh-CN')}\n\n`;
  }

  return { output: output.trim(), success: true };
}

/**
 * /recent-submissions [数量]
 */
export async function handleRecentSubmissionsCommand(db: any, parts: string[]) {
  const limit = Math.min(parseInt(parts[1]) || 20, 100);

  const result = await safeQuery(
    db,
    `SELECT 
      s.id, s.user_id, u.email, s.task_id, t.title as task_title,
      s.status, t.reward, s.created_at, s.reviewed_at
    FROM task_submissions s
    LEFT JOIN users u ON s.user_id = u.id
    LEFT JOIN tasks t ON s.task_id = t.id
    ORDER BY s.id DESC
    LIMIT ${limit}`
  );

  if (result.rows.length === 0) {
    return { output: '暂无任务提交记录', success: true };
  }

  let output = `=== 最近任务提交 (${result.rows.length} 条) ===\n`;
  for (const submission of result.rows) {
    const statusMap: Record<string, string> = {
      'pending': '待审核',
      'approved': '已通过',
      'rejected': '已拒绝'
    };
    const reviewTime = submission.reviewed_at
      ? new Date(submission.reviewed_at).toLocaleString('zh-CN')
      : '未审核';

    output += `ID: ${submission.id} | 用户: ${submission.email || '未知'} | 任务: ${submission.task_title || '未知'}\n`;
    output += `  状态: ${statusMap[submission.status] || submission.status} | 奖励: ${submission.reward} 贡献点\n`;
    output += `  提交时间: ${new Date(submission.created_at).toLocaleString('zh-CN')} | 审核时间: ${reviewTime}\n\n`;
  }

  return { output: output.trim(), success: true };
}

/**
 * /stats
 */
export async function handleStatsCommand(db: any) {
  const [
    userStats,
    orderStats,
    taskStats,
    productStats
  ] = await Promise.all([
    safeQuery(db, 'SELECT COUNT(*) as count FROM users'),
    safeQuery(db, "SELECT COUNT(*) as count FROM orders WHERE status = 'approved'"),
    safeQuery(db, "SELECT COUNT(*) as count FROM task_submissions WHERE status = 'approved'"),
    safeQuery(db, 'SELECT COUNT(*) as count FROM products')
  ]);

  return {
    output: `=== 系统统计 ===

【用户】
总用户: ${userStats.rows[0].count}

【订单】
已完成订单: ${orderStats.rows[0].count}

【任务】
已完成任务: ${taskStats.rows[0].count}

【商品】
在售商品: ${productStats.rows[0].count}`,
    success: true
  };
}
