export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';
import { requireAdmin } from '@/lib/security';
import { Validator } from '@/lib/security';

// GET /api/admin/guide-pages/[id] - 获取引导页详情（管理端）
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureAllTables();
    const { id } = await params;
    const db = await getDb();
    const adminCheck = await requireAdmin(db, request.headers.get('authorization'));
    if (adminCheck.error || !adminCheck.user) {
      return NextResponse.json({ error: adminCheck.error || '未授权' }, { status: 403 });
    }

    const pageId = parseInt(id);
    if (!Validator.isPositiveInteger(pageId)) {
      return NextResponse.json({ error: '无效的页面ID' }, { status: 400 });
    }

    const result = await db.execute(`
      SELECT gp.*, u.email as author_email
      FROM guide_pages gp
      LEFT JOIN users u ON gp.author_id = u.id
      WHERE gp.id = ${pageId}
    `);

    if (result.rows.length === 0) {
      return NextResponse.json({ error: '引导页不存在' }, { status: 404 });
    }

    return NextResponse.json({ success: true, page: result.rows[0] });
  } catch (error) {
    console.error('获取引导页详情失败:', error);
    return NextResponse.json({ error: '获取引导页详情失败' }, { status: 500 });
  }
}

// PUT /api/admin/guide-pages/[id] - 更新引导页
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureAllTables();
    const { id } = await params;
    const db = await getDb();
    const adminCheck = await requireAdmin(db, request.headers.get('authorization'));
    if (adminCheck.error || !adminCheck.user) {
      return NextResponse.json({ error: adminCheck.error || '未授权' }, { status: 403 });
    }

    const pageId = parseInt(id);
    if (!Validator.isPositiveInteger(pageId)) {
      return NextResponse.json({ error: '无效的页面ID' }, { status: 400 });
    }

    const body = await request.json();
    const { title, content, summary, cover_image, category, tags, status, allow_forum_refs } = body;

    // 检查页面是否存在
    const check = await db.execute(`SELECT id, status FROM guide_pages WHERE id = ${pageId}`);
    if (check.rows.length === 0) {
      return NextResponse.json({ error: '引导页不存在' }, { status: 404 });
    }

    const safeTitle = Validator.sanitizeString(title || '').substring(0, 255);
    const safeContent = (content || '').replace(/'/g, "''");
    const safeSummary = Validator.sanitizeString(summary || '');
    const safeCoverImage = Validator.sanitizeString(cover_image || '');
    const safeCategory = ['guide', 'tutorial', 'faq', 'rules', 'welcome'].includes(category) ? category : 'guide';
    const safeTags = Validator.sanitizeString(tags || '');

    const isPublished = status === 1 || status === true;
    const wasPublished = check.rows[0].status === 1;

    await db.execute(`
      UPDATE guide_pages SET
        title = '${safeTitle}',
        content = '${safeContent}',
        summary = '${safeSummary}',
        cover_image = '${safeCoverImage}',
        category = '${safeCategory}',
        tags = '${safeTags}',
        status = ${isPublished ? 1 : 0},
        allow_forum_refs = ${allow_forum_refs !== false},
        published_at = ${isPublished && !wasPublished ? 'COALESCE(published_at, NOW())' : 'published_at'},
        updated_at = NOW()
      WHERE id = ${pageId}
    `);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('更新引导页失败:', error);
    return NextResponse.json({ error: '更新引导页失败' }, { status: 500 });
  }
}

// DELETE /api/admin/guide-pages/[id] - 删除引导页
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureAllTables();
    const { id } = await params;
    const db = await getDb();
    const adminCheck = await requireAdmin(db, request.headers.get('authorization'));
    if (adminCheck.error || !adminCheck.user) {
      return NextResponse.json({ error: adminCheck.error || '未授权' }, { status: 403 });
    }

    const pageId = parseInt(id);
    if (!Validator.isPositiveInteger(pageId)) {
      return NextResponse.json({ error: '无效的页面ID' }, { status: 400 });
    }

    await db.execute(`DELETE FROM guide_pages WHERE id = ${pageId}`);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('删除引导页失败:', error);
    return NextResponse.json({ error: '删除引导页失败' }, { status: 500 });
  }
}
