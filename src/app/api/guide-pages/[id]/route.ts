export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';
import { Validator } from '@/lib/security';

// GET /api/guide-pages/[id] - 公开查看引导页（免登录）
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureAllTables();
    const { id } = await params;

    // 支持通过 ID 或 slug 查询
    const db = await getDb();
    let result;

    if (/^\d+$/.test(id)) {
      const pageId = parseInt(id);
      if (!Validator.isPositiveInteger(pageId)) {
        return NextResponse.json({ error: '无效的页面ID' }, { status: 400 });
      }
      result = await db.execute(`
        SELECT gp.id, gp.title, gp.slug, gp.content, gp.summary, gp.cover_image,
               gp.category, gp.tags, gp.views, gp.allow_forum_refs,
               gp.created_at, gp.published_at,
               u.username as author_name
        FROM guide_pages gp
        LEFT JOIN users u ON gp.author_id = u.id
        WHERE gp.id = ${pageId} AND gp.status = 1
      `);
    } else {
      const safeSlug = id.replace(/'/g, "''");
      result = await db.execute(`
        SELECT gp.id, gp.title, gp.slug, gp.content, gp.summary, gp.cover_image,
               gp.category, gp.tags, gp.views, gp.allow_forum_refs,
               gp.created_at, gp.published_at,
               u.username as author_name
        FROM guide_pages gp
        LEFT JOIN users u ON gp.author_id = u.id
        WHERE gp.slug = '${safeSlug}' AND gp.status = 1
      `);
    }

    if (!result || result.rows.length === 0) {
      return NextResponse.json({ error: '页面不存在或未发布' }, { status: 404 });
    }

    const page = result.rows[0];

    // 增加浏览量
    await db.execute(`UPDATE guide_pages SET views = views + 1 WHERE id = ${page.id}`);

    return NextResponse.json({ success: true, page });
  } catch (error) {
    console.error('获取引导页失败:', error);
    return NextResponse.json({ error: '获取引导页失败' }, { status: 500 });
  }
}
