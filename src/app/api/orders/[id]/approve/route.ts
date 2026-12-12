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

    const orderData = order.rows[0];
    if (orderData.status !== 'pending') {
      return NextResponse.json({ error: '订单已处理，无法再次审批' }, { status: 400 });
    }

    // 注意：库存在购买时已经扣减，审批通过时无需额外操作
    // 更新订单状态为已通过
    const escapedRemark = escapeSqlString(remark || '');
    await db.execute(`
      UPDATE orders
      SET status = 'approved', remark = '${escapedRemark}', processed_at = '${nowStr}'
      WHERE id = ${orderId}
    `);

    return NextResponse.json({ message: '订单审批通过' }, { status: 200 });
  } catch (error) {
    console.error('审批订单失败:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: '审批订单失败', details: errorMessage }, { status: 500 });
  }
}
