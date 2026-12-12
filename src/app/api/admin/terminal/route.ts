import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureAllTables } from '../../lib/ensure-tables';
import { SUPER_ADMIN_EMAIL, ADMIN_EMAILS } from '@/app/config/admin-emails';
import { JWT, Validator } from '@/lib/security';
import * as cmd1 from './commands';
import * as cmd2 from './commands-part2';

/**
 * 管理员终端命令处理
 * POST /api/admin/terminal
 * Body: { command: string }
 * 
 * 已修复的安全问题：
 * 1. 使用 JWT 认证替代简单 header 验证
 * 2. 所有 SQL 查询使用验证后的输入
 * 3. 输入验证和清理
 */
export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();

    // 使用 JWT 认证
    const authHeader = request.headers.get('authorization');
    const token = JWT.extractFromHeader(authHeader);
    
    if (!token) {
      return NextResponse.json({ error: '未授权访问 - 缺少认证令牌' }, { status: 401 });
    }

    // 验证 JWT
    const payload = await JWT.verify(token);
    if (!payload) {
      return NextResponse.json({ error: '未授权访问 - 无效或过期的令牌' }, { status: 401 });
    }

    const userId = payload.userId;
    if (!userId) {
      return NextResponse.json({ error: '未授权访问 - 令牌格式错误' }, { status: 401 });
    }

    // 验证并清理 userId
    if (!Validator.isPositiveInteger(userId)) {
      return NextResponse.json({ error: '无效的用户ID' }, { status: 400 });
    }
    const safeUserId = Validator.parsePositiveInt(userId);

    const db = await getDb();

    // 验证用户是否存在且是超级管理员
    const userResult = await db.execute(
      `SELECT id, email, role FROM users WHERE id = ${safeUserId}`
    );
    
    if (!userResult || userResult.rows.length === 0) {
      return NextResponse.json({ error: '用户不存在' }, { status: 404 });
    }

    const user = userResult.rows[0] as any;
    
    // 检查是否是超级管理员
    if (user.email !== SUPER_ADMIN_EMAIL) {
      return NextResponse.json({ error: '权限不足，仅超级管理员可访问终端' }, { status: 403 });
    }

    const { command } = await request.json();

    // 验证命令格式
    if (!command || !command.startsWith('/')) {
      return NextResponse.json({ error: '无效命令，命令必须以 / 开头' }, { status: 400 });
    }

    // 命令长度限制（防止恶意输入）
    if (command.length > 1000) {
      return NextResponse.json({ error: '命令过长' }, { status: 400 });
    }

    const result = await executeCommand(db, command.trim());
    return NextResponse.json(result, { status: 200 });

  } catch (error) {
    console.error('执行终端命令失败:', error);
    return NextResponse.json(
      { error: '执行命令失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

/**
 * 执行终端命令 - 使用安全的命令处理器
 */
async function executeCommand(db: any, command: string): Promise<{ output: string; success: boolean; showCaptcha?: boolean }> {
  const parts = command.split(' ').filter(p => p);
  const cmd = parts[0].toLowerCase();

  try {
    switch (cmd) {
      // 第一组命令
      case '/jy':
        return await cmd1.handleJyCommand(db, parts);
      case '/k':
        return await cmd1.handleKCommand(db, parts);
      case '/ai':
        return await cmd1.handleAiCommand(db, parts);
      case '/j':
        return await cmd1.handleJCommand(db, parts);
      case '/reset-failures':
        return await cmd1.handleResetFailuresCommand(db, parts);
      case '/points':
        return await cmd1.handlePointsCommand(db, parts);
      case '/ban':
        return await cmd1.handleBanCommand(db, parts);
      case '/unban':
        return await cmd1.handleUnbanCommand(db, parts);
      case '/mute':
        return await cmd1.handleMuteCommand(db, parts);
      case '/unmute':
        return await cmd1.handleUnmuteCommand(db, parts);
      case '/user':
        return await cmd1.handleUserCommand(db, parts);

      // 第二组命令
      case '/search-email':
        return await cmd2.handleSearchEmailCommand(db, parts);
      case '/restore-stock':
        return await cmd2.handleRestoreStockCommand(db, parts);
      case '/add-task':
        return await cmd2.handleAddTaskCommand(db, parts);
      case '/delete-task':
        return await cmd2.handleDeleteTaskCommand(db, parts);
      case '/user-details':
        return await cmd2.handleUserDetailsCommand(db, parts);
      case '/broadcast':
        return await cmd2.handleBroadcastCommand(db, parts);
      case '/list-tasks':
        return await cmd2.handleListTasksCommand(db);
      case '/list-products':
        return await cmd2.handleListProductsCommand(db);
      case '/set-points':
        return await cmd2.handleSetPointsCommand(db, parts);
      case '/export-users':
        return await cmd2.handleExportUsersCommand(db);
      case '/recent-orders':
        return await cmd2.handleRecentOrdersCommand(db, parts);
      case '/recent-submissions':
        return await cmd2.handleRecentSubmissionsCommand(db, parts);
      case '/stats':
        return await cmd2.handleStatsCommand(db);

      // 帮助命令
      case '/help':
      case '/?':
        return {
          output: `=== 可用命令 ===

【用户管理】
/user 用户ID - 查看用户信息
/user-details 用户ID - 查看用户详细信息
/ban 用户ID 原因 - 封禁用户
/unban 用户ID - 解封用户
/jy 用户ID y/n 禁言时长 - 禁言/解除禁言
/mute 用户ID 时长 - 禁言用户
/unmute 用户ID - 解除禁言
/k 用户ID [y] - 封禁/解封用户
/search-email 邮箱 - 搜索用户

【贡献点管理】
/points 用户ID - 查看贡献点
/j 用户ID y/n 数量 - 增加/扣除贡献点
/set-points 用户ID 数量 - 设置贡献点

【订单与任务】
/recent-orders [数量] - 最近订单
/recent-submissions [数量] - 最近任务提交
/list-tasks - 任务列表
/add-task 标题 奖励 描述 - 添加任务
/delete-task 任务ID - 删除任务
/reset-failures 用户ID - 重置失败次数

【商品管理】
/list-products - 商品列表
/restore-stock 商品ID 数量 - 恢复库存

【其他】
/broadcast 标题 内容 - 发布公告
/stats - 系统统计
/export-users - 导出用户`,
          success: true
        };

      default:
        return { output: `未知命令: ${cmd}\n输入 /help 查看可用命令`, success: false };
    }
  } catch (error) {
    console.error('命令执行错误:', error);
    return {
      output: `执行命令时出错: ${error instanceof Error ? error.message : 'Unknown error'}`,
      success: false
    };
  }
}
