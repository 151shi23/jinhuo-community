export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { paymentOrders, users, pointHistories } from '@/storage/database/shared/schema';
import { eq, sql } from 'drizzle-orm';
import { verifyNotify } from '@/lib/payment/yifut';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';

/**
 * GET /api/pay/notify
 * 易付通异步通知回调（GET方式）
 * 
 * 回调参数：pid, trade_no, out_trade_no, api_trade_no, type, 
 * trade_status, addtime, endtime, name, money, param, buyer, timestamp, sign, sign_type
 * 
 * 验签通过且 trade_status=TRADE_SUCCESS 时增加火币
 */
export async function GET(request: NextRequest) {
  try {
    await ensureAllTables();

    const { searchParams } = new URL(request.url);
    
    // 收集所有参数
    const params: Record<string, string> = {};
    searchParams.forEach((value, key) => {
      params[key] = value;
    });

    console.log('收到支付回调:', JSON.stringify(params));

    const outTradeNo = params.out_trade_no;
    const tradeNo = params.trade_no;
    const tradeStatus = params.trade_status;
    const money = params.money;

    if (!outTradeNo) {
      console.error('回调缺少商户订单号');
      return new NextResponse('fail', { status: 400 });
    }

    // 验签
    const isValid = await verifyNotify(params);
    if (!isValid) {
      console.error('回调验签失败:', outTradeNo);
      return new NextResponse('sign error', { status: 400 });
    }

    // 检查交易状态
    if (tradeStatus !== 'TRADE_SUCCESS') {
      console.log('交易未成功，状态:', tradeStatus);
      return new NextResponse('success');
    }

    const db = await getDb();

    // 查询订单
    const orderResult = await db.select().from(paymentOrders).where(eq(paymentOrders.orderNo, outTradeNo)).limit(1);

    if (orderResult.length === 0) {
      console.error('订单不存在:', outTradeNo);
      return new NextResponse('order not found', { status: 400 });
    }

    const order = orderResult[0];

    // 如果已处理，直接返回success
    if (order.status === 'paid') {
      console.log('订单已处理:', outTradeNo);
      return new NextResponse('success');
    }

    // 验证金额
    if (parseFloat(order.amount) !== parseFloat(money)) {
      console.error('金额不匹配:', order.amount, 'vs', money);
      return new NextResponse('amount mismatch', { status: 400 });
    }

    // 更新订单状态
    await db.update(paymentOrders)
      .set({
        platformOrderNo: tradeNo,
        status: 'paid',
        notifyData: JSON.stringify(params),
        paidAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
      .where(eq(paymentOrders.orderNo, outTradeNo));

    // 增加用户火币
    await db.update(users)
      .set({ fireCoins: sql`${users.fireCoins} + ${order.fireCoins}` })
      .where(eq(users.id, order.userId));

    // 记录火币历史
    await db.insert(pointHistories).values({
      userId: order.userId,
      points: order.fireCoins,
      type: 'earn',
      reason: `充值${order.fireCoins}🔥币（${order.amount}元）`,
    });

    console.log(`充值成功: 用户${order.userId}, +${order.fireCoins}🔥币, 订单${outTradeNo}`);

    return new NextResponse('success');
  } catch (error) {
    console.error('处理支付回调失败:', error);
    return new NextResponse('error', { status: 500 });
  }
}

/**
 * POST /api/pay/notify
 * 部分支付平台以POST方式回调
 */
export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();

    // 尝试解析 form-urlencoded 或 JSON
    const contentType = request.headers.get('content-type') || '';
    let params: Record<string, string> = {};

    if (contentType.includes('application/x-www-form-urlencoded')) {
      const formData = await request.formData();
      formData.forEach((value, key) => {
        params[key] = value.toString();
      });
    } else {
      // 可能是 GET 方式但用了 POST
      const { searchParams } = new URL(request.url);
      searchParams.forEach((value, key) => {
        params[key] = value;
      });
    }

    console.log('收到POST支付回调:', JSON.stringify(params));

    const outTradeNo = params.out_trade_no;
    const tradeNo = params.trade_no;
    const tradeStatus = params.trade_status;
    const money = params.money;

    if (!outTradeNo) {
      return new NextResponse('fail', { status: 400 });
    }

    // 验签
    const isValid = await verifyNotify(params);
    if (!isValid) {
      console.error('POST回调验签失败:', outTradeNo);
      return new NextResponse('sign error', { status: 400 });
    }

    if (tradeStatus !== 'TRADE_SUCCESS') {
      return new NextResponse('success');
    }

    const db = await getDb();

    const orderResult = await db.select().from(paymentOrders).where(eq(paymentOrders.orderNo, outTradeNo)).limit(1);

    if (orderResult.length === 0) {
      return new NextResponse('order not found', { status: 400 });
    }

    const order = orderResult[0];

    if (order.status === 'paid') {
      return new NextResponse('success');
    }

    if (parseFloat(order.amount) !== parseFloat(money)) {
      return new NextResponse('amount mismatch', { status: 400 });
    }

    await db.update(paymentOrders)
      .set({
        platformOrderNo: tradeNo,
        status: 'paid',
        notifyData: JSON.stringify(params),
        paidAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      })
      .where(eq(paymentOrders.orderNo, outTradeNo));

    await db.update(users)
      .set({ fireCoins: sql`${users.fireCoins} + ${order.fireCoins}` })
      .where(eq(users.id, order.userId));

    await db.insert(pointHistories).values({
      userId: order.userId,
      points: order.fireCoins,
      type: 'earn',
      reason: `充值${order.fireCoins}🔥币（${order.amount}元）`,
    });

    console.log(`POST充值成功: 用户${order.userId}, +${order.fireCoins}🔥币, 订单${outTradeNo}`);

    return new NextResponse('success');
  } catch (error) {
    console.error('处理POST支付回调失败:', error);
    return new NextResponse('error', { status: 500 });
  }
}
