export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { users, pointHistories } from '@/storage/database/shared/schema';
import { eq, sql } from 'drizzle-orm';

/**
 * GET /api/user/fire-coins
 * 获取用户的🔥币余额和历史记录
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const userIdParam = searchParams.get('userId');
    const authHeader = request.headers.get('Authorization')?.replace('Bearer ', '');
    
    const userId = userIdParam || authHeader;

    if (!userId) {
      return NextResponse.json({ success: false, error: '未登录' }, { status: 401 });
    }

    const db = await getDb();

    // 获取用户信息
    const userResult = await db.select({
      fireCoins: users.fireCoins,
      contributionPoints: users.contributionPoints,
    }).from(users).where(eq(users.id, parseInt(userId))).limit(1);

    if (userResult.length === 0) {
      return NextResponse.json({ success: false, error: '用户不存在' }, { status: 404 });
    }

    // 获取🔥币历史记录（最近50条）
    const historyResult = await db.select({
      id: pointHistories.id,
      points: pointHistories.points,
      type: pointHistories.type,
      reason: pointHistories.reason,
      createdAt: pointHistories.createdAt,
    }).from(pointHistories)
      .where(eq(pointHistories.userId, parseInt(userId)))
      .orderBy(pointHistories.createdAt)
      .limit(50);

    return NextResponse.json({
      success: true,
      fireCoins: userResult[0].fireCoins || 0,
      contributionPoints: userResult[0].contributionPoints || 0,
      history: historyResult,
    });
  } catch (error) {
    console.error('获取🔥币信息失败:', error);
    return NextResponse.json({ success: false, error: '获取🔥币信息失败' }, { status: 500 });
  }
}

/**
 * POST /api/user/fire-coins/add
 * 增加用户的🔥币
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
      return NextResponse.json({ success: false, error: '请提供获取原因' }, { status: 400 });
    }

    const db = await getDb();

    // 更新用户🔥币余额
    await db.update(users)
      .set({ fireCoins: sql`${users.fireCoins} + ${amount}` })
      .where(eq(users.id, parseInt(userId)));

    // 记录历史
    await db.insert(pointHistories).values({
      userId: parseInt(userId),
      points: amount,
      type: 'earn', // 赚取
      reason,
    });

    // 获取更新后的余额
    const userResult = await db.select({
      fireCoins: users.fireCoins,
    }).from(users).where(eq(users.id, parseInt(userId))).limit(1);

    return NextResponse.json({
      success: true,
      fireCoins: userResult[0].fireCoins || 0,
      amount,
      reason,
    });
  } catch (error) {
    console.error('增加🔥币失败:', error);
    return NextResponse.json({ success: false, error: '增加🔥币失败' }, { status: 500 });
  }
}
