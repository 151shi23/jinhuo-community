import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';

export const dynamic = 'force-dynamic';

// GET /api/announcements/[id] - 公告详情
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureAllTables();
    const { id } = await params;
    const db = await getDb();

    const result = await db.execute(`
      SELECT site_notices.*, u.email as author_email
      FROM site_notices
      LEFT JOIN users u ON author_id = u.id
      WHERE site_notices.id = ${parseInt(id)}
    `);

    if (result.rows.length === 0) {
      return NextResponse.json({ error: '公告不存在' }, { status: 404 });
    }

    // 增加浏览量
    await db.execute(`UPDATE site_notices SET views = views + 1 WHERE id = ${parseInt(id)}`);

    const announcement = result.rows[0];

    // 获取已读数
    const readResult = await db.execute(
      `SELECT COUNT(*) as read_count FROM site_notice_reads WHERE notice_id = ${parseInt(id)}`
    );
    announcement.read_count = parseInt(String(readResult.rows[0]?.read_count || '0'));

    return NextResponse.json({ success: true, announcement });
  } catch (error) {
    console.error('获取公告详情失败:', error);
    return NextResponse.json({ error: '获取公告详情失败' }, { status: 500 });
  }
}
