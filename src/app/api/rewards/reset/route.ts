import { NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../lib/ensure-tables';

export async function POST() {
  try {
    // 确保所有表存在
    await ensureAllTables();

    const db = await getDb();

    // 删除现有奖励配置
    await db.execute(`DELETE FROM rewards`);

    // 插入每周奖励（前2名）
    await db.execute(`
      INSERT INTO rewards (period_type, period_start, period_end, rank, reward_type, reward_value, is_active)
      VALUES
        ('weekly', '2024-01-01 00:00:00', '2099-12-31 23:59:59', 1, 'points', '100', TRUE),
        ('weekly', '2024-01-01 00:00:00', '2099-12-31 23:59:59', 2, 'points', '50', TRUE)
    `);

    // 插入每月奖励（前3名）
    await db.execute(`
      INSERT INTO rewards (period_type, period_start, period_end, rank, reward_type, reward_value, is_active)
      VALUES
        ('monthly', '2024-01-01 00:00:00', '2099-12-31 23:59:59', 1, 'points', '500', TRUE),
        ('monthly', '2024-01-01 00:00:00', '2099-12-31 23:59:59', 2, 'points', '300', TRUE),
        ('monthly', '2024-01-01 00:00:00', '2099-12-31 23:59:59', 3, 'points', '150', TRUE)
    `);

    // 插入每年奖励（第1名）
    await db.execute(`
      INSERT INTO rewards (period_type, period_start, period_end, rank, reward_type, reward_value, is_active)
      VALUES
        ('yearly', '2024-01-01 00:00:00', '2099-12-31 23:59:59', 1, 'points', '2000', TRUE)
    `);

    // 查询所有奖励配置
    const rewards = await db.execute(`SELECT * FROM rewards ORDER BY period_type, rank`);

    return NextResponse.json({
      message: '奖励配置重置成功',
      rewards: rewards.rows
    }, { status: 200 });
  } catch (error) {
    console.error('重置奖励配置失败:', error);
    return NextResponse.json(
      { error: '重置奖励配置失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
