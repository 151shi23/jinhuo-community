export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureChannelProTables } from '@/lib/db-channel-pro';

/**
 * GET /api/channel-pro/[id]/shop/products/manage
 * 获取商品列表（管理端，包括下架商品）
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
      return NextResponse.json({ success: false, error: '无权限查看商品' }, { status: 403 });
    }

    // 获取所有商品（包括下架的）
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
      products: productsResult.rows
    });
  } catch (error) {
    console.error('获取商品列表失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * POST /api/channel-pro/[id]/shop/products/manage
 * 创建或更新商品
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
    const { 
      userId, 
      productId, 
      name, 
      description, 
      type, 
      price, 
      stock,
      coverImage 
    } = body;

    if (!userId || !name || !type || price === undefined) {
      return NextResponse.json({ success: false, error: '缺少必填参数' }, { status: 400 });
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

    // 检查是否是频道主或管理员
    const isAdminResult = await db.execute(`
      SELECT id FROM channel_pro_admins 
      WHERE channel_id = ${channelId} AND user_id = ${userIdInt}
    `);
    const isOwner = Number(channel.owner_id) === userIdInt;
    const isAdmin = isAdminResult.rows.length > 0;

    if (!isOwner && !isAdmin) {
      return NextResponse.json({ success: false, error: '无权限管理商品' }, { status: 403 });
    }

    if (productId) {
      // 更新商品
      const updates: string[] = [];
      if (name) updates.push(`name = '${name.replace(/'/g, "''")}'`);
      if (description !== undefined) updates.push(`description = '${description?.replace(/'/g, "''") || ''}'`);
      if (price !== undefined) updates.push(`price = ${parseInt(price)}`);
      if (stock !== undefined) updates.push(`stock = ${parseInt(stock)}`);
      if (coverImage !== undefined) updates.push(`cover_image = ${coverImage ? `'${coverImage}'` : 'NULL'}`);
      updates.push(`updated_at = NOW()`);

      await db.execute(`
        UPDATE channel_pro_shop_products 
        SET ${updates.join(', ')}
        WHERE id = ${parseInt(productId)} AND channel_id = ${channelId}
      `);

      return NextResponse.json({ success: true, message: '商品已更新', productId: parseInt(productId) });
    } else {
      // 检查商品数量限制
      const globalSettingsResult = await db.execute(`
        SELECT max_products_standard, max_products_pro_max FROM channel_pro_global_settings WHERE id = 1
      `);
      const globalSettings = globalSettingsResult.rows[0] as any;

      const channelInfoResult = await db.execute(`
        SELECT version FROM channel_pro WHERE id = ${channelId}
      `);
      const channelInfo = channelInfoResult.rows[0] as any;

      const maxProducts = channelInfo?.version === 'pro_max' 
        ? parseInt(globalSettings?.max_products_pro_max) || 0 
        : parseInt(globalSettings?.max_products_standard) || 20;

      const countResult = await db.execute(`
        SELECT COUNT(*) as count FROM channel_pro_shop_products WHERE channel_id = ${channelId}
      `);
      const currentCount = parseInt((countResult.rows[0] as any)?.count) || 0;

      if (maxProducts > 0 && currentCount >= maxProducts) {
        return NextResponse.json({ 
          success: false, 
          error: `已达到商品上限（${maxProducts}个），请升级PRO MAX版本` 
        }, { status: 400 });
      }

      // 创建商品
      const result = await db.execute(`
        INSERT INTO channel_pro_shop_products (channel_id, name, description, type, price, stock, cover_image, is_active)
        VALUES (${channelId}, '${name.replace(/'/g, "''")}', '${description?.replace(/'/g, "''") || ''}', '${type}', ${parseInt(price)}, ${parseInt(stock) || 0}, ${coverImage ? `'${coverImage}'` : 'NULL'}, true)
        RETURNING id
      `);

      return NextResponse.json({ 
        success: true, 
        message: '商品创建成功', 
        productId: (result.rows[0] as any)?.id 
      });
    }
  } catch (error) {
    console.error('商品操作失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * DELETE /api/channel-pro/[id]/shop/products/manage
 * 删除商品
 */
export async function DELETE(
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
    const productId = searchParams.get('productId');

    if (!userId || !productId) {
      return NextResponse.json({ success: false, error: '缺少参数' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);
    const productIdInt = parseInt(productId);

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
      return NextResponse.json({ success: false, error: '无权限删除商品' }, { status: 403 });
    }

    // 删除商品（软删除，设为不活跃）
    await db.execute(`
      UPDATE channel_pro_shop_products 
      SET is_active = false, updated_at = NOW()
      WHERE id = ${productIdInt} AND channel_id = ${channelId}
    `);

    return NextResponse.json({ success: true, message: '商品已删除' });
  } catch (error) {
    console.error('删除商品失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
