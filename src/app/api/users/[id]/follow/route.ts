export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureUserFollowsTable, ensureUsersTable } from '@/app/api/lib/ensure-tables';

// 获取关注状态和粉丝/关注数
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureUserFollowsTable();
    await ensureUsersTable();

    const { id: targetUserId } = await params;
    const searchParams = request.nextUrl.searchParams;
    const currentUserId = searchParams.get('currentUserId');

    const db = await getDb();

    // 获取粉丝数（有多少人关注了这个用户）
    const followersResult = await db.execute(`
      SELECT COUNT(*) as count FROM user_follows WHERE following_id = ${parseInt(targetUserId)}
    `);
    const followersCount = parseInt((followersResult?.rows?.[0] as any)?.count || '0');

    // 获取关注数（这个用户关注了多少人）
    const followingResult = await db.execute(`
      SELECT COUNT(*) as count FROM user_follows WHERE follower_id = ${parseInt(targetUserId)}
    `);
    const followingCount = parseInt((followingResult?.rows?.[0] as any)?.count || '0');

    // 检查当前用户是否关注了目标用户
    let isFollowing = false;
    let isMutual = false; // 是否互关
    let isFollowedByTarget = false; // 目标用户是否关注了当前用户

    if (currentUserId && currentUserId !== targetUserId) {
      const followCheck = await db.execute(`
        SELECT id FROM user_follows 
        WHERE follower_id = ${parseInt(currentUserId)} AND following_id = ${parseInt(targetUserId)}
      `);
      isFollowing = (followCheck?.rows?.length || 0) > 0;

      // 检查目标用户是否关注了当前用户
      const followedByCheck = await db.execute(`
        SELECT id FROM user_follows 
        WHERE follower_id = ${parseInt(targetUserId)} AND following_id = ${parseInt(currentUserId)}
      `);
      isFollowedByTarget = (followedByCheck?.rows?.length || 0) > 0;

      // 是否互关
      isMutual = isFollowing && isFollowedByTarget;
    }

    return NextResponse.json({
      success: true,
      followersCount,
      followingCount,
      isFollowing,
      isMutual,
      isFollowedByTarget, // 目标用户是否关注了当前用户
    });
  } catch (error) {
    console.error('获取关注状态失败:', error);
    return NextResponse.json(
      { error: '获取关注状态失败' },
      { status: 500 }
    );
  }
}

// 关注用户
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureUserFollowsTable();
    await ensureUsersTable();

    const { id: targetUserId } = await params;
    const body = await request.json();
    const { userId } = body;

    if (!userId) {
      return NextResponse.json(
        { error: '请先登录' },
        { status: 401 }
      );
    }

    if (parseInt(userId) === parseInt(targetUserId)) {
      return NextResponse.json(
        { error: '不能关注自己' },
        { status: 400 }
      );
    }

    const db = await getDb();

    // 检查目标用户是否存在
    const targetUser = await db.execute(`
      SELECT id FROM users WHERE id = ${parseInt(targetUserId)}
    `);

    if (targetUser.rows.length === 0) {
      return NextResponse.json(
        { error: '用户不存在' },
        { status: 404 }
      );
    }

    // 检查是否已经关注
    const existingFollow = await db.execute(`
      SELECT id FROM user_follows 
      WHERE follower_id = ${parseInt(userId)} AND following_id = ${parseInt(targetUserId)}
    `);

    if (existingFollow.rows.length > 0) {
      return NextResponse.json(
        { error: '已经关注了该用户' },
        { status: 400 }
      );
    }

    // 添加关注
    await db.execute(`
      INSERT INTO user_follows (follower_id, following_id)
      VALUES (${parseInt(userId)}, ${parseInt(targetUserId)})
    `);

    // 检查是否互关
    const mutualCheck = await db.execute(`
      SELECT id FROM user_follows 
      WHERE follower_id = ${parseInt(targetUserId)} AND following_id = ${parseInt(userId)}
    `);
    const isMutual = mutualCheck.rows.length > 0;

    return NextResponse.json({
      success: true,
      message: '关注成功',
      isMutual,
    });
  } catch (error) {
    console.error('关注失败:', error);
    return NextResponse.json(
      { error: '关注失败' },
      { status: 500 }
    );
  }
}

// 取消关注
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureUserFollowsTable();

    const { id: targetUserId } = await params;
    const searchParams = request.nextUrl.searchParams;
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json(
        { error: '请先登录' },
        { status: 401 }
      );
    }

    const db = await getDb();

    // 删除关注记录
    const result = await db.execute(`
      DELETE FROM user_follows 
      WHERE follower_id = ${parseInt(userId)} AND following_id = ${parseInt(targetUserId)}
    `);

    return NextResponse.json({
      success: true,
      message: '取消关注成功',
    });
  } catch (error) {
    console.error('取消关注失败:', error);
    return NextResponse.json(
      { error: '取消关注失败' },
      { status: 500 }
    );
  }
}
