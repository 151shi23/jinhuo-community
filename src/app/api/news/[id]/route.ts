export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../lib/ensure-tables';

// 获取新闻详情（包括评论和违规记录）
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureAllTables();

    const { id: idParam } = await params;
    const newsId = parseInt(idParam);
    if (isNaN(newsId)) {
      return NextResponse.json({ error: '无效的新闻ID' }, { status: 400 });
    }

    const db = await getDb();

    // 获取新闻详情
    const newsResult = await db.execute(`
      SELECT * FROM news WHERE id = ${newsId}
    `);

    if (newsResult.rows.length === 0) {
      return NextResponse.json({ error: '新闻不存在' }, { status: 404 });
    }

    // 获取已审核通过的评论
    const commentsResult = await db.execute(`
      SELECT c.*, u.email
      FROM comments c
      JOIN users u ON c.user_id = u.id
      WHERE c.news_id = ${newsId} AND c.status = 'approved'
      ORDER BY c.created_at ASC
    `);

    // 获取违规记录（仅显示用户邮箱）
    const violationsResult = await db.execute(`
      SELECT cv.*, u.email
      FROM comment_violations cv
      JOIN users u ON cv.user_id = u.id
      WHERE cv.news_id = ${newsId}
      ORDER BY cv.created_at DESC
    `);

    return NextResponse.json({
      news: newsResult.rows[0],
      comments: commentsResult.rows,
      violations: violationsResult.rows,
    }, { status: 200 });
  } catch (error) {
    console.error('获取新闻详情失败:', error);
    return NextResponse.json(
      { error: '获取新闻详情失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
