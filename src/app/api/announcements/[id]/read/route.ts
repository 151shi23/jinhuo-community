import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';

// POST /api/announcements/[id]/read - 标记公告已读
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureAllTables();
    const { id } = await params;
    const authHeader = request.headers.get('authorization');
    if (!authHeader) {
      return NextResponse.json({ error: '请先登录' }, { status: 401 });
    }

    const userId = parseInt(authHeader.replace('Bearer ', ''));
    if (!userId || isNaN(userId)) {
      return NextResponse.json({ error: '无效用户ID' }, { status: 400 });
    }

    const announcementId = parseInt(id);
    const db = await getDb();

    // 检查公告是否存在
    const checkAnnouncement = await db.execute(
      `SELECT id FROM site_notices WHERE id = ${announcementId}`
    );
    if (checkAnnouncement.rows.length === 0) {
      return NextResponse.json({ error: '公告不存在' }, { status: 404 });
    }

    // 插入已读记录（如果已存在则忽略）
    await db.execute(`
      INSERT INTO site_notice_reads (user_id, notice_id)
      VALUES (${userId}, ${announcementId})
      ON CONFLICT (user_id, notice_id) DO NOTHING
    `);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('标记已读失败:', error);
    return NextResponse.json({ error: '标记已读失败' }, { status: 500 });
  }
}
