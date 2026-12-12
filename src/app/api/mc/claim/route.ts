import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { JWT, Validator } from '@/lib/security';
import { ensureMcTables } from '@/app/api/mc/lib/ensure-mc-tables';

/**
 * POST /api/mc/claim
 * 领取已完成任务的奖励
 * 
 * 认证：JWT（论坛端操作，模组无法自动领取）
 * 请求体: { task_id }
 */
export async function POST(request: NextRequest) {
  try {
    await ensureMcTables();

    // JWT 认证
    const authHeader = request.headers.get('authorization');
    const token = JWT.extractFromHeader(authHeader);
    if (!token) {
      return NextResponse.json({ error: '请先登录' }, { status: 401 });
    }
    const payload = await JWT.verify(token);
    if (!payload?.userId) {
      return NextResponse.json({ error: '登录已过期' }, { status: 401 });
    }

    const userId = Validator.parsePositiveInt(String(payload.userId));
    const body = await request.json();
    const { task_id } = body;

    if (!task_id) {
      return NextResponse.json({ error: '缺少 task_id' }, { status: 400 });
    }

    const safeTaskId = Validator.parsePositiveInt(String(task_id));
    if (!safeTaskId) {
      return NextResponse.json({ error: '无效的 task_id' }, { status: 400 });
    }

    const db = await getDb();

    // 获取玩家绑定
    const binding = await db.execute(`
      SELECT id FROM mc_bindings WHERE user_id = ${userId} AND is_active = 1
    `);
    if (binding.rows.length === 0) {
      return NextResponse.json({ error: '请先绑定 Minecraft 账号' }, { status: 400 });
    }

    const bindingId = binding.rows[0].id;

    // 获取任务信息
    const task = await db.execute(`
      SELECT id, title, reward_fire_coins, reward_points, reward_badge, is_repeatable
      FROM mc_tasks WHERE id = ${safeTaskId} AND is_active = 1
    `);
    if (task.rows.length === 0) {
      return NextResponse.json({ error: '任务不存在或已下线' }, { status: 404 });
    }

    // 获取进度
    const progress = await db.execute(`
      SELECT id, current_count, is_completed, is_claimed FROM mc_player_progress
      WHERE binding_id = ${bindingId} AND task_id = ${safeTaskId}
    `);
    if (progress.rows.length === 0 || !progress.rows[0].is_completed) {
      return NextResponse.json({ error: '任务尚未完成' }, { status: 400 });
    }
    if (progress.rows[0].is_claimed && !task.rows[0].is_repeatable) {
      return NextResponse.json({ error: '奖励已领取' }, { status: 400 });
    }

    const taskData = task.rows[0];
    const rewardCoins = Number(taskData.reward_fire_coins) || 0;
    const rewardPoints = Number(taskData.reward_points) || 0;

    // 发放奖励
    if (rewardCoins > 0 || rewardPoints > 0) {
      const user = await db.execute(`SELECT fire_coins, contribution_points FROM users WHERE id = ${userId}`);
      if (user.rows.length > 0) {
        const newCoins = (Number(user.rows[0].fire_coins) || 0) + rewardCoins;
        const newPoints = (Number(user.rows[0].contribution_points) || 0) + rewardPoints;
        const safeNewCoins = Validator.sqlNumber(String(newCoins));
        const safeNewPoints = Validator.sqlNumber(String(newPoints));
        await db.execute(`
          UPDATE users SET fire_coins = ${safeNewCoins}, contribution_points = ${safeNewPoints} WHERE id = ${userId}
        `);
      }
    }

    // 标记已领取
    if (taskData.is_repeatable) {
      await db.execute(`
        UPDATE mc_player_progress 
        SET is_claimed = 1, claimed_at = CURRENT_TIMESTAMP,
            current_count = 0, is_completed = 0, updated_at = CURRENT_TIMESTAMP
        WHERE binding_id = ${bindingId} AND task_id = ${safeTaskId}
      `);
    } else {
      await db.execute(`
        UPDATE mc_player_progress 
        SET is_claimed = 1, claimed_at = CURRENT_TIMESTAMP
        WHERE binding_id = ${bindingId} AND task_id = ${safeTaskId}
      `);
    }

    return NextResponse.json({
      success: true,
      reward: {
        fire_coins: rewardCoins,
        points: rewardPoints,
        badge: taskData.reward_badge,
      },
      message: `成功领取「${taskData.title}」奖励`,
    });
  } catch (error) {
    console.error('[MC] 领取奖励失败:', error);
    return NextResponse.json({ error: '领取奖励失败' }, { status: 500 });
  }
}
