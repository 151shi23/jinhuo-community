import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';

export const dynamic = 'force-dynamic';

// GET /api/announcements - 公告列表
export async function GET(request: Request) {
  try {
    await ensureAllTables();
    const db = await getDb();
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '10');
    const category = searchParams.get('category');
    const offset = (page - 1) * limit;

    let whereClause = "WHERE status = 1";
    if (category && category !== 'all') {
      const safeCategory = category.replace(/'/g, "''");
      whereClause += ` AND category = '${safeCategory}'`;
    }

    const result = await db.execute(`
      SELECT id, title, slug, category, summary, cover_image, pinned, status, views, created_at, published_at
      FROM site_notices
      ${whereClause}
      ORDER BY pinned DESC, published_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `);

    const allResult = await db.execute(`SELECT id FROM site_notices ${whereClause}`);
    const total = allResult.rows?.length || 0;

    return NextResponse.json({
      success: true,
      announcements: result.rows,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
    });
  } catch (error: any) {
    console.error('获取公告列表失败:', JSON.stringify(error));
    return NextResponse.json({ error: '获取公告列表失败', detail: error?.message || String(error) }, { status: 500 });
  }
}
