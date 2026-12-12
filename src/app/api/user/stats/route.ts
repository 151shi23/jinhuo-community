import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json({ error: '缺少用户ID' }, { status: 400 });
    }

    const db = await getDb();
    const safeUserId = parseInt(userId);

    // 获取帖子数
    const postsResult = await db.execute(`SELECT COUNT(*) as total FROM posts WHERE user_id = ${safeUserId}`);
    const post_count = parseInt((postsResult.rows[0] as any)?.total || '0');

    // 获取关注数
    let following_count = 0;
    try {
      const followingResult = await db.execute(`SELECT COUNT(*) as total FROM user_follows WHERE follower_id = ${safeUserId}`);
      following_count = parseInt((followingResult.rows[0] as any)?.total || '0');
    } catch (e) {
      // 表可能不存在
    }

    // 获取粉丝数
    let follower_count = 0;
    try {
      const followerResult = await db.execute(`SELECT COUNT(*) as total FROM user_follows WHERE following_id = ${safeUserId}`);
      follower_count = parseInt((followerResult.rows[0] as any)?.total || '0');
    } catch (e) {
      // 表可能不存在
    }

    // 获取贡献点和经验值
    let contribution_points = 0;
    let experience = 0;
    try {
      const userResult = await db.execute(`SELECT contribution_points, experience FROM users WHERE id = ${safeUserId}`);
      if (userResult.rows.length > 0) {
        contribution_points = (userResult.rows[0] as any)?.contribution_points || 0;
        experience = (userResult.rows[0] as any)?.experience || 0;
      }
    } catch (e) {
      // 字段可能不存在
    }

    return NextResponse.json({
      success: true,
      stats: {
        post_count,
        following_count,
        follower_count,
        contribution_points,
        experience,
      },
    });
  } catch (error) {
    console.error('获取用户统计失败:', error);
    return NextResponse.json({
      success: true,
      stats: {
        post_count: 0,
        following_count: 0,
        follower_count: 0,
        contribution_points: 0,
        experience: 0,
      },
    });
  }
}
