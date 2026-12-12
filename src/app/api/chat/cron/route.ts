export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';

/**
 * 定时清除聊天记录 API
 * 
 * 使用方法：
 * 1. 设置环境变量 CHAT_CLEAR_SECRET 作为认证密钥
 * 2. 配置外部 cron 服务（如 cron-job.org）在每天早上8点调用此接口
 * 3. 调用时带上 header: x-clear-auth: <CHAT_CLEAR_SECRET>
 * 
 * 示例 cron URL:
 * https://your-domain.com/api/chat/cron?secret=your-secret-key
 */
export async function GET(request: NextRequest) {
  try {
    // 验证认证密钥
    const { searchParams } = new URL(request.url);
    const secret = searchParams.get('secret');
    const authHeader = request.headers.get('x-clear-auth');
    const expectedSecret = process.env.CHAT_CLEAR_SECRET || 'daily-clear-2024';

    // 支持两种认证方式：URL参数或Header
    if (secret !== expectedSecret && authHeader !== expectedSecret) {
      return NextResponse.json(
        { error: '认证失败', time: new Date().toISOString() },
        { status: 403 }
      );
    }

    await ensureAllTables();
    const db = await getDb();

    // 获取清除前的消息数量
    const countResult = await db.execute(`SELECT COUNT(*) as count FROM chat_messages`);
    const countRow = countResult?.rows?.[0] as any;
    const messageCount = parseInt(String(countRow?.count || '0'));

    // 清除所有消息和已读记录
    await db.execute(`DELETE FROM chat_reads`);
    await db.execute(`DELETE FROM chat_messages`);

    console.log(`[Chat Cron] 已清除 ${messageCount} 条聊天消息 - ${new Date().toISOString()}`);

    return NextResponse.json({
      success: true,
      message: '聊天记录已清除',
      clearedCount: messageCount,
      time: new Date().toISOString(),
    });
  } catch (error) {
    console.error('清除聊天消息失败:', error);
    return NextResponse.json(
      { error: '清除聊天消息失败', time: new Date().toISOString() },
      { status: 500 }
    );
  }
}

// 也支持 POST 请求
export async function POST(request: NextRequest) {
  return GET(request);
}
