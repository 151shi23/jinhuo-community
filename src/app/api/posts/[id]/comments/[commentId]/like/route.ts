import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../../../../lib/ensure-tables';
import { guardFeature } from '@/lib/aegis/punish';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; commentId: string }> }
) {
  try {
    await ensureAllTables();

    const { id: postId, commentId } = await params;
    const body = await request.json();
    const { userId } = body;

    if (!userId) {
      return NextResponse.json({ error: '缺少用户ID' }, { status: 400 });
    }

    const db = await getDb();

    // AEGIS 处罚检查（点赞功能限制）
    const aegisDenied = await guardFeature(parseInt(userId), 'like');
    if (aegisDenied) return aegisDenied;

    // 确保 comment_likes 表存在
    await db.execute(`
      CREATE TABLE IF NOT EXISTS comment_likes (
        id SERIAL PRIMARY KEY,
        comment_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        created_at TIMESTAMP DEFAULT NOW(),
        UNIQUE(comment_id, user_id)
      )
    `);

    // 检查是否已点赞
    const existingLike = await db.execute(`
      SELECT id FROM comment_likes 
      WHERE comment_id = ${parseInt(commentId)} AND user_id = ${userId}
    `);

    let liked = false;

    if (existingLike?.rows?.length > 0) {
      // 取消点赞
      await db.execute(`
        DELETE FROM comment_likes 
        WHERE comment_id = ${parseInt(commentId)} AND user_id = ${userId}
      `);
      liked = false;
    } else {
      // 添加点赞
      await db.execute(`
        INSERT INTO comment_likes (comment_id, user_id, created_at)
        VALUES (${parseInt(commentId)}, ${userId}, NOW())
        ON CONFLICT DO NOTHING
      `);
      liked = true;
    }

    // 获取点赞数
    const countResult = await db.execute(`
      SELECT COUNT(*) as count FROM comment_likes WHERE comment_id = ${parseInt(commentId)}
    `);
    const likesCount = parseInt(String(countResult?.rows?.[0]?.count || '0'));

    return NextResponse.json({
      success: true,
      liked,
      likesCount,
    });
  } catch (error) {
    console.error('评论点赞失败:', error);
    return NextResponse.json({ error: '操作失败' }, { status: 500 });
  }
}
