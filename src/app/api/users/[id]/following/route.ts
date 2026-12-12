export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const userId = parseInt(id);
    if (isNaN(userId) || userId <= 0) {
      return NextResponse.json({ error: '无效的用户ID' }, { status: 400 });
    }

    const db = await getDb();

    // 查询该用户关注的所有用户（带在线状态）
    const followingRes = await db.execute(`
      SELECT u.id, u.username, u.nickname, u.avatar_url, u.experience,
             CASE WHEN ou.user_id IS NOT NULL THEN 'online' ELSE 'offline' END as status,
             uf.created_at as followed_at
      FROM user_follows uf
      JOIN users u ON u.id = uf.following_id
      LEFT JOIN online_users ou ON ou.user_id = u.id
      WHERE uf.follower_id = ${userId}
      ORDER BY uf.created_at DESC
    `) as unknown as { rows?: any[] } | any[];

    const following = Array.isArray(followingRes) ? followingRes : (followingRes?.rows || []);

    // 查询关注该用户的所有用户（粉丝）
    const followersRes = await db.execute(`
      SELECT u.id, u.username, u.nickname, u.avatar_url, u.experience,
             CASE WHEN ou.user_id IS NOT NULL THEN 'online' ELSE 'offline' END as status,
             uf.created_at as followed_at
      FROM user_follows uf
      JOIN users u ON u.id = uf.follower_id
      LEFT JOIN online_users ou ON ou.user_id = u.id
      WHERE uf.following_id = ${userId}
      ORDER BY uf.created_at DESC
    `) as unknown as { rows?: any[] } | any[];

    const followers = Array.isArray(followersRes) ? followersRes : (followersRes?.rows || []);

    return NextResponse.json({
      success: true,
      following,
      followers,
      following_count: following.length,
      followers_count: followers.length,
    });
  } catch (error) {
    console.error('获取关注列表失败:', error);
    return NextResponse.json({ error: '获取关注列表失败' }, { status: 500 });
  }
}
