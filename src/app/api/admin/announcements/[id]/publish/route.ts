import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';
import { requireAdmin } from '@/lib/security';

// POST /api/admin/announcements/[id]/publish - 发布/撤回
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureAllTables();
    const { id } = await params;
    const db = await getDb();
    const adminCheck = await requireAdmin(db, request.headers.get('authorization'));
    if (adminCheck.error || !adminCheck.user) return NextResponse.json({ error: adminCheck.error }, { status: 403 });

    const announcementId = parseInt(id);

    // 获取当前状态
    const current = await db.execute(
      `SELECT status FROM site_notices WHERE id = ${announcementId}`
    );
    if (current.rows.length === 0) {
      return NextResponse.json({ error: '公告不存在' }, { status: 404 });
    }

    const newStatus = !current.rows[0].status;

    await db.execute(`
      UPDATE site_notices SET
        status = ${newStatus ? 'true' : 'false'},
        published_at = ${newStatus ? 'COALESCE(published_at, NOW())' : 'NULL'},
        updated_at = NOW()
      WHERE id = ${announcementId}
    `);

    return NextResponse.json({ success: true, status: newStatus });
  } catch (error) {
    console.error('发布/撤回失败:', error);
    return NextResponse.json({ error: '操作失败' }, { status: 500 });
  }
}
