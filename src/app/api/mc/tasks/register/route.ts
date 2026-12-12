import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { Validator } from '@/lib/security';
import { ensureMcTables } from '@/app/api/mc/lib/ensure-mc-tables';

/**
 * POST /api/mc/tasks/register
 * 模组调用：注册自定义任务
 * 
 * 请求头: X-MC-Token (API Key)
 * 请求体: { mod_id, task_key, title, ... }
 * 幂等：mod_id + task_key 相同则更新
 */
export async function POST(request: NextRequest) {
  try {
    await ensureMcTables();

    // API Key 认证
    const mcToken = request.headers.get('x-mc-token');
    if (!mcToken) {
      return NextResponse.json({ error: '缺少 X-MC-Token 请求头' }, { status: 401 });
    }

    const body = await request.json();
    const {
      mod_id, task_key, title, description, task_type,
      target_type, target_count, reward_fire_coins, reward_points,
      reward_badge, icon, is_repeatable, max_completions, metadata
    } = body;

    if (!mod_id || !task_key || !title) {
      return NextResponse.json(
        { error: '缺少必要参数 (mod_id, task_key, title)' },
        { status: 400 }
      );
    }

    const safeModId = Validator.sqlString(mod_id.substring(0, 100));
    const safeTaskKey = Validator.sqlString(task_key.substring(0, 100));
    const safeTitle = Validator.sqlString(title.substring(0, 100));
    const safeDescription = description ? Validator.sqlString(description.substring(0, 500)) : "''";
    const safeTaskType = task_type ? Validator.sqlString(task_type.substring(0, 20)) : "'custom'";
    const safeTargetType = target_type ? Validator.sqlString(target_type.substring(0, 100)) : "''";
    const safeTargetCount = Validator.sqlNumber(String(target_count || 1));
    const safeRewardCoins = Validator.sqlNumber(String(reward_fire_coins || 0));
    const safeRewardPoints = Validator.sqlNumber(String(reward_points || 0));
    const safeRewardBadge = reward_badge ? Validator.sqlString(reward_badge.substring(0, 50)) : 'NULL';
    const safeIcon = icon ? Validator.sqlString(icon.substring(0, 20)) : "'custom'";
    const safeRepeatable = Validator.sqlNumber(String(is_repeatable || 0));
    const safeMaxCompletions = Validator.sqlNumber(String(max_completions || 1));
    const safeMetadata = metadata ? Validator.sqlString(typeof metadata === 'string' ? metadata : JSON.stringify(metadata)) : 'NULL';

    const db = await getDb();

    // 验证 API Key
    const safeMcToken = Validator.sqlString(mcToken);
    const binding = await db.execute(`
      SELECT id, user_id FROM mc_bindings WHERE mc_token = ${safeMcToken} AND is_active = 1
    `);
    if (binding.rows.length === 0) {
      return NextResponse.json({ error: '无效的 API Key' }, { status: 401 });
    }

    const createdBy = binding.rows[0].user_id;

    // 检查任务是否已存在（幂等）
    const existing = await db.execute(`
      SELECT id FROM mc_tasks WHERE mod_id = ${safeModId} AND task_key = ${safeTaskKey}
    `);

    if (existing.rows.length > 0) {
      // 更新已有任务
      await db.execute(`
        UPDATE mc_tasks SET
          title = ${safeTitle},
          description = ${safeDescription},
          task_type = ${safeTaskType},
          target_type = ${safeTargetType},
          target_count = ${safeTargetCount},
          reward_fire_coins = ${safeRewardCoins},
          reward_points = ${safeRewardPoints},
          reward_badge = ${safeRewardBadge},
          icon = ${safeIcon},
          is_repeatable = ${safeRepeatable},
          max_completions = ${safeMaxCompletions},
          metadata = ${safeMetadata},
          updated_at = CURRENT_TIMESTAMP
        WHERE mod_id = ${safeModId} AND task_key = ${safeTaskKey}
      `);

      return NextResponse.json({
        success: true,
        action: 'updated',
        task_key,
        message: '任务已更新',
      });
    }

    // 创建新任务
    await db.execute(`
      INSERT INTO mc_tasks (
        mod_id, task_key, title, description, task_type, target_type, target_count,
        reward_fire_coins, reward_points, reward_badge, icon, is_repeatable, max_completions, metadata,
        created_by
      ) VALUES (
        ${safeModId}, ${safeTaskKey}, ${safeTitle}, ${safeDescription}, ${safeTaskType},
        ${safeTargetType}, ${safeTargetCount},
        ${safeRewardCoins}, ${safeRewardPoints}, ${safeRewardBadge}, ${safeIcon},
        ${safeRepeatable}, ${safeMaxCompletions}, ${safeMetadata},
        ${createdBy}
      )
    `);

    return NextResponse.json({
      success: true,
      action: 'created',
      task_key,
      message: '任务注册成功',
    });
  } catch (error) {
    console.error('[MC] 注册任务失败:', error);
    return NextResponse.json({ error: '注册任务失败' }, { status: 500 });
  }
}
