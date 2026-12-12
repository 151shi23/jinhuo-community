import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { users, pointHistories } from '@/storage/database/shared/schema';
import { eq, sql } from 'drizzle-orm';

/**
 * POST /api/user/fire-coins/exchange-to-points
 * 🔥币兑换贡献点（1🔥币 = 8贡献点，有20%损耗）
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

    // 1🔥币 = 8贡献点（有20%损耗）
    const pointsGained = Math.floor(amount * 8);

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

    // 检查🔥币是否足够
    if ((fireCoins || 0) < amount) {
      return NextResponse.json(
        {
          success: false,
          error: `🔥币不足，需要${amount}🔥币，当前仅有${fireCoins || 0}🔥币`
        },
        { status: 400 }
      );
    }

    // 执行兑换：扣除🔥币，增加贡献点
    await db.update(users)
      .set({
        fireCoins: sql`${users.fireCoins} - ${amount}`,
        contributionPoints: sql`${users.contributionPoints} + ${pointsGained}`,
      })
      .where(eq(users.id, parseInt(userId)));

    // 记录🔥币扣除历史
    await db.insert(pointHistories).values({
      userId: parseInt(userId),
      points: -amount,
      type: 'spend',
      reason: `兑换${pointsGained}贡献点（损耗${amount - Math.floor(amount * 0.8)}🔥币）`,
    });

    // 记录贡献点增加历史
    await db.insert(pointHistories).values({
      userId: parseInt(userId),
      points: pointsGained,
      type: 'earn',
      reason: `🔥币兑换获得（消耗${amount}🔥币）`,
    });

    // 获取更新后的余额
    const updatedUser = await db.select({
      contributionPoints: users.contributionPoints,
      fireCoins: users.fireCoins,
    }).from(users).where(eq(users.id, parseInt(userId))).limit(1);

    return NextResponse.json({
      success: true,
      message: `成功兑换${pointsGained}贡献点，消耗${amount}🔥币`,
      contributionPoints: updatedUser[0].contributionPoints,
      fireCoins: updatedUser[0].fireCoins,
      pointsGained,
      fireCoinsSpent: amount,
    });
  } catch (error) {
    console.error('🔥币兑换贡献点失败:', error);
    return NextResponse.json({ success: false, error: '兑换失败' }, { status: 500 });
  }
}
