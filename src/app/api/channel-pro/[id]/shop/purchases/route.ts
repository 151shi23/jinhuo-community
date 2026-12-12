export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureChannelProTables } from '@/lib/db-channel-pro';

/**
 * GET /api/channel-pro/[id]/shop/purchases
 * 获取用户在该频道的购买记录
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
    const page = parseInt(searchParams.get('page') || '1');
    const limit = 20;
    const offset = (page - 1) * limit;

    if (!userId) {
      return NextResponse.json({ success: false, error: '缺少用户ID' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);

    // 获取用户购买记录
    const ordersResult = await db.execute(`
      SELECT 
        o.id,
        o.product_id,
        p.name as product_name,
        p.type as product_type,
        p.cover_image,
        o.price,
        o.status,
        o.delivered_content,
        o.created_at
      FROM channel_pro_shop_orders o
      LEFT JOIN channel_pro_shop_products p ON o.product_id = p.id
      WHERE o.channel_id = ${channelId} AND o.buyer_id = ${userIdInt}
      ORDER BY o.created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `);

    // 获取总数
    const countResult = await db.execute(`
      SELECT COUNT(*) as total
      FROM channel_pro_shop_orders
      WHERE channel_id = ${channelId} AND buyer_id = ${userIdInt}
    `);
    const total = parseInt((countResult.rows[0] as any)?.total) || 0;

    // 解析购买内容
    const purchases = ordersResult.rows.map((order: any) => {
      let content = null;
      
      if (order.delivered_content && order.status === 'completed') {
        // delivered_content 格式为 "type:id"，如 "card_key:123"
        const [type, stockId] = order.delivered_content.split(':');
        
        // 根据类型获取实际内容
        // 注意：这里我们已经在购买时返回了内容，所以可以直接从订单关联的库存表获取
      }

      return {
        id: order.id,
        productId: order.product_id,
        productName: order.product_name,
        productType: order.product_type,
        coverImage: order.cover_image,
        price: order.price,
        status: order.status,
        deliveredContent: order.delivered_content,
        createdAt: order.created_at
      };
    });

    return NextResponse.json({
      success: true,
      purchases,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('获取购买记录失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
