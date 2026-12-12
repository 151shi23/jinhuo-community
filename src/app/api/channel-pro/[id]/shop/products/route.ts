export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureChannelProTables } from '@/lib/db-channel-pro';

/**
 * GET /api/channel-pro/[id]/shop/products
 * 获取频道商店商品列表（公开）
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
    const userId = searchParams.get('userId'); // 可选，用于管理端

    // 检查频道是否存在
    const channelResult = await db.execute(`
      SELECT id, name FROM channel_pro WHERE id = ${channelId}
    `);
    const channel = channelResult.rows[0] as any;

    if (!channel) {
      return NextResponse.json({ success: false, error: '频道不存在' }, { status: 404 });
    }

    // 如果是管理端查询，返回所有商品
    if (userId) {
      const userIdInt = parseInt(userId);
      
      // 验证权限
      const isAdminResult = await db.execute(`
        SELECT id FROM channel_pro_admins 
        WHERE channel_id = ${channelId} AND user_id = ${userIdInt}
      `);
      const isOwnerResult = await db.execute(`
        SELECT owner_id FROM channel_pro WHERE id = ${channelId} AND owner_id = ${userIdInt}
      `);
      const isOwner = isOwnerResult.rows.length > 0;
      const isAdmin = isAdminResult.rows.length > 0;

      if (isOwner || isAdmin) {
        // 返回所有商品（包括下架的）
        const productsResult = await db.execute(`
          SELECT 
            p.id,
            p.name,
            p.description,
            p.type,
            p.price,
            p.stock,
            p.cover_image,
            p.is_active,
            p.created_at,
            p.updated_at,
            (SELECT COUNT(*) FROM channel_pro_shop_orders o WHERE o.product_id = p.id AND o.status = 'completed') as sales_count
          FROM channel_pro_shop_products p
          WHERE p.channel_id = ${channelId}
          ORDER BY p.created_at DESC
        `);

        return NextResponse.json({
          success: true,
          products: productsResult.rows,
          channel: { id: channel.id, name: channel.name }
        });
      }
    }

    // 公开查询，只返回上架商品
    const productsResult = await db.execute(`
      SELECT 
        p.id,
        p.name,
        p.description,
        p.type,
        p.price,
        p.stock,
        p.cover_image,
        (SELECT COUNT(*) FROM channel_pro_shop_orders o WHERE o.product_id = p.id AND o.status = 'completed') as sales_count
      FROM channel_pro_shop_products p
      WHERE p.channel_id = ${channelId} AND p.is_active = true
      ORDER BY p.created_at DESC
    `);

    return NextResponse.json({
      success: true,
      products: productsResult.rows,
      channel: { id: channel.id, name: channel.name }
    });
  } catch (error) {
    console.error('获取商品列表失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
