import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../../lib/ensure-tables';
import { createNotification } from '@/lib/notifications';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureAllTables();

    const { id: postId } = await params;
    const body = await request.json();
    const { userId, content } = body;

    if (!userId || !content || !content.trim()) {
      return NextResponse.json(
        { error: '缺少必填字段' },
        { status: 400 }
      );
    }

    const db = await getDb();

    // 获取帖子信息
    const postResult = await db.execute(
      `SELECT id, user_id, title FROM posts WHERE id = ${parseInt(postId)}`
    );

    if (!postResult || postResult.rows.length === 0) {
      return NextResponse.json(
        { error: '帖子不存在' },
        { status: 404 }
      );
    }

    const post = postResult.rows[0];

    // 获取评论者信息
    const commenterResult = await db.execute(
      `SELECT email FROM users WHERE id = ${userId}`
    );

    const commenterEmail = commenterResult?.rows?.[0]?.email || '匿名用户';

    const checkTableResult = await db.execute(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_name = 'post_comments'
      );
    `);

    const tableExists = checkTableResult?.rows?.[0]?.exists;

    if (!tableExists) {
      await db.execute(`
        CREATE TABLE IF NOT EXISTS post_comments (
          id SERIAL PRIMARY KEY,
          post_id INTEGER NOT NULL,
          user_id INTEGER NOT NULL,
          content TEXT NOT NULL,
          likes INTEGER DEFAULT 0,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );
      `);
    }

    const checkLikeTableResult = await db.execute(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_name = 'post_likes'
      );
    `);

    const likeTableExists = checkLikeTableResult?.rows?.[0]?.exists;

    if (!likeTableExists) {
      await db.execute(`
        CREATE TABLE IF NOT EXISTS post_likes (
          post_id INTEGER NOT NULL,
          user_id INTEGER NOT NULL,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (post_id, user_id),
          FOREIGN KEY (post_id) REFERENCES posts(id) ON DELETE CASCADE,
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        );
      `);
    }

    const result = await db.execute(
      `INSERT INTO post_comments (post_id, user_id, content, likes)
       VALUES (${parseInt(postId)}, ${userId}, '${content.trim().replace(/'/g, "''")}', 0)
       RETURNING *`
    );

    await db.execute(
      `UPDATE posts
       SET comments_count = comments_count + 1
       WHERE id = ${parseInt(postId)}`
    );

    const comment = result?.rows?.[0];

    if (!comment) {
      return NextResponse.json(
        { error: '发布评论失败' },
        { status: 500 }
      );
    }

    // 如果评论者和帖子作者不是同一个人，创建通知
    if (post.user_id !== userId) {
      await createNotification(
        post.user_id as number,
        'comment',
        `${commenterEmail} 评论了你的帖子 "${post.title}"`,
        parseInt(postId)
      );
    }

    return NextResponse.json({
      success: true,
      comment: {
        id: comment.id,
        author: commenterEmail,
        content: comment.content,
        createdAt: new Date(comment.created_at as any).toLocaleString('zh-CN'),
        likes: comment.likes,
      },
    });
  } catch (error) {
    console.error('发布评论失败:', error);
    return NextResponse.json(
      { error: '发布评论失败，请重试' },
      { status: 500 }
    );
  }
}
