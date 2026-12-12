import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';

// 确保表存在的辅助函数
async function ensureTables() {
  const db = await getDb();
  
  await db.execute(`
    CREATE TABLE IF NOT EXISTS channel_pro_board_posts (
      id SERIAL PRIMARY KEY,
      channel_id INTEGER NOT NULL,
      board_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      images TEXT,
      likes INTEGER DEFAULT 0,
      comments_count INTEGER DEFAULT 0,
      is_pinned BOOLEAN DEFAULT false,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS channel_pro_board_post_likes (
      id SERIAL PRIMARY KEY,
      post_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(post_id, user_id)
    )
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS channel_pro_board_post_comments (
      id SERIAL PRIMARY KEY,
      post_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      reply_to INTEGER,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

/**
 * POST /api/channel-pro/[id]/boards/[boardId]/posts/[postId]/like
 * 点赞/取消点赞
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; boardId: string; postId: string }> }
) {
  try {
    await ensureTables();
    
    const db = await getDb();
    const { postId } = await params;
    const postIdInt = parseInt(postId);
    
    const body = await request.json();
    const { userId, action } = body; // action: 'like' | 'unlike'

    if (!userId || !action) {
      return NextResponse.json({ success: false, error: '缺少参数' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);

    if (action === 'like') {
      // 检查是否已点赞
      const existingResult = await db.execute(`
        SELECT id FROM channel_pro_board_post_likes 
        WHERE post_id = ${postIdInt} AND user_id = ${userIdInt}
      `);

      if (existingResult.rows.length > 0) {
        return NextResponse.json({ success: true, message: '已点赞' });
      }

      // 添加点赞
      await db.execute(`
        INSERT INTO channel_pro_board_post_likes (post_id, user_id, created_at)
        VALUES (${postIdInt}, ${userIdInt}, NOW())
      `);

      // 更新点赞数
      await db.execute(`
        UPDATE channel_pro_board_posts SET likes = likes + 1 WHERE id = ${postIdInt}
      `);

      return NextResponse.json({ success: true, message: '点赞成功' });
    } else if (action === 'unlike') {
      // 删除点赞
      await db.execute(`
        DELETE FROM channel_pro_board_post_likes 
        WHERE post_id = ${postIdInt} AND user_id = ${userIdInt}
      `);

      // 更新点赞数
      await db.execute(`
        UPDATE channel_pro_board_posts SET likes = GREATEST(0, likes - 1) WHERE id = ${postIdInt}
      `);

      return NextResponse.json({ success: true, message: '取消点赞成功' });
    }

    return NextResponse.json({ success: false, error: '未知操作' }, { status: 400 });
  } catch (error) {
    console.error('点赞操作失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
