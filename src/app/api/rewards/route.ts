export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../lib/ensure-tables';

export async function POST(request: NextRequest) {
  try {
    // 确保所有表存在
    await ensureAllTables();

    const { periodType, periodStart, periodEnd, rank, rewardType, rewardValue } = await request.json();

    if (!periodType || !periodStart || !periodEnd || !rank || !rewardType || !rewardValue) {
      return NextResponse.json({ error: '缺少必要参数' }, { status: 400 });
    }

    if (!['weekly', 'monthly', 'yearly'].includes(periodType)) {
      return NextResponse.json({ error: '无效的时间周期' }, { status: 400 });
    }

    if (!['custom', 'points'].includes(rewardType)) {
      return NextResponse.json({ error: '无效的奖励类型' }, { status: 400 });
    }

    const db = await getDb();
    const nowStr = new Date().toISOString();

    // 检查该周期的该名次是否已设置奖励
    const existing = await db.execute(`
      SELECT * FROM rewards
      WHERE period_type = '${periodType}' AND rank = ${rank}
      AND (
        ('${periodStart}' >= period_start AND '${periodStart}' <= period_end) OR
        ('${periodEnd}' >= period_start AND '${periodEnd}' <= period_end) OR
        ('${periodStart}' <= period_start AND '${periodEnd}' >= period_end)
      )
    `);

    if (existing && existing.rows.length > 0) {
      return NextResponse.json({ error: '该周期的该名次已设置奖励' }, { status: 400 });
    }

    // 创建奖励设置
    await db.execute(`
      INSERT INTO rewards (period_type, period_start, period_end, rank, reward_type, reward_value, is_active, created_at, updated_at)
      VALUES ('${periodType}', '${periodStart}', '${periodEnd}', ${rank}, '${rewardType}', '${rewardValue}', TRUE, '${nowStr}', '${nowStr}')
    `);

    return NextResponse.json({ message: '奖励设置成功' }, { status: 201 });
  } catch (error) {
    console.error('创建奖励设置失败:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: '创建奖励设置失败', details: errorMessage }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    // 确保所有表存在
    await ensureAllTables();

    const searchParams = request.nextUrl.searchParams;
    const periodType = searchParams.get('periodType');

    const db = await getDb();

    let query = 'SELECT * FROM rewards WHERE is_active = TRUE';
    if (periodType) {
      query += ` AND period_type = '${periodType}'`;
    }
    query += ' ORDER BY period_type, rank';

    const result = await db.execute(query);

    return NextResponse.json({ rewards: result.rows }, { status: 200 });
  } catch (error) {
    console.error('获取奖励设置失败:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: '获取奖励设置失败', details: errorMessage }, { status: 500 });
  }
}
