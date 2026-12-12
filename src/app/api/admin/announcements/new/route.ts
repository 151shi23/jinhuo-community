export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';
import { requireAdmin } from '@/lib/security';

// GET /api/admin/announcements - 管理端公告列表（含草稿）
export async function GET(request: Request) {
  try {
    await ensureAllTables();
    const db = await getDb();
    const adminCheck = await requireAdmin(db, request.headers.get('authorization'));
    if (adminCheck.error || !adminCheck.user) return NextResponse.json({ error: adminCheck.error }, { status: 403 });

    const result = await db.execute(`
      SELECT site_notices.*, u.email as author_email
      FROM site_notices
      LEFT JOIN users u ON author_id = u.id
      ORDER BY created_at DESC
    `);

    return NextResponse.json({ success: true, announcements: result.rows });
  } catch (error) {
    console.error('获取管理端公告列表失败:', error);
    return NextResponse.json({ error: '获取公告列表失败' }, { status: 500 });
  }
}

// POST /api/admin/announcements/new - 创建公告
export async function POST(request: Request) {
  try {
    await ensureAllTables();
    const db = await getDb();
    const adminCheck = await requireAdmin(db, request.headers.get('authorization'));
    if (adminCheck.error || !adminCheck.user) return NextResponse.json({ error: adminCheck.error || '未授权' }, { status: 403 });

    const body = await request.json();
    const { title, category, summary, content, cover_image, attachments, pinned, status } = body;

    if (!title || !content) {
      return NextResponse.json({ error: '标题和内容不能为空' }, { status: 400 });
    }

    const validCategories = ['system', 'event', 'rule', 'urgent', 'other'];
    const safeCategory = validCategories.includes(category) ? category : 'other';
    const safeTitle = title.replace(/'/g, "''").substring(0, 255);
    const safeSummary = (summary || '').replace(/'/g, "''");
    const safeContent = content.replace(/'/g, "''");
    const safeCoverImage = (cover_image || '').replace(/'/g, "''");
    const safeAttachments = JSON.stringify(attachments || []).replace(/'/g, "''");

    const authorId = adminCheck.user.id;

    const result = await db.execute(`
      INSERT INTO site_notices (title, category, summary, content, cover_image, attachments, pinned, status, author_id, published_at)
      VALUES ('${safeTitle}', '${safeCategory}', '${safeSummary}', '${safeContent}', '${safeCoverImage}', '${safeAttachments}', ${pinned ? 1 : 0}, ${status ? 1 : 0}, ${authorId}, ${status ? 'NOW()' : 'NULL'})
      RETURNING id
    `);

    return NextResponse.json({ success: true, id: result.rows[0]?.id });
  } catch (error) {
    console.error('创建公告失败:', error);
    return NextResponse.json({ error: '创建公告失败' }, { status: 500 });
  }
}
