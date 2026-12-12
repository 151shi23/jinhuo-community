import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { users, pointHistories } from '@/storage/database/shared/schema';
import { eq, sql } from 'drizzle-orm';

/**
 * POST /api/user/fire-coins/exchange
 * 用贡献点兑换🔥币（10贡献点 = 1🔥币）
 */
export async function POST(request: NextRequest) {
  try {
    const userId = request.headers.get('Authorization')?.replace('Bearer ', '');

    if (!userId) {
      return NextResponse.json({ success: false, error: '未登录' }, { status: 401 });
    }

    const body = await request.json();
    const { amount } = body;

    // 验证参数
    if (typeof amount !== 'number' || amount <= 0 || !Number.isInteger(amount)) {
      return NextResponse.json(
        { success: false, error: '兑换数量必须是正整数' },
        { status: 400 }
      );
    }

    const pointsNeeded = amount * 10; // 10贡献点 = 1🔥币

    const db = await getDb();

    // 获取用户信息
    const userResult = await db.select({
      contributionPoints: users.contributionPoints,
      fireCoins: users.fireCoins,
    }).from(users).where(eq(users.id, parseInt(userId))).limit(1);

    if (userResult.length === 0) {
      return NextResponse.json({ success: false, error: '用户不存在' }, { status: 404 });
    }

    const { contributionPoints, fireCoins } = userResult[0];

    // 检查贡献点是否足够
    if ((contributionPoints || 0) < pointsNeeded) {
      return NextResponse.json(
        {
          success: false,
          error: `贡献点不足，需要${pointsNeeded}贡献点，当前仅有${contributionPoints || 0}贡献点`
        },
        { status: 400 }
      );
    }

    // 执行兑换：扣除贡献点，增加🔥币
    await db.update(users)
      .set({
        contributionPoints: sql`${users.contributionPoints} - ${pointsNeeded}`,
        fireCoins: sql`${users.fireCoins} + ${amount}`,
      })
      .where(eq(users.id, parseInt(userId)));

    // 记录贡献点扣除历史
    await db.insert(pointHistories).values({
      userId: parseInt(userId),
      points: -pointsNeeded,
      type: 'spend',
      reason: `兑换${amount}🔥币`,
    });

    // 记录🔥币增加历史
    await db.insert(pointHistories).values({
      userId: parseInt(userId),
      points: amount,
      type: 'earn',
      reason: `兑换获得（使用${pointsNeeded}贡献点）`,
    });

    // 获取更新后的余额
    const updatedUser = await db.select({
      contributionPoints: users.contributionPoints,
      fireCoins: users.fireCoins,
    }).from(users).where(eq(users.id, parseInt(userId))).limit(1);

    return NextResponse.json({
      success: true,
      message: `成功兑换${amount}🔥币，消耗${pointsNeeded}贡献点`,
      contributionPoints: updatedUser[0].contributionPoints,
      fireCoins: updatedUser[0].fireCoins,
      amount,
    });
  } catch (error) {
    console.error('兑换🔥币失败:', error);
    return NextResponse.json({ success: false, error: '兑换🔥币失败' }, { status: 500 });
  }
}
