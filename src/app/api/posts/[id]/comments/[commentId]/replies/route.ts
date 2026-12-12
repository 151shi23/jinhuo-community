import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../../../../lib/ensure-tables';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; commentId: string }> }
) {
  try {
    await ensureAllTables();

    const { id: postId, commentId } = await params;
    const body = await request.json();
    const { userId, content } = body;

    if (!userId || !content || !content.trim()) {
      return NextResponse.json({ error: '缺少必填字段' }, { status: 400 });
    }

    const db = await getDb();

    // 获取回复者信息
    const userResult = await db.execute(
      `SELECT email, username FROM users WHERE id = ${userId}`
    );
    const user = userResult?.rows?.[0];

    // 获取被回复的评论信息
    const parentCommentResult = await db.execute(
      `SELECT user_id FROM comments WHERE id = ${parseInt(commentId)}`
    );

    if (!parentCommentResult || parentCommentResult.rows.length === 0) {
      return NextResponse.json({ error: '评论不存在' }, { status: 404 });
    }

    const parentUserId = parentCommentResult.rows[0].user_id;

    // 插入回复
    const insertResult = await db.execute(`
      INSERT INTO comments (post_id, user_id, parent_id, content, created_at, updated_at)
      VALUES (${parseInt(postId)}, ${userId}, ${parseInt(commentId)}, '${content.replace(/'/g, "''")}', NOW(), NOW())
      RETURNING id, post_id, user_id, parent_id, content, created_at
    `);

    const reply = insertResult?.rows?.[0];

    if (!reply) {
      return NextResponse.json({ error: '回复失败' }, { status: 500 });
    }

    // 获取回复者信息（用于返回）
    const replyUserResult = await db.execute(
      `SELECT id, username, email FROM users WHERE id = ${userId}`
    );
    const replyUser = replyUserResult?.rows?.[0];

    return NextResponse.json({
      success: true,
      reply: {
        ...reply,
        username: replyUser?.username || '匿名用户',
        email: replyUser?.email || '',
        replies_count: 0,
        likes_count: 0,
      },
    });
  } catch (error) {
    console.error('回复评论失败:', error);
    return NextResponse.json({ error: '回复失败' }, { status: 500 });
  }
}
