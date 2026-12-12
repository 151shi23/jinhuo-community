export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../lib/ensure-tables';
import { sendOrderApprovalNotification } from '../lib/email-sender';
import { checkStoreEnabled } from '../lib/system-config';
import { guardFeature } from '@/lib/aegis/punish';

// 转义 SQL 字符串中的单引号
function escapeSqlString(str: string): string {
  return str.replace(/'/g, "''");
}

export async function POST(request: NextRequest) {
  try {
    // 确保所有表存在
    await ensureAllTables();

    // 检查商店功能是否开启
    const storeCheck = await checkStoreEnabled();
    if (!storeCheck.enabled) {
      return NextResponse.json(
        { error: storeCheck.error || '商店功能暂时不可用' },
        { status: 503 }
      );
    }

    const { userId, productId, productName, productPrice, pointsUsed } = await request.json();

    if (!userId || !productId || !productName || !productPrice || !pointsUsed) {
      return NextResponse.json({ error: '缺少必要参数' }, { status: 400 });
    }

    // AEGIS 处罚检查：商店购买限制
    const aegisBuyDenial = await guardFeature(Number(userId), 'purchase');
    if (aegisBuyDenial) return aegisBuyDenial;

    const db = await getDb();
    const now = new Date();
    const nowStr = now.toISOString();

    // 检查用户贡献点是否足够
    const userResult = await db.execute(
      `SELECT contribution_points, email FROM users WHERE id = ${userId}`
    );

    if (!userResult || userResult.rows.length === 0) {
      return NextResponse.json({ error: '用户不存在' }, { status: 404 });
    }

    const contributionPoints = userResult.rows[0]?.contribution_points;
    const userPoints = parseInt(contributionPoints ? String(contributionPoints) : '0');
    if (userPoints < pointsUsed) {
      return NextResponse.json({ error: '贡献点不足' }, { status: 400 });
    }

    // 检查商品库存是否足够
    const product = await db.execute(
      `SELECT stock FROM products WHERE id = ${productId}`
    );

    if (!product || product.rows.length === 0) {
      return NextResponse.json({ error: '商品不存在' }, { status: 404 });
    }

    const productStock = parseInt((product.rows[0]?.stock as string) || '0');
    if (productStock <= 0) {
      return NextResponse.json({ error: '商品库存不足' }, { status: 400 });
    }

    // 扣减库存
    await db.execute(
      `UPDATE products SET stock = stock - 1, updated_at = '${nowStr}' WHERE id = ${productId}`
    );

    // 扣除贡献点
    await db.execute(
      `UPDATE users SET contribution_points = contribution_points - ${pointsUsed}, updated_at = '${nowStr}' WHERE id = ${userId}`
    );

    // 创建订单
    const escapedProductName = escapeSqlString(productName);
    const orderResult = await db.execute(`
      INSERT INTO orders (user_id, product_id, product_name, product_price, points_used, status, created_at)
      VALUES (${userId}, ${productId}, '${escapedProductName}', ${productPrice}, ${pointsUsed}, 'pending', '${nowStr}')
      RETURNING id
    `);

    const orderId = orderResult.rows[0]?.id as number;

    // 记录贡献点历史（消费）
    await db.execute(`
      INSERT INTO point_histories (user_id, points, type, reason, created_at)
      VALUES (${userId}, ${pointsUsed}, 'spend', '购买商品: ${escapedProductName}', '${nowStr}')
    `);

    // 发送邮件通知给开启订单通知的管理员
    try {
      const notificationResult = await db.execute(`
        SELECT email FROM admin_notification_settings
        WHERE order_notifications = true
      `);

      const notifiedAdmins = notificationResult.rows || [];
      if (notifiedAdmins.length > 0 && orderId) {
        const toEmails = notifiedAdmins.map((r: any) => r.email);
        await sendOrderApprovalNotification({
          to: toEmails,
          orderId: orderId,
          userEmail: (userResult.rows[0]?.email as string) || '',
          productName,
          pointsUsed,
        });
      }
    } catch (emailError) {
      console.error('发送订单通知邮件失败:', emailError);
      // 不影响订单创建，仅记录错误
    }

    return NextResponse.json({ message: '订单创建成功，等待管理员审批' }, { status: 201 });
  } catch (error) {
    console.error('创建订单失败:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: '创建订单失败', details: errorMessage }, { status: 500 });
  }
}

export async function GET(request: NextRequest) {
  try {
    // 确保所有表存在
    await ensureAllTables();

    const searchParams = request.nextUrl.searchParams;
    const status = searchParams.get('status');
    const userId = searchParams.get('userId');

    const db = await getDb();

    let query = `
      SELECT o.*, u.email as user_email
      FROM orders o
      LEFT JOIN users u ON o.user_id = u.id
    `;

    const conditions = [];
    if (status) {
      conditions.push(`o.status = '${status}'`);
    }
    if (userId) {
      conditions.push(`o.user_id = ${userId}`);
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    query += ' ORDER BY o.created_at DESC';

    const result = await db.execute(query);

    return NextResponse.json({ orders: result.rows }, { status: 200 });
  } catch (error) {
    console.error('获取订单列表失败:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: '获取订单列表失败', details: errorMessage }, { status: 500 });
  }
}
