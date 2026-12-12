export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureNovelTables } from '@/lib/db-novel';

/**
 * GET /api/novels/manage/mine
 * 获取我的小说列表
 */
export async function GET(request: NextRequest) {
  try {
    await ensureNovelTables();
    const db = await getDb();

    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json({ success: false, error: '缺少用户ID' }, { status: 400 });
    }

    const result = await db.execute(`
      SELECT 
        n.*,
        c.name as category_name, 
        c.icon as category_icon,
        COUNT(ch.id) as chapter_count,
        COALESCE(SUM(ch.word_count), 0) as total_words
      FROM novels n
      LEFT JOIN novel_categories c ON n.category_id = c.id
      LEFT JOIN novel_chapters ch ON n.id = ch.novel_id
      WHERE n.author_id = ${parseInt(userId)}
      GROUP BY n.id, c.name, c.icon
      ORDER BY n.created_at DESC
    `);

    return NextResponse.json({
      success: true,
      novels: result.rows
    });
  } catch (error) {
    console.error('获取我的小说列表失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
