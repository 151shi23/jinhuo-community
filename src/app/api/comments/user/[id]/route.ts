export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureAllTables();

    const { id: userId } = await params;
    const db = await getDb();

    // 检查评论表是否存在
    const checkCommentsTable = await db.execute(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_name = 'post_comments'
      );
    `);

    const commentsTableExists = checkCommentsTable?.rows?.[0]?.exists;

    if (!commentsTableExists) {
      return NextResponse.json({
        success: true,
        comments: [],
      });
    }

    // 获取用户的评论
    const commentsResult = await db.execute(
      `SELECT pc.*, p.title as post_title
       FROM post_comments pc
       LEFT JOIN posts p ON pc.post_id = p.id
       WHERE pc.user_id = ${parseInt(userId)}
       ORDER BY pc.created_at DESC`
    );

    const comments = (commentsResult?.rows || []).map((comment: any) => ({
      id: comment.id,
      post_id: comment.post_id,
      post_title: comment.post_title || '未知帖子',
      content: comment.content,
      createdAt: new Date(comment.created_at).toLocaleString('zh-CN'),
    }));

    return NextResponse.json({
      success: true,
      comments,
    });
  } catch (error) {
    console.error('获取用户评论失败:', error);
    return NextResponse.json(
      { error: '获取用户评论失败' },
      { status: 500 }
    );
  }
}
