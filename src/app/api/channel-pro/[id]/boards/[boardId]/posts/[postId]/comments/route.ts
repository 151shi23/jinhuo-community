export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';

// 确保表存在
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

  await db.execute(`
    CREATE TABLE IF NOT EXISTS channel_pro_mutes (
      id SERIAL PRIMARY KEY,
      channel_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      muted_by INTEGER NOT NULL,
      reason TEXT,
      duration INTEGER DEFAULT 0,
      start_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      end_time TIMESTAMP,
      is_active BOOLEAN DEFAULT true,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(channel_id, user_id)
    )
  `);

  // 创建索引
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_board_posts_channel ON channel_pro_board_posts(channel_id)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_board_posts_board ON channel_pro_board_posts(board_id)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_comments_post ON channel_pro_board_post_comments(post_id)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_mutes_channel ON channel_pro_mutes(channel_id)`);
}

/**
 * GET /api/channel-pro/[id]/boards/[boardId]/posts/[postId]/comments
 * 获取帖子评论
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; boardId: string; postId: string }> }
) {
  try {
    await ensureTables();
    
    const db = await getDb();
    const { postId } = await params;
    const postIdInt = parseInt(postId);
    
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = 50;
    const offset = (page - 1) * limit;

    const commentsResult = await db.execute(`
      SELECT 
        c.id,
        c.content,
        c.reply_to,
        c.created_at,
        u.id as user_id,
        u.username
      FROM channel_pro_board_post_comments c
      LEFT JOIN users u ON c.user_id = u.id
      WHERE c.post_id = ${postIdInt}
      ORDER BY c.created_at ASC
      LIMIT ${limit} OFFSET ${offset}
    `);

    return NextResponse.json({
      success: true,
      comments: (commentsResult.rows || []).map((c: any) => ({
        id: c.id,
        content: c.content,
        replyTo: c.reply_to,
        createdAt: c.created_at,
        author: {
          id: c.user_id,
          username: c.username || '用户'
        }
      }))
    });
  } catch (error) {
    console.error('获取评论失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * POST /api/channel-pro/[id]/boards/[boardId]/posts/[postId]/comments
 * 发表评论
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; boardId: string; postId: string }> }
) {
  try {
    await ensureTables();
    
    const db = await getDb();
    const { id, postId } = await params;
    const channelId = parseInt(id);
    const postIdInt = parseInt(postId);
    
    const body = await request.json();
    const { userId, content, replyTo } = body;

    if (!userId || !content) {
      return NextResponse.json({ success: false, error: '缺少参数' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);

    // 检查用户是否被禁言
    const muteResult = await db.execute(`
      SELECT id FROM channel_pro_mutes 
      WHERE channel_id = ${channelId} AND user_id = ${userIdInt} AND is_active = true
      AND (end_time IS NULL OR end_time > NOW())
    `);

    if (muteResult.rows.length > 0) {
      return NextResponse.json({ success: false, error: '您已被禁言，无法发表评论' }, { status: 403 });
    }

    // 检查帖子是否存在
    const postResult = await db.execute(`
      SELECT id FROM channel_pro_board_posts WHERE id = ${postIdInt}
    `);
    
    if (postResult.rows.length === 0) {
      return NextResponse.json({ success: false, error: '帖子不存在' }, { status: 404 });
    }

    // 插入评论
    const result = await db.execute(`
      INSERT INTO channel_pro_board_post_comments (post_id, user_id, content, reply_to, created_at)
      VALUES (${postIdInt}, ${userIdInt}, '${content.replace(/'/g, "''")}', ${replyTo || 'NULL'}, NOW())
      RETURNING id
    `);

    // 更新评论数
    await db.execute(`
      UPDATE channel_pro_board_posts SET comments_count = comments_count + 1 WHERE id = ${postIdInt}
    `);

    const commentId = (result.rows[0] as any)?.id;

    return NextResponse.json({
      success: true,
      message: '评论成功',
      commentId
    });
  } catch (error) {
    console.error('发表评论失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * DELETE /api/channel-pro/[id]/boards/[boardId]/posts/[postId]/comments
 * 删除评论
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; boardId: string; postId: string }> }
) {
  try {
    await ensureTables();
    
    const db = await getDb();
    const { id, postId } = await params;
    const channelId = parseInt(id);
    const postIdInt = parseInt(postId);
    
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const commentId = searchParams.get('commentId');

    if (!userId || !commentId) {
      return NextResponse.json({ success: false, error: '缺少参数' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);
    const commentIdInt = parseInt(commentId);

    // 检查权限：评论作者或管理员可删除
    const commentResult = await db.execute(`
      SELECT user_id FROM channel_pro_board_post_comments WHERE id = ${commentIdInt}
    `);
    const comment = commentResult.rows[0] as any;

    if (!comment) {
      return NextResponse.json({ success: false, error: '评论不存在' }, { status: 404 });
    }

    const isAuthor = Number(comment.user_id) === userIdInt;

    // 检查管理员权限
    const channelResult = await db.execute(`
      SELECT owner_id FROM channel_pro WHERE id = ${channelId}
    `);
    const channel = channelResult.rows[0] as any;

    const isAdminResult = await db.execute(`
      SELECT id FROM channel_pro_admins 
      WHERE channel_id = ${channelId} AND user_id = ${userIdInt}
    `);
    const isOwner = Number(channel?.owner_id) === userIdInt;
    const isAdmin = isAdminResult.rows.length > 0;

    if (!isAuthor && !isOwner && !isAdmin) {
      return NextResponse.json({ success: false, error: '无权限删除评论' }, { status: 403 });
    }

    // 删除评论
    await db.execute(`
      DELETE FROM channel_pro_board_post_comments WHERE id = ${commentIdInt}
    `);

    // 更新评论数
    await db.execute(`
      UPDATE channel_pro_board_posts SET comments_count = GREATEST(0, comments_count - 1) WHERE id = ${postIdInt}
    `);

    return NextResponse.json({ success: true, message: '评论已删除' });
  } catch (error) {
    console.error('删除评论失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
