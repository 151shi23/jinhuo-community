export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../lib/ensure-tables';

/**
 * 获取禁言榜（所有被禁言的用户及其违规评论）
 */
export async function GET(request: NextRequest) {
  try {
    await ensureAllTables();

    const authHeader = request.headers.get('Authorization');
    if (!authHeader) {
      return NextResponse.json({ error: '未授权' }, { status: 401 });
    }

    const currentUserId = parseInt(authHeader.replace('Bearer ', ''));
    if (isNaN(currentUserId)) {
      return NextResponse.json({ error: '无效的用户ID' }, { status: 401 });
    }

    const db = await getDb();

    // 获取所有被禁言的用户及其最新的违规评论
    const result = await db.execute(`
      SELECT
        u.id as user_id,
        u.email,
        u.comment_banned_until,
        cv.id as violation_id,
        cv.news_id,
        cv.comment_content,
        cv.violation_reason,
        cv.created_at as violation_time,
        n.title as news_title
      FROM users u
      INNER JOIN comment_violations cv ON u.id = cv.user_id
      INNER JOIN news n ON cv.news_id = n.id
      WHERE u.comment_banned_until IS NOT NULL
        AND u.comment_banned_until > NOW()
      ORDER BY u.comment_banned_until DESC
    `);

    // 按用户分组，每个用户取最新的违规评论
    const userMap = new Map<number, any>();
    const now = new Date();

    for (const row of result.rows) {
      const data = row as any;
      const userId = data.user_id;
      const bannedUntil = new Date(data.comment_banned_until);
      const remainingMs = bannedUntil.getTime() - now.getTime();
      const remainingMinutes = Math.ceil(remainingMs / (1000 * 60));

      // 检查当前用户是否已处罚过该用户
      const penaltyCheck = await db.execute(`
        SELECT id FROM comment_penalties
        WHERE from_user_id = ${currentUserId} AND to_user_id = ${userId}
      `);

      const hasPenalized = penaltyCheck && penaltyCheck.rows.length > 0;

      // 计算总处罚次数
      const totalPenaltiesResult = await db.execute(`
        SELECT COUNT(*) as count FROM comment_penalties WHERE to_user_id = ${userId}
      `);
      const totalPenalties = totalPenaltiesResult ? (totalPenaltiesResult.rows[0] as any).count : 0;

      // 如果该用户还没有在map中，或者这条违规记录更新，则添加/更新
      if (!userMap.has(userId)) {
        userMap.set(userId, {
          user_id: userId,
          email: data.email,
          comment_banned_until: data.comment_banned_until,
          remaining_minutes: remainingMinutes,
          total_penalties: totalPenalties,
          violation: {
            id: data.violation_id,
            news_id: data.news_id,
            news_title: data.news_title,
            comment_content: data.comment_content,
            violation_reason: data.violation_reason,
            violation_time: data.violation_time
          },
          has_penalized: hasPenalized
        });
      }
    }

    const bannedUsers = Array.from(userMap.values());

    return NextResponse.json({
      banned_users: bannedUsers,
      count: bannedUsers.length
    }, { status: 200 });
  } catch (error) {
    console.error('获取禁言榜失败:', error);
    return NextResponse.json(
      { error: '获取禁言榜失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
