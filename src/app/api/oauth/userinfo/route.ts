export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { JWT } from '@/lib/security/auth';

export async function GET(request: NextRequest) {
  try {
    const auth = request.headers.get('authorization');
    if (!auth?.startsWith('Bearer ')) {
      return NextResponse.json({ error: '未授权' }, { status: 401 });
    }

    const token = auth.slice(7);
    let payload;
    try {
      payload = await JWT.verify(token);
    } catch {
      return NextResponse.json({ error: '无效的令牌' }, { status: 401 });
    }

    if (!payload) {
      return NextResponse.json({ error: '无效的令牌' }, { status: 401 });
    }

    const userId = payload.userId;
    const db = await getDb();

    // 获取用户基本信息
    const userResult = await db.execute(
      `SELECT id, username, avatar, joined_at FROM users WHERE id = ${userId}`
    );

    if (!userResult.rows || userResult.rows.length === 0) {
      return NextResponse.json({ error: '用户不存在' }, { status: 404 });
    }

    const userRow = userResult.rows[0];

    // 获取用户已授权的权限
    const bindingResult = await db.execute(
      `SELECT permissions FROM oauth_bindings WHERE user_id = ${userId} AND is_active = true LIMIT 1`
    );

    let permissions: string[] = [];
    if (bindingResult.rows && bindingResult.rows.length > 0) {
      const perms = bindingResult.rows[0].permissions;
      permissions = typeof perms === 'string' ? JSON.parse(perms) : perms;
    }

    const user: Record<string, unknown> = {
      id: userRow.id,
      username: userRow.username,
      avatar: userRow.avatar,
      joinedAt: userRow.joined_at,
    };

    // profile 权限：获取等级
    if (permissions.includes('profile')) {
      const levelResult = await db.execute(
        `SELECT ul.level_name, ul.points_min FROM user_levels ul
         INNER JOIN users u ON u.level_id = ul.id
         WHERE u.id = ${userId}`
      );
      if (levelResult.rows && levelResult.rows.length > 0) {
        user.level = {
          name: levelResult.rows[0].level_name,
          pointsMin: levelResult.rows[0].points_min,
        };
      }
    }

    // fire_coins 权限：获取火币余额
    if (permissions.includes('fire_coins')) {
      const coinsResult = await db.execute(
        `SELECT amount FROM fire_coins WHERE user_id = ${userId}`
      );
      if (coinsResult.rows && coinsResult.rows.length > 0) {
        user.fireCoins = coinsResult.rows[0].amount;
      } else {
        user.fireCoins = 0;
      }
    }

    // contribution 权限：获取贡献积分
    if (permissions.includes('contribution')) {
      const contribResult = await db.execute(
        `SELECT points FROM contribution_points WHERE user_id = ${userId}`
      );
      if (contribResult.rows && contribResult.rows.length > 0) {
        user.contributionPoints = contribResult.rows[0].points;
      } else {
        user.contributionPoints = 0;
      }
    }

    // forum_stats 权限：获取论坛统计
    if (permissions.includes('forum_stats')) {
      const statsResult = await db.execute(
        `SELECT post_count, followers, following FROM user_stats WHERE user_id = ${userId}`
      );
      if (statsResult.rows && statsResult.rows.length > 0) {
        user.postCount = statsResult.rows[0].post_count;
        user.followers = statsResult.rows[0].followers;
        user.following = statsResult.rows[0].following;
      }
    }

    return NextResponse.json({ success: true, user, permissions });
  } catch (error) {
    console.error('OAuth userinfo error:', error);
    return NextResponse.json({ error: '获取用户信息失败' }, { status: 500 });
  }
}
