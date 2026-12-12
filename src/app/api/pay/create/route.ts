export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { paymentOrders, users, pointHistories } from '@/storage/database/shared/schema';
import { eq } from 'drizzle-orm';
import { createSubmitPayment, generateOrderNo } from '@/lib/payment/yifut';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';

// 1元 = 10🔥币
const YUAN_TO_FIRECOINS = 10;

/**
 * POST /api/pay/create
 * 创建充值订单
 */
export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();

    const body = await request.json();
    const { userId, amount, payType = 'alipay' } = body;

    if (!userId) {
      return NextResponse.json({ error: '请先登录' }, { status: 401 });
    }

    // 验证金额
    const money = parseFloat(amount);
    if (isNaN(money) || money <= 0) {
      return NextResponse.json({ error: '充值金额无效' }, { status: 400 });
    }

    // 最低充值1元
    if (money < 1) {
      return NextResponse.json({ error: '最低充值1元' }, { status: 400 });
    }

    // 最高充值5000元
    if (money > 5000) {
      return NextResponse.json({ error: '单次充值不超过5000元' }, { status: 400 });
    }

    // 最多2位小数
    const moneyStr = money.toFixed(2);

    // 计算火币数量
    const fireCoins = Math.floor(money * YUAN_TO_FIRECOINS);

    // 验证支付方式（支持支付宝、微信支付）
    const validPayTypes = ['alipay', 'wxpay'];
    if (!validPayTypes.includes(payType)) {
      return NextResponse.json({ error: '不支持的支付方式' }, { status: 400 });
    }

    const db = await getDb();

    // 检查用户是否存在
    const userResult = await db.select({ id: users.id }).from(users).where(eq(users.id, userId)).limit(1);
    if (userResult.length === 0) {
      return NextResponse.json({ error: '用户不存在' }, { status: 404 });
    }

    // 生成订单号
    const orderNo = generateOrderNo();

    // 获取回调地址
    const domain = process.env.COZE_PROJECT_DOMAIN_DEFAULT || 'http://localhost:5000';
    const notifyUrl = `${domain.startsWith('http') ? domain : `https://${domain}`}/api/pay/notify`;
    const returnUrl = `${domain.startsWith('http') ? domain : `https://${domain}`}/fire-coins/recharge/result?orderNo=${orderNo}`;

    // 创建支付订单
    await db.insert(paymentOrders).values({
      orderNo,
      userId,
      amount: moneyStr,
      fireCoins,
      payType,
      status: 'pending',
    });

    // 调用易付通页面跳转支付
    const paymentResult = await createSubmitPayment({
      outTradeNo: orderNo,
      type: payType,
      name: `充值${fireCoins}🔥币`,
      money: moneyStr,
      notifyUrl,
      returnUrl,
      param: `userId:${userId}`,
    });

    return NextResponse.json({
      success: true,
      orderNo,
      fireCoins,
      money: moneyStr,
      payUrl: paymentResult.url,
      payParams: paymentResult.params,
    });
  } catch (error) {
    console.error('创建充值订单失败:', error);
    return NextResponse.json({ error: '创建充值订单失败' }, { status: 500 });
  }
}

/**
 * GET /api/pay/create
 * 查询订单状态
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const orderNo = searchParams.get('orderNo');

    if (!orderNo) {
      return NextResponse.json({ error: '缺少订单号' }, { status: 400 });
    }

    const db = await getDb();

    const orderResult = await db.select().from(paymentOrders).where(eq(paymentOrders.orderNo, orderNo)).limit(1);

    if (orderResult.length === 0) {
      return NextResponse.json({ error: '订单不存在' }, { status: 404 });
    }

    const order = orderResult[0];

    return NextResponse.json({
      success: true,
      order: {
        orderNo: order.orderNo,
        platformOrderNo: order.platformOrderNo,
        amount: order.amount,
        fireCoins: order.fireCoins,
        payType: order.payType,
        status: order.status,
        paidAt: order.paidAt,
        createdAt: order.createdAt,
      },
    });
  } catch (error) {
    console.error('查询订单失败:', error);
    return NextResponse.json({ error: '查询订单失败' }, { status: 500 });
  }
}
