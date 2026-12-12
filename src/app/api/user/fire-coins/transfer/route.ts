import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { users, pointHistories } from '@/storage/database/shared/schema';
import { eq, sql } from 'drizzle-orm';

/**
 * POST /api/user/fire-coins/transfer
 * 转账🔥币给其他用户
 */
export async function POST(request: NextRequest) {
  try {
    const userId = request.headers.get('Authorization')?.replace('Bearer ', '');

    if (!userId) {
      return NextResponse.json({ success: false, error: '未登录' }, { status: 401 });
    }

    const body = await request.json();
    const { toUserId, amount, message } = body;

    if (!toUserId || typeof toUserId !== 'number') {
      return NextResponse.json({ success: false, error: '请指定收款用户ID' }, { status: 400 });
    }

    if (typeof amount !== 'number' || amount <= 0) {
      return NextResponse.json({ success: false, error: '转账金额必须大于0' }, { status: 400 });
    }

    if (parseInt(userId) === toUserId) {
      return NextResponse.json({ success: false, error: '不能给自己转账' }, { status: 400 });
    }

    // 计算手续费（向上取整）
    const fee = Math.ceil(amount);
    const totalDeduct = amount + fee;

    const db = await getDb();

    // 检查发送者余额
    const fromUserResult = await db.select({
      fireCoins: users.fireCoins,
    }).from(users).where(eq(users.id, parseInt(userId))).limit(1);

    if (fromUserResult.length === 0) {
      return NextResponse.json({ success: false, error: '用户不存在' }, { status: 404 });
    }

    if ((fromUserResult[0].fireCoins || 0) < totalDeduct) {
      return NextResponse.json(
        { success: false, error: `🔥币余额不足，转账${amount}🔥币需要扣除${totalDeduct}🔥币（含手续费${fee}🔥币）` },
        { status: 400 }
      );
    }

    // 检查收款用户是否存在
    const toUserResult = await db.select({
      id: users.id,
      fireCoins: users.fireCoins,
    }).from(users).where(eq(users.id, toUserId)).limit(1);

    if (toUserResult.length === 0) {
      return NextResponse.json({ success: false, error: '收款用户不存在' }, { status: 404 });
    }

    // 执行转账（使用事务）
    await db.transaction(async (tx) => {
      // 扣除发送者🔥币（包含手续费）
      await tx.update(users)
        .set({ fireCoins: sql`${users.fireCoins} - ${totalDeduct}` })
        .where(eq(users.id, parseInt(userId)));

      // 增加收款者🔥币（不包含手续费）
      await tx.update(users)
        .set({ fireCoins: sql`${users.fireCoins} + ${amount}` })
        .where(eq(users.id, toUserId));

      // 记录发送者历史（支出，包含手续费）
      await tx.insert(pointHistories).values({
        userId: parseInt(userId),
        points: -totalDeduct,
        type: 'spend', // 支出
        reason: `转账给用户${toUserId}${amount}🔥币（手续费${fee}🔥币）${message ? ` - ${message}` : ''}`,
      });

      // 记录收款者历史（收入）
      await tx.insert(pointHistories).values({
        userId: toUserId,
        points: amount,
        type: 'earn', // 收入
        reason: `收到用户${userId}的转账${amount}🔥币${message ? ` - ${message}` : ''}`,
      });
    });

    // 获取更新后的余额
    const updatedFromUserResult = await db.select({
      fireCoins: users.fireCoins,
    }).from(users).where(eq(users.id, parseInt(userId))).limit(1);

    return NextResponse.json({
      success: true,
      fireCoins: updatedFromUserResult[0].fireCoins || 0,
      amount,
      fee,
      totalDeduct,
      toUserId,
      message,
    });
  } catch (error) {
    console.error('转账🔥币失败:', error);
    return NextResponse.json({ success: false, error: '转账🔥币失败' }, { status: 500 });
  }
}
