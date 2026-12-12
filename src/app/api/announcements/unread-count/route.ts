import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';

export const dynamic = 'force-dynamic';

// GET /api/announcements/unread-count - 获取未读公告数量
export async function GET(request: Request) {
  try {
    await ensureAllTables();
    const authHeader = request.headers.get('authorization');
    if (!authHeader) {
      return NextResponse.json({ success: true, unreadCount: 0 });
    }

    const userId = parseInt(authHeader.replace('Bearer ', ''));
    if (!userId || isNaN(userId)) {
      return NextResponse.json({ success: true, unreadCount: 0 });
    }

    const db = await getDb();

    // 获取已发布公告总数
    const totalResult = await db.execute(
      `SELECT COUNT(*) as total FROM site_notices WHERE status = 1`
    );
    const total = parseInt(String(totalResult.rows[0]?.total || '0'));

    // 获取已读数
    const readResult = await db.execute(
      `SELECT COUNT(*) as read_count FROM site_notice_reads WHERE user_id = ${userId}`
    );
    const readCount = parseInt(String(readResult.rows[0]?.read_count || '0'));

    const unreadCount = Math.max(0, total - readCount);

    return NextResponse.json({ success: true, unreadCount });
  } catch (error) {
    console.error('获取未读公告数失败:', error);
    return NextResponse.json({ success: true, unreadCount: 0 });
  }
}
