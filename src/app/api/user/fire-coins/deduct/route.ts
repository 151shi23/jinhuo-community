import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { users, pointHistories } from '@/storage/database/shared/schema';
import { eq, sql } from 'drizzle-orm';

/**
 * POST /api/user/fire-coins/deduct
 * 扣除用户的🔥币
 */
export async function POST(request: NextRequest) {
  try {
    const userId = request.headers.get('Authorization')?.replace('Bearer ', '');

    if (!userId) {
      return NextResponse.json({ success: false, error: '未登录' }, { status: 401 });
    }

    const body = await request.json();
    const { amount, reason } = body;

    if (typeof amount !== 'number' || amount <= 0) {
      return NextResponse.json({ success: false, error: '金额必须大于0' }, { status: 400 });
    }

    if (!reason || typeof reason !== 'string') {
      return NextResponse.json({ success: false, error: '请提供扣除原因' }, { status: 400 });
    }

    const db = await getDb();

    // 检查余额是否足够
    const userResult = await db.select({
      fireCoins: users.fireCoins,
    }).from(users).where(eq(users.id, parseInt(userId))).limit(1);

    if (userResult.length === 0) {
      return NextResponse.json({ success: false, error: '用户不存在' }, { status: 404 });
    }

    if ((userResult[0].fireCoins || 0) < amount) {
      return NextResponse.json({ success: false, error: '🔥币余额不足' }, { status: 400 });
    }

    // 扣除用户🔥币余额
    await db.update(users)
      .set({ fireCoins: sql`${users.fireCoins} - ${amount}` })
      .where(eq(users.id, parseInt(userId)));

    // 记录历史（负数表示支出）
    await db.insert(pointHistories).values({
      userId: parseInt(userId),
      points: -amount,
      type: 'spend', // 支出
      reason,
    });

    // 获取更新后的余额
    const updatedUserResult = await db.select({
      fireCoins: users.fireCoins,
    }).from(users).where(eq(users.id, parseInt(userId))).limit(1);

    return NextResponse.json({
      success: true,
      fireCoins: updatedUserResult[0].fireCoins || 0,
      amount,
      reason,
    });
  } catch (error) {
    console.error('扣除🔥币失败:', error);
    return NextResponse.json({ success: false, error: '扣除🔥币失败' }, { status: 500 });
  }
}
