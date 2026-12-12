export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';
import { requireAdmin } from '@/lib/security';

// GET /api/admin/announcements/[id] - 获取公告详情（管理端）
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureAllTables();
    const { id } = await params;
    const db = await getDb();
    const adminCheck = await requireAdmin(db, request.headers.get('authorization'));
    if (adminCheck.error || !adminCheck.user) return NextResponse.json({ error: adminCheck.error }, { status: 403 });

    const result = await db.execute(`
      SELECT site_notices.*, u.email as author_email
      FROM site_notices
      LEFT JOIN users u ON author_id = u.id
      WHERE id = ${parseInt(id)}
    `);

    if (result.rows.length === 0) {
      return NextResponse.json({ error: '公告不存在' }, { status: 404 });
    }

    return NextResponse.json({ success: true, announcement: result.rows[0] });
  } catch (error) {
    console.error('获取公告详情失败:', error);
    return NextResponse.json({ error: '获取公告详情失败' }, { status: 500 });
  }
}

// PUT /api/admin/announcements/[id] - 更新公告
export async function PUT(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureAllTables();
    const { id } = await params;
    const db = await getDb();
    const adminCheck = await requireAdmin(db, request.headers.get('authorization'));
    if (adminCheck.error || !adminCheck.user) return NextResponse.json({ error: adminCheck.error }, { status: 403 });

    const body = await request.json();
    const { title, category, summary, content, cover_image, attachments, pinned, status } = body;

    const announcementId = parseInt(id);

    // 检查公告是否存在
    const check = await db.execute(`SELECT id FROM site_notices WHERE id = ${announcementId}`);
    if (check.rows.length === 0) {
      return NextResponse.json({ error: '公告不存在' }, { status: 404 });
    }

    const validCategories = ['system', 'event', 'rule', 'urgent', 'other'];
    const safeCategory = validCategories.includes(category) ? category : 'other';
    const safeTitle = (title || '').replace(/'/g, "''").substring(0, 255);
    const safeSummary = (summary || '').replace(/'/g, "''");
    const safeContent = (content || '').replace(/'/g, "''");
    const safeCoverImage = (cover_image || '').replace(/'/g, "''");
    const safeAttachments = JSON.stringify(attachments || []).replace(/'/g, "''");

    await db.execute(`
      UPDATE site_notices SET
        title = '${safeTitle}',
        category = '${safeCategory}',
        summary = '${safeSummary}',
        content = '${safeContent}',
        cover_image = '${safeCoverImage}',
        attachments = '${safeAttachments}',
        pinned = ${pinned ? 1 : 0},
        status = ${status ? 1 : 0},
        updated_at = NOW()
      WHERE id = ${announcementId}
    `);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('更新公告失败:', error);
    return NextResponse.json({ error: '更新公告失败' }, { status: 500 });
  }
}

// DELETE /api/admin/announcements/[id] - 删除公告
export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const db = await getDb();
    const adminCheck = await requireAdmin(db, request.headers.get('authorization'));
    if (adminCheck.error || !adminCheck.user) return NextResponse.json({ error: adminCheck.error }, { status: 403 });

    await db.execute(`DELETE FROM site_notices WHERE id = ${parseInt(id)}`);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('删除公告失败:', error);
    return NextResponse.json({ error: '删除公告失败' }, { status: 500 });
  }
}
