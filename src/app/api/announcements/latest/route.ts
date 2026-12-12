import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';

export const dynamic = 'force-dynamic';

// GET /api/announcements/latest - 获取最新置顶公告
export async function GET() {
  try {
    await ensureAllTables();
    const db = await getDb();
    const result = await db.execute(`
      SELECT site_notices.*, u.email as author_email
      FROM site_notices
      LEFT JOIN users u ON author_id = u.id
      WHERE status = 1 AND pinned = 1
      ORDER BY published_at DESC
      LIMIT 1
    `);

    if (result.rows.length === 0) {
      return NextResponse.json({ success: true, announcement: null });
    }

    return NextResponse.json({
      success: true,
      announcement: result.rows[0]
    });
  } catch (error) {
    console.error('获取最新公告失败:', error);
    return NextResponse.json({ error: '获取最新公告失败' }, { status: 500 });
  }
}
