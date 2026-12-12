export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureNewYearFlipTables } from '@/app/api/lib/ensure-new-year-flip-tables';
import { ACTIVITY_CONFIG } from '@/lib/new-year-flip';

// 查询翻牌活动数据
export async function GET(request: NextRequest) {
  try {
    // 确保表存在
    await ensureNewYearFlipTables();

    const searchParams = request.nextUrl.searchParams;
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json({ error: '用户ID不能为空' }, { status: 400 });
    }

    const db = await getDb();
    const now = new Date();
    const today = now.toISOString().split('T')[0];

    // 获取用户信息
    const userResult = await db.execute(`
      SELECT id, email, contribution_points, fire_coins
      FROM users
      WHERE id = ${userId}
    `);

    if (userResult.rows.length === 0) {
      return NextResponse.json({ error: '用户不存在' }, { status: 404 });
    }

    const userRow = userResult.rows[0];

    const user = {
      id: userRow.id,
      email: userRow.email,
      contributionPoints: Number(userRow.contribution_points || 0),
      fireCoins: Number(userRow.fire_coins || 0)
    };

    // 检查用户今天已翻牌次数
    const todayFlipResult = await db.execute(`
      SELECT COUNT(*) as count
      FROM new_year_flip_records
      WHERE user_id = ${userId}
        AND DATE(created_at) = '${today}'
    `);
    const todayFlipCount = parseInt(String(todayFlipResult.rows[0].count));

    // 检查用户总翻牌次数
    const totalFlipResult = await db.execute(`
      SELECT COUNT(*) as count
      FROM new_year_flip_records
      WHERE user_id = ${userId}
    `);
    const totalFlipCount = parseInt(String(totalFlipResult.rows[0].count));

    // 计算剩余翻牌次数
    const remainingTodayFlips = Math.max(0, ACTIVITY_CONFIG.MAX_FLIPS_PER_DAY - todayFlipCount);
    const remainingTotalFlips = Math.max(0, ACTIVITY_CONFIG.MAX_TOTAL_FLIPS - totalFlipCount);

    // 计算刷新倒计时
    let nextRefreshTime = null;
    if (remainingTodayFlips === 0 && remainingTotalFlips > 0) {
      const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
      nextRefreshTime = tomorrow.toISOString();
    }

    // 获取用户的翻牌记录
    const flipRecordsResult = await db.execute(`
      SELECT cost, reward_type, reward_value, reward_name, created_at
      FROM new_year_flip_records
      WHERE user_id = ${userId}
      ORDER BY created_at DESC
      LIMIT ${ACTIVITY_CONFIG.MAX_TOTAL_FLIPS}
    `);

    const flipRecords = flipRecordsResult.rows.map((row: any) => ({
      cost: row.cost,
      rewardType: row.reward_type,
      rewardValue: parseFloat(row.reward_value),
      rewardName: row.reward_name,
      createdAt: row.created_at
    }));

    // 获取用户现金中奖记录
    const cashWinnersResult = await db.execute(`
      SELECT amount, win_id, created_at
      FROM new_year_cash_winners
      WHERE user_id = ${userId}
      ORDER BY created_at DESC
    `);

    const userCashWinners = cashWinnersResult.rows.map((row: any) => ({
      amount: parseFloat(row.amount),
      winId: row.win_id,
      createdAt: row.created_at
    }));

    const userTotalCash = userCashWinners.reduce((sum: number, winner: any) => sum + winner.amount, 0);

    // 获取用户是否已获得主题
    const themeWinnerResult = await db.execute(`
      SELECT id
      FROM new_year_theme_winners
      WHERE user_id = ${userId}
      LIMIT 1
    `);
    const hasTheme = themeWinnerResult.rows.length > 0;

    // 获取活动总览信息
    // 剩余现金池
    const cashPoolResult = await db.execute(`
      SELECT COALESCE(SUM(amount), 0) as total
      FROM new_year_cash_winners
    `);
    const totalCashDistributed = Number(cashPoolResult.rows[0].total);
    const remainingCashPool = ACTIVITY_CONFIG.MAX_TOTAL_CASH_POOL - totalCashDistributed;

    // 主题名额
    const themeWinnersResult = await db.execute(`
      SELECT COUNT(*) as count
      FROM new_year_theme_winners
    `);
    const themeWinnersCount = parseInt(String(themeWinnersResult.rows[0].count));
    const remainingThemeSlots = ACTIVITY_CONFIG.THEME_WINNERS_COUNT - themeWinnersCount;

    // 所有现金中奖者
    const allCashWinnersResult = await db.execute(`
      SELECT w.user_id, w.user_email, w.amount, w.win_id, w.created_at, u.email as user_email
      FROM new_year_cash_winners w
      LEFT JOIN users u ON w.user_id = u.id
      ORDER BY w.created_at DESC
      LIMIT 20
    `);

    const allCashWinners = allCashWinnersResult.rows.map((row: any) => ({
      userId: row.user_id,
      userEmail: row.user_email || row.user_email,
      amount: Number(row.amount),
      winId: row.win_id,
      createdAt: row.created_at
    }));

    return NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        contributionPoints: user.contributionPoints,
        fireCoins: user.fireCoins
      },
      activity: {
        maxFlipsPerDay: ACTIVITY_CONFIG.MAX_FLIPS_PER_DAY,
        maxTotalFlips: ACTIVITY_CONFIG.MAX_TOTAL_FLIPS,
        todayFlipCount,
        totalFlipCount,
        remainingTodayFlips,
        remainingTotalFlips,
        nextRefreshTime,
        isFinished: remainingTotalFlips === 0
      },
      flipRecords,
      userCashWinners,
      userTotalCash,
      hasTheme,
      overview: {
        remainingCashPool,
        totalCashDistributed,
        remainingThemeSlots,
        themeWinnersCount
      },
      allCashWinners
    }, { status: 200 });

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      { error: '查询翻牌数据失败', details: errorMessage },
      { status: 500 }
    );
  }
}
