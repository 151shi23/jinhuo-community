export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureChannelProTables } from '@/lib/db-channel-pro';

/**
 * GET /api/channel-pro/[id]/shop/stats
 * 获取频道商店收益统计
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
    const period = searchParams.get('period') || 'all'; // today / week / month / all

    if (!userId) {
      return NextResponse.json({ success: false, error: '缺少用户ID' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);

    // 验证权限
    const channelResult = await db.execute(`
      SELECT owner_id, version FROM channel_pro WHERE id = ${channelId}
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
      return NextResponse.json({ success: false, error: '无权限查看统计' }, { status: 403 });
    }

    // 构建时间条件
    let timeCondition = '';
    switch (period) {
      case 'today':
        timeCondition = "AND DATE(o.created_at) = CURRENT_DATE";
        break;
      case 'week':
        timeCondition = "AND o.created_at >= CURRENT_DATE - INTERVAL '7 days'";
        break;
      case 'month':
        timeCondition = "AND o.created_at >= CURRENT_DATE - INTERVAL '30 days'";
        break;
      default:
        timeCondition = '';
    }

    // 获取订单统计
    const orderStatsResult = await db.execute(`
      SELECT 
        COUNT(*) as total_orders,
        COALESCE(SUM(CASE WHEN o.status = 'completed' THEN o.price ELSE 0 END), 0) as total_revenue,
        COALESCE(SUM(CASE WHEN o.status = 'completed' THEN o.fee_amount ELSE 0 END), 0) as total_fee_amount,
        COUNT(CASE WHEN o.status = 'completed' THEN 1 END) as completed_orders,
        COUNT(CASE WHEN o.status = 'pending' THEN 1 END) as pending_orders,
        COUNT(CASE WHEN o.status = 'refunded' THEN 1 END) as refunded_orders
      FROM channel_pro_shop_orders o
      LEFT JOIN channel_pro_shop_products p ON o.product_id = p.id
      WHERE p.channel_id = ${channelId} ${timeCondition}
    `);
    const orderStats = orderStatsResult.rows[0] as any;

    // 获取商品统计
    const productStatsResult = await db.execute(`
      SELECT 
        COUNT(*) as total_products,
        COUNT(CASE WHEN is_active = true THEN 1 END) as active_products,
        COALESCE(SUM(stock), 0) as total_stock
      FROM channel_pro_shop_products
      WHERE channel_id = ${channelId}
    `);
    const productStats = productStatsResult.rows[0] as any;

    // 获取热销商品
    const hotProductsResult = await db.execute(`
      SELECT 
        p.id,
        p.name,
        p.price,
        p.type,
        COUNT(o.id) as sales_count,
        COALESCE(SUM(CASE WHEN o.status = 'completed' THEN o.price ELSE 0 END), 0) as revenue
      FROM channel_pro_shop_products p
      LEFT JOIN channel_pro_shop_orders o ON p.id = o.product_id ${timeCondition.replace('o.created_at', 'o.created_at')}
      WHERE p.channel_id = ${channelId} AND p.is_active = true
      GROUP BY p.id, p.name, p.price, p.type
      ORDER BY sales_count DESC
      LIMIT 5
    `);

    // 获取每日销售趋势（最近7天）
    const dailyTrendResult = await db.execute(`
      SELECT 
        DATE(o.created_at) as date,
        COUNT(*) as order_count,
        COALESCE(SUM(CASE WHEN o.status = 'completed' THEN o.price ELSE 0 END), 0) as revenue
      FROM channel_pro_shop_orders o
      LEFT JOIN channel_pro_shop_products p ON o.product_id = p.id
      WHERE p.channel_id = ${channelId} 
        AND o.created_at >= CURRENT_DATE - INTERVAL '7 days'
      GROUP BY DATE(o.created_at)
      ORDER BY date DESC
    `);

    return NextResponse.json({
      success: true,
      version: channel.version,
      orderStats: {
        totalOrders: parseInt(orderStats?.total_orders) || 0,
        totalRevenue: parseInt(orderStats?.total_revenue) || 0,
        totalPlatformFee: parseInt(orderStats?.total_fee_amount) || 0,
        completedOrders: parseInt(orderStats?.completed_orders) || 0,
        pendingOrders: parseInt(orderStats?.pending_orders) || 0,
        refundedOrders: parseInt(orderStats?.refunded_orders) || 0
      },
      productStats: {
        totalProducts: parseInt(productStats?.total_products) || 0,
        activeProducts: parseInt(productStats?.active_products) || 0,
        totalStock: parseInt(productStats?.total_stock) || 0
      },
      hotProducts: hotProductsResult.rows,
      dailyTrend: dailyTrendResult.rows
    });
  } catch (error) {
    console.error('获取统计失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
