export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureNovelTables } from '@/lib/db-novel';

/**
 * GET /api/novels/audit/pending
 * 获取待审核的小说列表（仅管理员）
 */
export async function GET(request: NextRequest) {
  try {
    await ensureNovelTables();
    const db = await getDb();

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');

    const offset = (page - 1) * limit;

    const result = await db.execute(`
      SELECT
        n.*,
        u.username as author_name,
        u.email as author_email,
        u.experience as author_experience,
        u.fire_coins as author_fire_coins,
        u.created_at as author_created_at,
        c.name as category_name,
        c.icon as category_icon,
        (SELECT COUNT(*) FROM novel_chapters WHERE novel_id = n.id) as chapter_count,
        u.is_verified
      FROM novels n
      JOIN users u ON n.author_id = u.id
      LEFT JOIN novel_categories c ON n.category_id = c.id
      WHERE n.status = 'pending'
      ORDER BY n.created_at ASC
      LIMIT ${limit} OFFSET ${offset}
    `);

    // 获取总数
    const countResult = await db.execute(`
      SELECT COUNT(*) as count FROM novels WHERE status = 'pending'
    `);
    const total = (countResult.rows[0] as any)?.count || 0;

    return NextResponse.json({
      success: true,
      novels: result.rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('获取待审核列表失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
