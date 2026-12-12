export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureAllTables();

    const { id: userId } = await params;
    const db = await getDb();

    // 检查通知表是否存在
    const checkNotificationsTable = await db.execute(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_name = 'notifications'
      );
    `);

    const notificationsTableExists = checkNotificationsTable?.rows?.[0]?.exists;

    if (!notificationsTableExists) {
      return NextResponse.json({
        success: true,
        notifications: [],
      });
    }

    // 获取用户的通知
    const notificationsResult = await db.execute(
      `SELECT * FROM notifications
       WHERE user_id = ${parseInt(userId)}
       ORDER BY created_at DESC
       LIMIT 50`
    );

    const notifications = (notificationsResult?.rows || []).map((notification: any) => ({
      id: notification.id,
      type: notification.type,
      content: notification.content,
      createdAt: new Date(notification.created_at).toLocaleString('zh-CN'),
      isRead: notification.is_read,
    }));

    return NextResponse.json({
      success: true,
      notifications,
    });
  } catch (error) {
    console.error('获取通知失败:', error);
    return NextResponse.json(
      { error: '获取通知失败' },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureAllTables();

    const { id: userId } = await params;
    const body = await request.json();
    const { action } = body;

    const db = await getDb();

    if (action === 'markAllAsRead') {
      // 标记所有通知为已读
      await db.execute(
        `UPDATE notifications
         SET is_read = true
         WHERE user_id = ${parseInt(userId)}`
      );

      return NextResponse.json({ success: true });
    }

    return NextResponse.json(
      { error: '无效的操作' },
      { status: 400 }
    );
  } catch (error) {
    console.error('更新通知失败:', error);
    return NextResponse.json(
      { error: '更新通知失败' },
      { status: 500 }
    );
  }
}
