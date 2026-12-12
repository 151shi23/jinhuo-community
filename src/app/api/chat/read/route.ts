export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';

/**
 * 标记消息已读
 */
export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();
    const db = await getDb();

    const body = await request.json();
    const { userId, messageIds } = body;

    if (!userId || !messageIds || !Array.isArray(messageIds)) {
      return NextResponse.json(
        { error: '缺少必要参数' },
        { status: 400 }
      );
    }

    if (messageIds.length === 0) {
      return NextResponse.json({ success: true });
    }

    // 批量插入已读记录
    const values = messageIds.map(id => `(${id}, ${userId})`).join(',');
    
    await db.execute(`
      INSERT INTO chat_reads (message_id, user_id)
      VALUES ${values}
      ON CONFLICT (message_id, user_id) DO NOTHING
    `);

    return NextResponse.json({
      success: true,
      readCount: messageIds.length,
    });
  } catch (error) {
    console.error('标记已读失败:', error);
    return NextResponse.json(
      { error: '标记已读失败' },
      { status: 500 }
    );
  }
}

/**
 * 获取未读消息数量
 */
export async function GET(request: NextRequest) {
  try {
    await ensureAllTables();
    const db = await getDb();

    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json(
        { error: '缺少用户ID' },
        { status: 400 }
      );
    }

    // 获取总消息数和已读数
    const totalResult = await db.execute(`
      SELECT COUNT(*) as total FROM chat_messages WHERE user_id != ${parseInt(userId)}
    `);
    
    const readResult = await db.execute(`
      SELECT COUNT(*) as read_count FROM chat_reads WHERE user_id = ${parseInt(userId)}
    `);

    const totalRow = totalResult?.rows?.[0] as any;
    const readRow = readResult?.rows?.[0] as any;
    const total = parseInt(String(totalRow?.total || '0'));
    const read = parseInt(String(readRow?.read_count || '0'));
    const unread = Math.max(0, total - read);

    return NextResponse.json({
      success: true,
      unreadCount: unread,
      totalCount: total,
      readCount: read,
    });
  } catch (error) {
    console.error('获取未读数量失败:', error);
    return NextResponse.json(
      { error: '获取未读数量失败' },
      { status: 500 }
    );
  }
}
