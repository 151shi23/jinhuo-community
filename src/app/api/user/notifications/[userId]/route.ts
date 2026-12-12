export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';

/**
 * 获取用户的通知列表
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    await ensureAllTables();

    const { userId } = await params;
    const uid = parseInt(userId);

    if (isNaN(uid)) {
      return NextResponse.json({ success: false, error: '无效的用户ID' }, { status: 400 });
    }

    const db = await getDb();

    // 检查通知表是否存在
    const checkTable = await db.execute(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_name = 'notifications'
      );
    `);

    if (!checkTable?.rows?.[0]?.exists) {
      // 如果通知表不存在，创建它
      await db.execute(`
        CREATE TABLE IF NOT EXISTS notifications (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL,
          type VARCHAR(50) NOT NULL,
          content TEXT NOT NULL,
          post_id INTEGER,
          is_read BOOLEAN DEFAULT FALSE,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
      `);
      return NextResponse.json({ success: true, notifications: [] });
    }

    // 获取用户的通知
    const result = await db.execute(
      `SELECT * FROM notifications 
       WHERE user_id = ${uid}
       ORDER BY created_at DESC
       LIMIT 50`
    );

    const notifications = (result?.rows || []).map((n: any) => ({
      id: n.id,
      type: n.type,
      content: n.content,
      post_id: n.post_id,
      isRead: n.is_read,
      createdAt: formatTime(n.created_at),
    }));

    return NextResponse.json({
      success: true,
      notifications,
    });
  } catch (error) {
    console.error('获取用户通知失败:', error);
    return NextResponse.json(
      { success: false, error: '获取用户通知失败' },
      { status: 500 }
    );
  }
}

function formatTime(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) return '刚刚';
  if (minutes < 60) return `${minutes}分钟前`;
  if (hours < 24) return `${hours}小时前`;
  if (days < 7) return `${days}天前`;
  return date.toLocaleDateString('zh-CN');
}
