export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureChannelProTables } from '@/lib/db-channel-pro';

/**
 * GET /api/channel-pro/[id]/shop/orders
 * 获取订单列表
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureChannelProTables();
    const db = await getDb();
    const { id } = await params;
    const channelId = parseInt(id);
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const status = searchParams.get('status'); // pending / completed / refunded
    const page = parseInt(searchParams.get('page') || '1');
    const limit = 20;
    const offset = (page - 1) * limit;

    if (!userId) {
      return NextResponse.json({ success: false, error: '缺少用户ID' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);

    // 验证权限
    const channelResult = await db.execute(`
      SELECT owner_id FROM channel_pro WHERE id = ${channelId}
    `);
    const channel = channelResult.rows[0] as any;

    if (!channel) {
      return NextResponse.json({ success: false, error: '频道不存在' }, { status: 404 });
    }

    const isAdminResult = await db.execute(`
      SELECT id FROM channel_pro_admins 
      WHERE channel_id = ${channelId} AND user_id = ${userIdInt}
    `);
    const isOwner = Number(channel.owner_id) === userIdInt;
    const isAdmin = isAdminResult.rows.length > 0;

    if (!isOwner && !isAdmin) {
      return NextResponse.json({ success: false, error: '无权限查看订单' }, { status: 403 });
    }

    // 构建查询条件
    let whereClause = `WHERE p.channel_id = ${channelId}`;
    if (status) {
      whereClause += ` AND o.status = '${status}'`;
    }

    // 获取订单列表
    const ordersResult = await db.execute(`
      SELECT 
        o.id,
        o.product_id,
        p.name as product_name,
        p.type as product_type,
        o.buyer_id,
        u.username as buyer_name,
        o.price,
        o.fee_amount,
        o.status,
        o.created_at,
        o.completed_at
      FROM channel_pro_shop_orders o
      LEFT JOIN channel_pro_shop_products p ON o.product_id = p.id
      LEFT JOIN users u ON o.buyer_id = u.id
      ${whereClause}
      ORDER BY o.created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `);

    // 获取总数
    const countResult = await db.execute(`
      SELECT COUNT(*) as total
      FROM channel_pro_shop_orders o
      LEFT JOIN channel_pro_shop_products p ON o.product_id = p.id
      ${whereClause}
    `);
    const total = parseInt((countResult.rows[0] as any)?.total) || 0;

    // 获取统计数据
    const statsResult = await db.execute(`
      SELECT 
        COUNT(*) as total_orders,
        COALESCE(SUM(CASE WHEN o.status = 'completed' THEN o.price ELSE 0 END), 0) as total_revenue,
        COALESCE(SUM(CASE WHEN o.status = 'completed' THEN o.fee_amount ELSE 0 END), 0) as total_fees,
        COUNT(CASE WHEN o.status = 'pending' THEN 1 END) as pending_count
      FROM channel_pro_shop_orders o
      LEFT JOIN channel_pro_shop_products p ON o.product_id = p.id
      WHERE p.channel_id = ${channelId}
    `);
    const stats = statsResult.rows[0] as any;

    return NextResponse.json({
      success: true,
      orders: ordersResult.rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      },
      stats: {
        totalOrders: parseInt(stats?.total_orders) || 0,
        totalRevenue: parseInt(stats?.total_revenue) || 0,
        totalFees: parseInt(stats?.total_fees) || 0,
        pendingCount: parseInt(stats?.pending_count) || 0
      }
    });
  } catch (error) {
    console.error('获取订单失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * POST /api/channel-pro/[id]/shop/orders
 * 处理订单（退款等）
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureChannelProTables();
    const db = await getDb();
    const { id } = await params;
    const channelId = parseInt(id);
    const body = await request.json();
    const { userId, orderId, action } = body; // action: refund

    if (!userId || !orderId || !action) {
      return NextResponse.json({ success: false, error: '缺少参数' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);
    const orderIdInt = parseInt(orderId);

    // 验证权限
    const channelResult = await db.execute(`
      SELECT owner_id FROM channel_pro WHERE id = ${channelId}
    `);
    const channel = channelResult.rows[0] as any;

    if (!channel) {
      return NextResponse.json({ success: false, error: '频道不存在' }, { status: 404 });
    }

    const isAdminResult = await db.execute(`
      SELECT id FROM channel_pro_admins 
      WHERE channel_id = ${channelId} AND user_id = ${userIdInt}
    `);
    const isOwner = Number(channel.owner_id) === userIdInt;
    const isAdmin = isAdminResult.rows.length > 0;

    if (!isOwner && !isAdmin) {
      return NextResponse.json({ success: false, error: '无权限处理订单' }, { status: 403 });
    }

    // 获取订单信息
    const orderResult = await db.execute(`
      SELECT 
        o.id, o.product_id, o.buyer_id, o.price, o.fee_amount, o.status, o.stock_type, o.stock_id,
        p.name as product_name, p.type as product_type, p.channel_id
      FROM channel_pro_shop_orders o
      LEFT JOIN channel_pro_shop_products p ON o.product_id = p.id
      WHERE o.id = ${orderIdInt} AND p.channel_id = ${channelId}
    `);
    const order = orderResult.rows[0] as any;

    if (!order) {
      return NextResponse.json({ success: false, error: '订单不存在' }, { status: 404 });
    }

    if (action === 'refund') {
      if (order.status !== 'completed') {
        return NextResponse.json({ success: false, error: '只能退款已完成的订单' }, { status: 400 });
      }

      // 退款给买家
      await db.execute(`
        UPDATE users SET fire_coins = fire_coins + ${order.price} WHERE id = ${order.buyer_id}
      `);

      // 退回库存（如果未使用）
      if (order.stock_type === 'card_key' && order.stock_id) {
        await db.execute(`
          UPDATE channel_pro_product_keys 
          SET is_sold = false, sold_to = NULL, sold_at = NULL
          WHERE id = ${order.stock_id}
        `);
      } else if (order.stock_type === 'image' && order.stock_id) {
        await db.execute(`
          UPDATE channel_pro_product_images 
          SET is_sold = false, sold_to = NULL, sold_at = NULL
          WHERE id = ${order.stock_id}
        `);
      } else if (order.stock_type === 'link' && order.stock_id) {
        await db.execute(`
          UPDATE channel_pro_product_links 
          SET is_sold = false, sold_to = NULL, sold_at = NULL
          WHERE id = ${order.stock_id}
        `);
      }

      // 更新订单状态
      await db.execute(`
        UPDATE channel_pro_shop_orders 
        SET status = 'refunded', updated_at = NOW()
        WHERE id = ${orderIdInt}
      `);

      // 更新商品库存
      await db.execute(`
        UPDATE channel_pro_shop_products 
        SET stock = stock + 1, updated_at = NOW()
        WHERE id = ${order.product_id}
      `);

      return NextResponse.json({ success: true, message: '退款成功' });
    }

    return NextResponse.json({ success: false, error: '未知操作' }, { status: 400 });
  } catch (error) {
    console.error('处理订单失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
