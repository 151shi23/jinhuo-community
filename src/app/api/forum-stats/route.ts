import { NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const db = await getDb();

    // 获取帖子总数
    const postsResult = await db.execute(`SELECT COUNT(*) as total FROM posts`);
    const totalPosts = parseInt((postsResult.rows[0] as any)?.total || '0');

    // 获取评论总数
    const commentsResult = await db.execute(`SELECT COUNT(*) as total FROM post_comments`);
    const totalComments = parseInt((commentsResult.rows[0] as any)?.total || '0');

    // 获取用户总数
    const usersResult = await db.execute(`SELECT COUNT(*) as total FROM users`);
    const totalUsers = parseInt((usersResult.rows[0] as any)?.total || '0');

    // 获取今日帖子数
    const todayPostsResult = await db.execute(`SELECT COUNT(*) as total FROM posts WHERE created_at >= CURRENT_DATE`);
    const todayPosts = parseInt((todayPostsResult.rows[0] as any)?.total || '0');

    return NextResponse.json({
      success: true,
      stats: {
        totalPosts,
        totalComments,
        totalUsers,
        todayPosts,
        onlineUsers: 0, // 在线用户数由 OnlineUsers 组件单独管理
      },
    });
  } catch (error) {
    console.error('获取论坛统计失败:', error);
    return NextResponse.json({
      success: true,
      stats: {
        totalPosts: 0,
        totalComments: 0,
        totalUsers: 0,
        todayPosts: 0,
        onlineUsers: 0,
      },
    });
  }
}
