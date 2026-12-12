import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';
import { requireAdmin } from '@/lib/security';

// POST /api/admin/announcements/[id]/pin - 置顶/取消置顶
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

    // 切换置顶状态
    await db.execute(`
      UPDATE site_notices SET
        pinned = NOT pinned,
        updated_at = NOW()
      WHERE id = ${announcementId}
    `);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('切换置顶失败:', error);
    return NextResponse.json({ error: '操作失败' }, { status: 500 });
  }
}
