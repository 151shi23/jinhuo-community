export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureChannelProTables } from '@/lib/db-channel-pro';

// 确保板块帖子表存在
async function ensureBoardPostsTable() {
  const db = await getDb();
  
  await db.execute(`
    CREATE TABLE IF NOT EXISTS channel_pro_board_posts (
      id SERIAL PRIMARY KEY,
      channel_id INTEGER NOT NULL,
      board_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      images TEXT,  -- JSON数组存储图片URLs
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
      reply_to INTEGER,  -- 回复的评论ID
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
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_mutes_channel ON channel_pro_mutes(channel_id)`);
}

/**
 * GET /api/channel-pro/[id]/boards/[boardId]/posts
 * 获取板块帖子列表
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; boardId: string }> }
) {
  try {
    await ensureChannelProTables();
    await ensureBoardPostsTable();
    
    const db = await getDb();
    const { id, boardId } = await params;
    const channelId = parseInt(id);
    const boardIdInt = parseInt(boardId);
    
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = 20;
    const offset = (page - 1) * limit;
    const userId = searchParams.get('userId');

    // 检查板块是否存在
    const boardResult = await db.execute(`
      SELECT id, is_member_only FROM channel_pro_boards
      WHERE id = ${boardIdInt} AND channel_id = ${channelId}
    `);
    const board = boardResult.rows[0] as any;

    if (!board) {
      return NextResponse.json({ success: false, error: '板块不存在' }, { status: 404 });
    }

    // 获取频道信息，检查用户是否是频道主
    const channelResult = await db.execute(`
      SELECT owner_id FROM channel_pro WHERE id = ${channelId}
    `);
    const channel = channelResult.rows[0] as any;
    const isOwner = channel?.owner_id === parseInt(userId || '0');

    console.log('[BoardPosts] 权限检查:', {
      channelId,
      boardId: boardIdInt,
      userId,
      isMemberOnly: board.is_member_only,
      owner_id: channel?.owner_id,
      isOwner
    });

    // 检查会员权限
    if (board.is_member_only && userId && !isOwner) {
      const memberResult = await db.execute(`
        SELECT is_member FROM channel_pro_members
        WHERE channel_id = ${channelId} AND user_id = ${parseInt(userId)}
      `);
      const member = memberResult.rows[0] as any;

      if (!member?.is_member) {
        return NextResponse.json({ success: false, error: '需要会员权限' }, { status: 403 });
      }
    }

    // 获取帖子列表
    const postsResult = await db.execute(`
      SELECT 
        p.id,
        p.content,
        p.images,
        p.likes,
        p.comments_count,
        p.is_pinned,
        p.created_at,
        u.username,
        u.id as user_id
      FROM channel_pro_board_posts p
      LEFT JOIN users u ON p.user_id = u.id
      WHERE p.board_id = ${boardIdInt}
      ORDER BY p.is_pinned DESC, p.created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `);

    // 获取总数
    const countResult = await db.execute(`
      SELECT COUNT(*) as total FROM channel_pro_board_posts WHERE board_id = ${boardIdInt}
    `);
    const total = parseInt((countResult.rows[0] as any)?.total) || 0;

    // 获取用户点赞状态
    let likedPostIds: number[] = [];
    if (userId) {
      const likesResult = await db.execute(`
        SELECT post_id FROM channel_pro_board_post_likes 
        WHERE user_id = ${parseInt(userId)}
      `);
      likedPostIds = (likesResult.rows || []).map((r: any) => r.post_id);
    }

    const posts = (postsResult.rows || []).map((post: any) => ({
      id: post.id,
      content: post.content,
      images: post.images ? JSON.parse(post.images) : [],
      likes: post.likes,
      commentsCount: post.comments_count,
      isPinned: post.is_pinned,
      createdAt: post.created_at,
      author: {
        id: post.user_id,
        username: post.username || '用户'
      },
      isLiked: likedPostIds.includes(post.id)
    }));

    return NextResponse.json({
      success: true,
      posts,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('获取帖子失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * POST /api/channel-pro/[id]/boards/[boardId]/posts
 * 发布帖子
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; boardId: string }> }
) {
  try {
    await ensureChannelProTables();
    await ensureBoardPostsTable();
    
    const db = await getDb();
    const { id, boardId } = await params;
    const channelId = parseInt(id);
    const boardIdInt = parseInt(boardId);
    
    const body = await request.json();
    const { userId, content, images } = body;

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
      return NextResponse.json({ success: false, error: '您已被禁言，无法发布帖子' }, { status: 403 });
    }

    // 检查用户是否是频道主或频道成员
    const channelResult = await db.execute(`
      SELECT owner_id FROM channel_pro WHERE id = ${channelId}
    `);
    const channel = channelResult.rows[0] as any;

    if (!channel) {
      return NextResponse.json({ success: false, error: '频道不存在' }, { status: 404 });
    }

    // 频道主无需检查成员资格
    const isOwner = channel.owner_id === userIdInt;

    console.log('[BoardPosts POST] 权限检查:', {
      channelId,
      userId: userIdInt,
      owner_id: channel.owner_id,
      isOwner
    });

    if (!isOwner) {
      // 检查用户是否是频道成员
      const memberResult = await db.execute(`
        SELECT id FROM channel_pro_members
        WHERE channel_id = ${channelId} AND user_id = ${userIdInt}
      `);

      if (memberResult.rows.length === 0) {
        return NextResponse.json({ success: false, error: '请先加入频道' }, { status: 403 });
      }
    }

    // 检查板块是否存在
    const boardResult = await db.execute(`
      SELECT id, is_member_only FROM channel_pro_boards 
      WHERE id = ${boardIdInt} AND channel_id = ${channelId}
    `);
    const board = boardResult.rows[0] as any;

    if (!board) {
      return NextResponse.json({ success: false, error: '板块不存在' }, { status: 404 });
    }

    // 检查会员权限
    if (board.is_member_only) {
      const userMemberResult = await db.execute(`
        SELECT is_member FROM channel_pro_members 
        WHERE channel_id = ${channelId} AND user_id = ${userIdInt}
      `);
      const userMember = userMemberResult.rows[0] as any;
      
      if (!userMember?.is_member) {
        return NextResponse.json({ success: false, error: '需要会员权限' }, { status: 403 });
      }
    }

    // 插入帖子
    const imagesJson = images && images.length > 0 ? JSON.stringify(images) : null;
    
    const result = await db.execute(`
      INSERT INTO channel_pro_board_posts (channel_id, board_id, user_id, content, images, created_at)
      VALUES (${channelId}, ${boardIdInt}, ${userIdInt}, '${content.replace(/'/g, "''")}', ${imagesJson ? `'${imagesJson}'` : 'NULL'}, NOW())
      RETURNING id
    `);

    const postId = (result.rows[0] as any)?.id;

    return NextResponse.json({
      success: true,
      message: '发布成功',
      postId
    });
  } catch (error) {
    console.error('发布帖子失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
