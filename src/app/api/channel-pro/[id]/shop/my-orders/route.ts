export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureChannelProTables } from '@/lib/db-channel-pro';

/**
 * GET /api/channel-pro/[id]/shop/my-orders
 * 获取当前用户的购买记录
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

    // 获取用户的购买记录
    const ordersResult = await db.execute(`
      SELECT 
        o.id,
        o.product_id,
        o.price,
        o.fee_rate,
        o.fee_amount,
        o.status,
        o.delivered_content,
        o.created_at,
        o.completed_at,
        p.name as product_name,
        p.type as product_type,
        p.description as product_description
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

    // 解析delivered_content，获取实际内容
    interface OrderItem {
      id: number;
      productId: number;
      productName: string;
      productType: string;
      productDescription: string;
      price: number;
      feeRate: number;
      feeAmount: number;
      status: string;
      deliveredContent: {
        type: string;
        stockId: number;
        content?: string;
      } | null;
      createdAt: string;
      completedAt: string;
    }

    const orders: OrderItem[] = (ordersResult.rows || []).map((order: any) => {
      let content: OrderItem['deliveredContent'] = null;

      // delivered_content 格式: "card_key:123" 或 "image:456" 或 "link:789"
      if (order.delivered_content && order.status === 'completed') {
        const [type, idStr] = order.delivered_content.split(':');
        content = {
          type,
          stockId: parseInt(idStr),
          content: undefined
        };
      }

      return {
        id: order.id,
        productId: order.product_id,
        productName: order.product_name,
        productType: order.product_type,
        productDescription: order.product_description,
        price: order.price,
        feeRate: order.fee_rate,
        feeAmount: order.fee_amount,
        status: order.status,
        deliveredContent: content,
        createdAt: order.created_at,
        completedAt: order.completed_at
      };
    });

    // 对于已完成的订单，获取实际内容
    for (const order of orders) {
      if (order.deliveredContent && order.status === 'completed') {
        const { type, stockId } = order.deliveredContent;
        
        try {
          if (type === 'card_key') {
            const keyResult = await db.execute(`
              SELECT card_key FROM channel_pro_product_keys WHERE id = ${stockId}
            `);
            if (keyResult.rows.length > 0) {
              order.deliveredContent.content = (keyResult.rows[0] as any).card_key;
            }
          } else if (type === 'image') {
            const imageResult = await db.execute(`
              SELECT image_url FROM channel_pro_product_images WHERE id = ${stockId}
            `);
            if (imageResult.rows.length > 0) {
              order.deliveredContent.content = (imageResult.rows[0] as any).image_url;
            }
          } else if (type === 'link') {
            const linkResult = await db.execute(`
              SELECT link_url FROM channel_pro_product_links WHERE id = ${stockId}
            `);
            if (linkResult.rows.length > 0) {
              order.deliveredContent.content = (linkResult.rows[0] as any).link_url;
            }
          }
        } catch (e) {
          console.error('获取商品内容失败:', e);
        }
      }
    }

    return NextResponse.json({
      success: true,
      orders,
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
