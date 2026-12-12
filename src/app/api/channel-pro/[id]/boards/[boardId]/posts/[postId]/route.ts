import { NextRequest, NextResponse } from 'next/server';

/**
 * DELETE /api/channel-pro/[id]/boards/[boardId]/posts/[postId]
 * 删除帖子
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; boardId: string; postId: string }> }
) {
  try {
    const { getDb } = await import('coze-coding-dev-sdk');
    const db = await getDb();
    
    const { id, boardId, postId } = await params;
    const channelId = parseInt(id);
    const postIdInt = parseInt(postId);
    
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json({ success: false, error: '缺少用户ID' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);

    // 获取帖子信息
    const postResult = await db.execute(`
      SELECT user_id FROM channel_pro_board_posts WHERE id = ${postIdInt}
    `);
    const post = postResult.rows[0] as any;

    if (!post) {
      return NextResponse.json({ success: false, error: '帖子不存在' }, { status: 404 });
    }

    // 检查权限
    const isAuthor = Number(post.user_id) === userIdInt;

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
      return NextResponse.json({ success: false, error: '无权限删除帖子' }, { status: 403 });
    }

    // 删除帖子的所有评论
    await db.execute(`
      DELETE FROM channel_pro_board_post_comments WHERE post_id = ${postIdInt}
    `);

    // 删除帖子的所有点赞
    await db.execute(`
      DELETE FROM channel_pro_board_post_likes WHERE post_id = ${postIdInt}
    `);

    // 删除帖子
    await db.execute(`
      DELETE FROM channel_pro_board_posts WHERE id = ${postIdInt}
    `);

    return NextResponse.json({ success: true, message: '帖子已删除' });
  } catch (error) {
    console.error('删除帖子失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * PATCH /api/channel-pro/[id]/boards/[boardId]/posts/[postId]
 * 置顶/取消置顶帖子
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; boardId: string; postId: string }> }
) {
  try {
    const { getDb } = await import('coze-coding-dev-sdk');
    const db = await getDb();
    
    const { id, boardId, postId } = await params;
    const channelId = parseInt(id);
    const postIdInt = parseInt(postId);
    
    const body = await request.json();
    const { userId, isPinned } = body;

    if (!userId) {
      return NextResponse.json({ success: false, error: '缺少用户ID' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);

    // 检查管理员权限
    const channelResult = await db.execute(`
      SELECT owner_id FROM channel_pro WHERE id = ${channelId}
    `);
    const channel = channelResult.rows[0] as any;

    if (!channel) {
      return NextResponse.json({ success: false, error: '频道不存在' }, { status: 404 });
    }

    const isAdminResult = await db.execute(`
      SELECT id FROM channel_pro_admins 
      WHERE channel_id = ${channelId} AND user_id = ${userIdInt}
    `);
    const isOwner = Number(channel.owner_id) === userIdInt;
    const isAdmin = isAdminResult.rows.length > 0;

    if (!isOwner && !isAdmin) {
      return NextResponse.json({ success: false, error: '无权限置顶帖子' }, { status: 403 });
    }

    // 检查帖子是否存在
    const postResult = await db.execute(`
      SELECT id FROM channel_pro_board_posts WHERE id = ${postIdInt}
    `);
    
    if (postResult.rows.length === 0) {
      return NextResponse.json({ success: false, error: '帖子不存在' }, { status: 404 });
    }

    // 更新置顶状态
    await db.execute(`
      UPDATE channel_pro_board_posts SET is_pinned = ${isPinned ? 'true' : 'false'} WHERE id = ${postIdInt}
    `);

    return NextResponse.json({ 
      success: true, 
      message: isPinned ? '帖子已置顶' : '已取消置顶' 
    });
  } catch (error) {
    console.error('置顶帖子失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
