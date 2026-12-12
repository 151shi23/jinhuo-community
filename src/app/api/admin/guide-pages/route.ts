export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';
import { requireAdmin } from '@/lib/security';
import { Validator } from '@/lib/security';

// 确保引导页表存在
async function ensureGuidePagesTable(db: any) {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS guide_pages (
      id SERIAL PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      slug VARCHAR(255) UNIQUE,
      content TEXT NOT NULL DEFAULT '',
      summary TEXT DEFAULT '',
      cover_image TEXT DEFAULT '',
      category VARCHAR(50) DEFAULT 'guide',
      tags TEXT DEFAULT '',
      status INTEGER DEFAULT 0,
      views INTEGER DEFAULT 0,
      author_id INTEGER NOT NULL,
      allow_forum_refs BOOLEAN DEFAULT true,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
      published_at TIMESTAMP
    )
  `);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_guide_pages_slug ON guide_pages(slug)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_guide_pages_status ON guide_pages(status)`);
}

let tableInitialized = false;

// GET /api/admin/guide-pages - 管理端引导页列表
export async function GET(request: NextRequest) {
  try {
    await ensureAllTables();
    const db = await getDb();
    const adminCheck = await requireAdmin(db, request.headers.get('authorization'));
    if (adminCheck.error || !adminCheck.user) {
      return NextResponse.json({ error: adminCheck.error || '未授权' }, { status: 403 });
    }

    if (!tableInitialized) {
      await ensureGuidePagesTable(db);
      tableInitialized = true;
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const offset = (page - 1) * limit;

    const result = await db.execute(`
      SELECT gp.*, u.email as author_email
      FROM guide_pages gp
      LEFT JOIN users u ON gp.author_id = u.id
      ORDER BY gp.created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `);

    const countResult = await db.execute(`SELECT COUNT(*) as total FROM guide_pages`);
    const total = parseInt(String(countResult.rows[0]?.total ?? 0));

    return NextResponse.json({
      success: true,
      pages: result.rows,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  } catch (error) {
    console.error('获取引导页列表失败:', error);
    return NextResponse.json({ error: '获取引导页列表失败' }, { status: 500 });
  }
}

// POST /api/admin/guide-pages - 创建引导页
export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();
    const db = await getDb();
    const adminCheck = await requireAdmin(db, request.headers.get('authorization'));
    if (adminCheck.error || !adminCheck.user) {
      return NextResponse.json({ error: adminCheck.error || '未授权' }, { status: 403 });
    }

    if (!tableInitialized) {
      await ensureGuidePagesTable(db);
      tableInitialized = true;
    }

    const body = await request.json();
    const { title, content, summary, cover_image, category, tags, status, allow_forum_refs } = body;

    if (!title || !content) {
      return NextResponse.json({ error: '标题和内容不能为空' }, { status: 400 });
    }

    const safeTitle = Validator.sanitizeString(title).substring(0, 255);
    const safeContent = content.replace(/'/g, "''");
    const safeSummary = Validator.sanitizeString(summary || '');
    const safeCoverImage = Validator.sanitizeString(cover_image || '');
    const safeCategory = ['guide', 'tutorial', 'faq', 'rules', 'welcome'].includes(category) ? category : 'guide';
    const safeTags = Validator.sanitizeString(tags || '');

    // 生成 slug
    const slug = `guide-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;

    const authorId = adminCheck.user.id;
    const isPublished = status === 1 || status === true;

    const result = await db.execute(`
      INSERT INTO guide_pages (title, slug, content, summary, cover_image, category, tags, status, author_id, allow_forum_refs, published_at)
      VALUES ('${safeTitle}', '${slug}', '${safeContent}', '${safeSummary}', '${safeCoverImage}', '${safeCategory}', '${safeTags}', ${isPublished ? 1 : 0}, ${authorId}, ${allow_forum_refs !== false}, ${isPublished ? 'NOW()' : 'NULL'})
      RETURNING id, slug
    `);

    return NextResponse.json({ success: true, id: result.rows[0]?.id, slug: result.rows[0]?.slug });
  } catch (error) {
    console.error('创建引导页失败:', error);
    return NextResponse.json({ error: '创建引导页失败' }, { status: 500 });
  }
}
