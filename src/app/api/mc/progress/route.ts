import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { Validator } from '@/lib/security';
import { ensureMcTables } from '@/app/api/mc/lib/ensure-mc-tables';

/**
 * POST /api/mc/progress
 * 模组调用：上报任务进度
 * 
 * 请求头: X-MC-Token (API Key)
 * 请求体: { task_id, increment?, current_count?, completion_data? }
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
    const { task_id, increment, current_count, completion_data } = body;

    if (!task_id) {
      return NextResponse.json({ error: '缺少 task_id' }, { status: 400 });
    }

    const safeTaskId = Validator.parsePositiveInt(String(task_id));
    if (!safeTaskId) {
      return NextResponse.json({ error: '无效的 task_id' }, { status: 400 });
    }

    const safeMcToken = Validator.sqlString(mcToken);
    const db = await getDb();

    // 验证 API Key
    const binding = await db.execute(`
      SELECT id, user_id, mc_uuid, mc_username FROM mc_bindings 
      WHERE mc_token = ${safeMcToken} AND is_active = 1
    `);
    if (binding.rows.length === 0) {
      return NextResponse.json({ error: '无效的 API Key' }, { status: 401 });
    }

    const bindingId = binding.rows[0].id;

    // 检查任务
    const task = await db.execute(`
      SELECT id, task_key, title, target_count, is_active, is_repeatable, max_completions
      FROM mc_tasks WHERE id = ${safeTaskId}
    `);
    if (task.rows.length === 0) {
      return NextResponse.json({ error: '任务不存在' }, { status: 404 });
    }
    if (!task.rows[0].is_active) {
      return NextResponse.json({ error: '任务已下线' }, { status: 400 });
    }

    const taskData = task.rows[0];
    const targetCount = Number(taskData.target_count) || 1;

    // 获取当前进度
    const progress = await db.execute(`
      SELECT id, current_count, is_completed, is_claimed 
      FROM mc_player_progress WHERE binding_id = ${bindingId} AND task_id = ${safeTaskId}
    `);

    if (progress.rows.length === 0) {
      // 创建进度记录
      const newCount = current_count !== undefined
        ? Math.max(0, parseInt(String(current_count)) || 0)
        : (parseInt(String(increment)) || 1);

      const safeNewCount = Validator.sqlNumber(String(newCount));
      const isCompleted = newCount >= targetCount ? 1 : 0;

      const safeCompletionData = completion_data
        ? Validator.sqlString(typeof completion_data === 'string' ? completion_data : JSON.stringify(completion_data))
        : 'NULL';

      await db.execute(`
        INSERT INTO mc_player_progress (binding_id, task_id, current_count, is_completed, completion_data, updated_at)
        VALUES (${bindingId}, ${safeTaskId}, ${safeNewCount}, ${isCompleted}, ${safeCompletionData}, CURRENT_TIMESTAMP)
      `);

      if (isCompleted) {
        await db.execute(`
          UPDATE mc_player_progress SET completed_at = CURRENT_TIMESTAMP
          WHERE binding_id = ${bindingId} AND task_id = ${safeTaskId}
        `);
      }

      return NextResponse.json({
        success: true,
        progress: {
          current_count: newCount,
          target_count: targetCount,
          is_completed: !!isCompleted,
          percentage: Math.min(100, Math.round((newCount / targetCount) * 100)),
        },
        ...(isCompleted ? { message: '任务完成！请前往论坛领取奖励' } : {}),
      });
    }

    const existingProgress = progress.rows[0];

    // 已完成且不可重复
    if (existingProgress.is_completed && !taskData.is_repeatable) {
      return NextResponse.json({
        success: true,
        progress: {
          current_count: existingProgress.current_count,
          target_count: targetCount,
          is_completed: true,
          percentage: 100,
        },
        message: '任务已完成',
      });
    }

    // 更新进度
    let newCount: number;
    if (current_count !== undefined) {
      newCount = Math.max(0, parseInt(String(current_count)) || 0);
    } else {
      newCount = (Number(existingProgress.current_count) || 0) + (parseInt(String(increment)) || 1);
    }

    if (!taskData.is_repeatable) {
      newCount = Math.min(newCount, targetCount);
    }

    const safeNewCount = Validator.sqlNumber(String(newCount));
    const isNowCompleted = newCount >= targetCount;

    await db.execute(`
      UPDATE mc_player_progress 
      SET current_count = ${safeNewCount},
          is_completed = ${isNowCompleted ? 1 : 0},
          ${isNowCompleted && !existingProgress.is_completed ? 'completed_at = CURRENT_TIMESTAMP,' : ''}
          updated_at = CURRENT_TIMESTAMP
      WHERE binding_id = ${bindingId} AND task_id = ${safeTaskId}
    `);

    return NextResponse.json({
      success: true,
      progress: {
        current_count: newCount,
        target_count: targetCount,
        is_completed: isNowCompleted,
        percentage: Math.min(100, Math.round((newCount / targetCount) * 100)),
      },
    });
  } catch (error) {
    console.error('[MC] 上报进度失败:', error);
    return NextResponse.json({ error: '上报进度失败' }, { status: 500 });
  }
}
