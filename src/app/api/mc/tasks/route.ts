export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { Validator } from '@/lib/security';
import { ensureMcTables } from '@/app/api/mc/lib/ensure-mc-tables';

/**
 * GET /api/mc/tasks
 * 获取 MC 任务列表（公开，无需认证）
 * 
 * 查询参数: mod_id, task_type
 */
export async function GET(request: NextRequest) {
  try {
    await ensureMcTables();

    const { searchParams } = new URL(request.url);
    const modId = searchParams.get('mod_id');
    const taskType = searchParams.get('task_type');

    const db = await getDb();

    let whereClause = `WHERE is_active = 1`;
    if (modId) {
      whereClause += ` AND mod_id = ${Validator.sqlString(modId.substring(0, 100))}`;
    }
    if (taskType) {
      whereClause += ` AND task_type = ${Validator.sqlString(taskType.substring(0, 20))}`;
    }

    const result = await db.execute(`
      SELECT id, mod_id, task_key, title, description, task_type, target_type, target_count,
             reward_fire_coins, reward_points, reward_badge, icon, is_repeatable, max_completions, metadata,
             created_at
      FROM mc_tasks
      ${whereClause}
      ORDER BY id ASC
    `);

    return NextResponse.json({
      success: true,
      tasks: result.rows,
      count: result.rows.length,
    });
  } catch (error) {
    console.error('[MC] 获取任务列表失败:', error);
    return NextResponse.json({ error: '获取任务列表失败' }, { status: 500 });
  }
}
