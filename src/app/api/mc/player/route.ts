export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { JWT, Validator } from '@/lib/security';
import { ensureMcTables } from '@/app/api/mc/lib/ensure-mc-tables';

/**
 * GET /api/mc/player
 * 获取玩家进度
 * 
 * 支持两种认证方式：
 * - X-MC-Token 请求头：模组端调用
 * - Authorization Bearer JWT：论坛端调用
 */
export async function GET(request: NextRequest) {
  try {
    await ensureMcTables();

    const db = await getDb();
    let bindingId: number | null = null;
    const bindingInfo: { bound: boolean; mc_username?: string; mc_uuid?: string; mc_token?: string } = { bound: false };

    // 尝试 MC Token 认证（模组端）
    const mcToken = request.headers.get('x-mc-token');
    if (mcToken) {
      const safeMcToken = Validator.sqlString(mcToken);
      const binding = await db.execute(`
        SELECT id, user_id, mc_uuid, mc_username, mc_token 
        FROM mc_bindings WHERE mc_token = ${safeMcToken} AND is_active = 1
      `);
      if (binding.rows.length === 0) {
        return NextResponse.json({ error: '无效的 API Key' }, { status: 401 });
      }
      bindingId = Number(binding.rows[0].id);
      bindingInfo.bound = true;
      bindingInfo.mc_uuid = String(binding.rows[0].mc_uuid);
      bindingInfo.mc_username = String(binding.rows[0].mc_username);
      bindingInfo.mc_token = String(binding.rows[0].mc_token);
    } else {
      // JWT 认证（论坛端）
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

      const binding = await db.execute(`
        SELECT id, mc_uuid, mc_username, mc_token 
        FROM mc_bindings WHERE user_id = ${userId} AND is_active = 1
      `);
      if (binding.rows.length > 0) {
        bindingId = Number(binding.rows[0].id);
        bindingInfo.bound = true;
        bindingInfo.mc_username = String(binding.rows[0].mc_username);
        bindingInfo.mc_uuid = String(binding.rows[0].mc_uuid);
        bindingInfo.mc_token = String(binding.rows[0].mc_token);
      }
    }

    // 获取所有活跃任务
    const tasks = await db.execute(`
      SELECT id, mod_id, task_key, title, description, task_type, target_type, target_count,
             reward_fire_coins, reward_points, reward_badge, icon, is_repeatable, max_completions
      FROM mc_tasks WHERE is_active = 1
      ORDER BY id ASC
    `);

    // 获取玩家进度
    const progressMap: Record<number, any> = {};
    if (bindingId) {
      const progress = await db.execute(`
        SELECT task_id, current_count, is_completed, is_claimed, completed_at, claimed_at
        FROM mc_player_progress WHERE binding_id = ${bindingId}
      `);
      for (const row of progress.rows) {
        progressMap[Number(row.task_id)] = row;
      }
    }

    // 组装结果
    const result = tasks.rows.map((task: any) => {
      const p = progressMap[task.id] || null;
      return {
        task_id: task.id,
        mod_id: task.mod_id,
        task_key: task.task_key,
        title: task.title,
        description: task.description,
        task_type: task.task_type,
        target_type: task.target_type,
        target_count: task.target_count,
        icon: task.icon,
        reward: {
          fire_coins: task.reward_fire_coins,
          points: task.reward_points,
          badge: task.reward_badge,
        },
        is_repeatable: task.is_repeatable,
        progress: p ? {
          current_count: p.current_count,
          is_completed: !!p.is_completed,
          is_claimed: !!p.is_claimed,
          completed_at: p.completed_at,
          claimed_at: p.claimed_at,
          percentage: Math.min(100, Math.round((p.current_count / task.target_count) * 100)),
        } : {
          current_count: 0,
          is_completed: false,
          is_claimed: false,
          percentage: 0,
        },
      };
    });

    const stats = {
      total: result.length,
      completed: result.filter((r: any) => r.progress.is_completed).length,
      claimable: result.filter((r: any) => r.progress.is_completed && !r.progress.is_claimed).length,
      in_progress: result.filter((r: any) => !r.progress.is_completed && r.progress.current_count > 0).length,
    };

    return NextResponse.json({ success: true, binding: bindingInfo, stats, tasks: result });
  } catch (error) {
    console.error('[MC] 获取玩家进度失败:', error);
    return NextResponse.json({ error: '获取进度失败' }, { status: 500 });
  }
}
