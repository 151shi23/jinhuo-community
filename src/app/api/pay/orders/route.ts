export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { paymentOrders } from '@/storage/database/shared/schema';
import { eq, desc } from 'drizzle-orm';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';

/**
 * GET /api/pay/orders
 * 查询用户充值订单列表
 */
export async function GET(request: NextRequest) {
  try {
    await ensureAllTables();

    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const limit = parseInt(searchParams.get('limit') || '20');

    if (!userId) {
      return NextResponse.json({ error: '请先登录' }, { status: 401 });
    }

    const db = await getDb();

    const orders = await db.select()
      .from(paymentOrders)
      .where(eq(paymentOrders.userId, parseInt(userId)))
      .orderBy(desc(paymentOrders.createdAt))
      .limit(Math.min(limit, 50));

    return NextResponse.json({
      success: true,
      orders: orders.map(o => ({
        orderNo: o.orderNo,
        amount: o.amount,
        fireCoins: o.fireCoins,
        payType: o.payType,
        status: o.status,
        paidAt: o.paidAt,
        createdAt: o.createdAt,
      })),
    });
  } catch (error) {
    console.error('查询充值订单失败:', error);
    return NextResponse.json({ error: '查询充值订单失败' }, { status: 500 });
  }
}
