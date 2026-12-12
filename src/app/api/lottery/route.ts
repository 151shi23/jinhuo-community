export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../lib/ensure-tables';
import { guardFeature } from '@/lib/aegis/punish';

// 奖池配置
const PRIZES = [
  { name: '999贡献点', amount: 999, probability: 0.00001 }, // 0.001%
  { name: '50贡献点', amount: 50, probability: 0.0001 }, // 0.01%
  { name: '5贡献点', amount: 5, probability: 0.02 }, // 2%
  { name: '2贡献点', amount: 2, probability: 0.04 }, // 4%
  { name: '1贡献点', amount: 1, probability: 0.20 }, // 20%
];

// 抽奖函数
function drawPrize(): { name: string; amount: number } | null {
  const random = Math.random();

  let cumulativeProbability = 0;
  for (const prize of PRIZES) {
    cumulativeProbability += prize.probability;
    if (random < cumulativeProbability) {
      return prize;
    }
  }

  return null; // 谢谢参与
}

// POST: 抽奖
export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();
    const db = await getDb();
    const { userId } = await request.json();

    if (!userId) {
      return NextResponse.json({ error: '缺少用户ID' }, { status: 400 });
    }

    // AEGIS 处罚检查：抽奖功能限制
    const aegisLotteryDenial = await guardFeature(Number(userId), 'lottery');
    if (aegisLotteryDenial) return aegisLotteryDenial;

    const now = new Date().toISOString();

    // 检查抽奖次数并扣除
    const lotteryInfoResult = await db.execute(
      `UPDATE user_lottery_info
       SET lottery_times = lottery_times - 1, updated_at = '${now}'
       WHERE user_id = ${userId} AND lottery_times > 0
       RETURNING lottery_times + 1 as original_times`
    );

    if (lotteryInfoResult.rows.length === 0) {
      return NextResponse.json({ error: '抽奖次数不足' }, { status: 400 });
    }

    const originalTimes: number = Number(lotteryInfoResult.rows[0].original_times || 1);

    // 抽奖
    const prize = drawPrize();

    // 记录抽奖结果
    await db.execute(
      `INSERT INTO lottery_records (user_id, prize, prize_amount, created_at)
       VALUES (${userId}, '${prize?.name || '谢谢参与'}', ${prize?.amount || 0}, '${now}')`
    );

    // 如果中奖，增加用户贡献点并记录历史
    if (prize && prize.amount > 0) {
      await db.execute(
        `UPDATE users SET contribution_points = contribution_points + ${prize.amount}, updated_at = '${now}' WHERE id = ${userId}`
      );

      // 记录贡献点历史
      await db.execute(
        `INSERT INTO point_histories (user_id, points, type, reason, created_at)
         VALUES (${userId}, ${prize.amount}, 'lottery', '抽奖获得', '${now}')`
      );
    }

    return NextResponse.json({
      success: true,
      prize: prize?.name || '谢谢参与',
      prizeAmount: prize?.amount || 0,
      remainingTimes: originalTimes - 1,
    });

  } catch (error) {
    console.error('抽奖失败:', error);
    return NextResponse.json(
      { error: '抽奖失败', message: error instanceof Error ? error.message : '未知错误' },
      { status: 500 }
    );
  }
}

// GET: 获取抽奖记录
export async function GET(request: NextRequest) {
  try {
    await ensureAllTables();
    const db = await getDb();
    const searchParams = request.nextUrl.searchParams;
    const userId = searchParams.get('userId');
    const limit = parseInt(searchParams.get('limit') || '10');

    if (!userId) {
      return NextResponse.json({ error: '缺少用户ID' }, { status: 400 });
    }

    // 获取抽奖记录
    const records = await db.execute(
      `SELECT prize, prize_amount, created_at
       FROM lottery_records
       WHERE user_id = ${userId}
       ORDER BY created_at DESC
       LIMIT ${limit}`
    );

    return NextResponse.json({
      records: records.rows.map((row: any) => ({
        prize: row.prize,
        prizeAmount: row.prize_amount,
        createdAt: row.created_at,
      })),
    });

  } catch (error) {
    console.error('获取抽奖记录失败:', error);
    return NextResponse.json(
      { error: '获取抽奖记录失败', message: error instanceof Error ? error.message : '未知错误' },
      { status: 500 }
    );
  }
}
