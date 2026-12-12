import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../../lib/ensure-tables';

// 转义 SQL 字符串中的单引号
function escapeSqlString(str: string): string {
  return str.replace(/'/g, "''");
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    // 确保所有表存在
    await ensureAllTables();

    const { id: orderId } = await params;
    const { remark } = await request.json();

    const db = await getDb();
    const now = new Date();
    const nowStr = now.toISOString();

    // 检查订单是否存在
    const order = await db.execute(
      `SELECT * FROM orders WHERE id = ${orderId}`
    );

    if (!order || order.rows.length === 0) {
      return NextResponse.json({ error: '订单不存在' }, { status: 404 });
    }

    const orderData = order.rows[0] as any;
    if (orderData.status !== 'pending') {
      return NextResponse.json({ error: '订单已处理，无法再次操作' }, { status: 400 });
    }

    // 更新订单状态为已拒绝
    const escapedRemark = escapeSqlString(remark || '');
    await db.execute(`
      UPDATE orders
      SET status = 'rejected', remark = '${escapedRemark}', processed_at = '${nowStr}'
      WHERE id = ${orderId}
    `);

    // 恢复商品库存
    await db.execute(
      `UPDATE products SET stock = stock + 1, updated_at = '${nowStr}' WHERE id = ${orderData.product_id}`
    );

    // 退回贡献点
    await db.execute(`
      UPDATE users
      SET contribution_points = contribution_points + ${orderData.points_used}, updated_at = '${nowStr}'
      WHERE id = ${orderData.user_id}
    `);

    // 记录贡献点历史（退回）
    const escapedProductName = escapeSqlString(orderData.product_name as string);
    await db.execute(`
      INSERT INTO point_histories (user_id, points, type, reason, created_at)
      VALUES (${orderData.user_id}, ${orderData.points_used}, 'earn', '订单拒绝退回: ${escapedProductName}', '${nowStr}')
    `);

    return NextResponse.json({ message: '订单已拒绝，贡献点已退回，库存已恢复' }, { status: 200 });
  } catch (error) {
    console.error('拒绝订单失败:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: '拒绝订单失败', details: errorMessage }, { status: 500 });
  }
}
