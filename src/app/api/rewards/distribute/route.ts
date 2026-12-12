import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../lib/ensure-tables';

export async function POST(request: NextRequest) {
  try {
    // 确保所有表存在
    await ensureAllTables();

    const { periodType } = await request.json();

    if (!periodType || !['weekly', 'monthly', 'yearly'].includes(periodType)) {
      return NextResponse.json({ error: '无效的时间周期' }, { status: 400 });
    }

    const db = await getDb();
    const now = new Date();
    const nowStr = now.toISOString();

    // 确定时间范围
    let startDate: Date;
    if (periodType === 'weekly') {
      const dayOfWeek = now.getDay() || 7;
      startDate = new Date(now);
      startDate.setDate(now.getDate() - dayOfWeek + 1);
      startDate.setHours(0, 0, 0, 0);
    } else if (periodType === 'monthly') {
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    } else {
      startDate = new Date(now.getFullYear(), 0, 1);
    }

    const startDateStr = startDate.toISOString();

    // 获取排行榜
    const leaderboardResult = await db.execute(`
      SELECT
        ph.user_id,
        u.email,
        SUM(CASE WHEN ph.type = 'earn' THEN ph.points ELSE 0 END) as total_points
      FROM point_histories ph
      LEFT JOIN users u ON ph.user_id = u.id
      WHERE ph.type IN ('earn', 'reward')
        AND ph.created_at >= '${startDateStr}'
      GROUP BY ph.user_id, u.email
      ORDER BY total_points DESC
    `);

    const leaderboard = leaderboardResult.rows as any[];

    // 获取该周期的奖励设置
    const rewardsResult = await db.execute(`
      SELECT * FROM rewards
      WHERE period_type = '${periodType}'
        AND is_active = TRUE
      ORDER BY rank
    `);

    const rewards = rewardsResult.rows;

    const distributedRewards = [];

    // 检查该周期的奖励是否已经发放过
    const existingHistories = await db.execute(`
      SELECT * FROM reward_histories
      WHERE period_type = '${periodType}'
        AND period_start = '${startDateStr}'
    `);

    if (existingHistories && existingHistories.rows.length > 0) {
      return NextResponse.json(
        { error: '该周期的奖励已经发放过了' },
        { status: 400 }
      );
    }

    // 按名次发放奖励
    for (const reward of rewards) {
      const rewardData = reward as any;
      const rank = parseInt(rewardData.rank);
      if (rank <= leaderboard.length) {
        const winner = leaderboard[rank - 1];
        const userId = parseInt(winner.user_id);

        let pointsAwarded = 0;

        // 如果是贡献点奖励，直接添加到用户账户
        if (rewardData.reward_type === 'points') {
          pointsAwarded = parseInt(rewardData.reward_value);

          // 确保pointsAwarded是有效数字
          if (isNaN(pointsAwarded) || pointsAwarded <= 0) {
            console.error(`奖励值无效: ${rewardData.reward_value}`);
            continue;
          }

          await db.execute(`
            UPDATE users
            SET contribution_points = contribution_points + ${pointsAwarded}, updated_at = '${nowStr}'
            WHERE id = ${userId}
          `);

          // 记录贡献点历史
          await db.execute(`
            INSERT INTO point_histories (user_id, points, type, reason, created_at)
            VALUES (${userId}, ${pointsAwarded}, 'reward', '${periodType}排行榜第${rank}名奖励', '${nowStr}')
          `);
        }

        // 创建奖励发放历史
        await db.execute(`
          INSERT INTO reward_histories (user_id, reward_id, period_type, period_start, period_end, rank, reward_type, reward_value, points_awarded, created_at)
          VALUES (${userId}, ${rewardData.id}, '${periodType}', '${startDateStr}', '${nowStr}', ${rank}, '${rewardData.reward_type}', '${rewardData.reward_value}', ${pointsAwarded}, '${nowStr}')
        `);

        distributedRewards.push({
          userId,
          email: winner.email,
          rank,
          rewardType: rewardData.reward_type,
          rewardValue: rewardData.reward_value,
          pointsAwarded,
        });
      }
    }

    return NextResponse.json({
      message: '奖励发放成功',
      distributedRewards,
    }, { status: 200 });
  } catch (error) {
    console.error('发放奖励失败:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: '发放奖励失败', details: errorMessage }, { status: 500 });
  }
}
