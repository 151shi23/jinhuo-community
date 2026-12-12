export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureChannelProTables } from '@/lib/db-channel-pro';

/**
 * GET /api/channel-pro/[id]/shop/stock
 * 获取商品库存列表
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
    const productId = searchParams.get('productId');
    const type = searchParams.get('type'); // card_key / image / link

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
      return NextResponse.json({ success: false, error: '无权限查看库存' }, { status: 403 });
    }

    let result: any;

    if (type === 'card_key' || !type) {
      // 获取卡密库存
      const cardKeyResult = await db.execute(`
        SELECT pk.id, pk.product_id, p.name as product_name, pk.card_key, pk.is_sold, pk.sold_to, pk.sold_at, pk.created_at
        FROM channel_pro_product_keys pk
        LEFT JOIN channel_pro_shop_products p ON pk.product_id = p.id
        WHERE p.channel_id = ${channelId} ${productId ? `AND pk.product_id = ${parseInt(productId)}` : ''}
        ORDER BY pk.created_at DESC
        LIMIT 100
      `);
      result = { cardKeys: cardKeyResult.rows };
    }

    if (type === 'image' || !type) {
      // 获取图片库存
      const imageResult = await db.execute(`
        SELECT pi.id, pi.product_id, p.name as product_name, pi.image_url, pi.is_sold, pi.sold_to, pi.sold_at, pi.created_at
        FROM channel_pro_product_images pi
        LEFT JOIN channel_pro_shop_products p ON pi.product_id = p.id
        WHERE p.channel_id = ${channelId} ${productId ? `AND pi.product_id = ${parseInt(productId)}` : ''}
        ORDER BY pi.created_at DESC
        LIMIT 100
      `);
      result = { ...result, images: imageResult.rows };
    }

    if (type === 'link' || !type) {
      // 获取链接库存
      const linkResult = await db.execute(`
        SELECT pl.id, pl.product_id, p.name as product_name, pl.link_url, pl.is_sold, pl.sold_to, pl.sold_at, pl.created_at
        FROM channel_pro_product_links pl
        LEFT JOIN channel_pro_shop_products p ON pl.product_id = p.id
        WHERE p.channel_id = ${channelId} ${productId ? `AND pl.product_id = ${parseInt(productId)}` : ''}
        ORDER BY pl.created_at DESC
        LIMIT 100
      `);
      result = { ...result, links: linkResult.rows };
    }

    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error('获取库存失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * POST /api/channel-pro/[id]/shop/stock
 * 添加库存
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
    const { userId, productId, type, items } = body;
    // type: card_key / image / link
    // items: string[] 卡密/图片URL/链接数组

    if (!userId || !productId || !type || !items || !Array.isArray(items)) {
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
      return NextResponse.json({ success: false, error: '无权限添加库存' }, { status: 403 });
    }

    // 验证商品存在且类型匹配
    const productResult = await db.execute(`
      SELECT id, type FROM channel_pro_shop_products WHERE id = ${productIdInt} AND channel_id = ${channelId}
    `);
    const product = productResult.rows[0] as any;

    if (!product) {
      return NextResponse.json({ success: false, error: '商品不存在' }, { status: 404 });
    }

    if (product.type !== type) {
      return NextResponse.json({ success: false, error: '商品类型不匹配' }, { status: 400 });
    }

    let insertedCount = 0;

    switch (type) {
      case 'card_key':
        for (const cardKey of items) {
          if (cardKey && typeof cardKey === 'string') {
            await db.execute(`
              INSERT INTO channel_pro_product_keys (product_id, card_key, is_sold, created_at)
              VALUES (${productIdInt}, '${cardKey.replace(/'/g, "''")}', false, NOW())
            `);
            insertedCount++;
          }
        }
        break;

      case 'image':
        for (const imageUrl of items) {
          if (imageUrl && typeof imageUrl === 'string') {
            await db.execute(`
              INSERT INTO channel_pro_product_images (product_id, image_url, is_sold, created_at)
              VALUES (${productIdInt}, '${imageUrl.replace(/'/g, "''")}', false, NOW())
            `);
            insertedCount++;
          }
        }
        break;

      case 'link':
        for (const linkUrl of items) {
          if (linkUrl && typeof linkUrl === 'string') {
            await db.execute(`
              INSERT INTO channel_pro_product_links (product_id, link_url, is_sold, created_at)
              VALUES (${productIdInt}, '${linkUrl.replace(/'/g, "''")}', false, NOW())
            `);
            insertedCount++;
          }
        }
        break;

      default:
        return NextResponse.json({ success: false, error: '不支持的商品类型' }, { status: 400 });
    }

    // 更新商品库存
    await db.execute(`
      UPDATE channel_pro_shop_products 
      SET stock = stock + ${insertedCount}, updated_at = NOW()
      WHERE id = ${productIdInt}
    `);

    return NextResponse.json({ 
      success: true, 
      message: `成功添加 ${insertedCount} 条库存`,
      insertedCount 
    });
  } catch (error) {
    console.error('添加库存失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * DELETE /api/channel-pro/[id]/shop/stock
 * 删除库存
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
    const stockId = searchParams.get('stockId');
    const type = searchParams.get('type'); // card_key / image / link

    if (!userId || !stockId || !type) {
      return NextResponse.json({ success: false, error: '缺少参数' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);
    const stockIdInt = parseInt(stockId);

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
      return NextResponse.json({ success: false, error: '无权限删除库存' }, { status: 403 });
    }

    let productId = 0;

    switch (type) {
      case 'card_key':
        const keyResult = await db.execute(`
          SELECT product_id, is_sold FROM channel_pro_product_keys WHERE id = ${stockIdInt}
        `);
        const key = keyResult.rows[0] as any;
        if (key?.is_sold) {
          return NextResponse.json({ success: false, error: '已售出的库存不能删除' }, { status: 400 });
        }
        productId = key?.product_id;
        await db.execute(`DELETE FROM channel_pro_product_keys WHERE id = ${stockIdInt}`);
        break;

      case 'image':
        const imageResult = await db.execute(`
          SELECT product_id, is_sold FROM channel_pro_product_images WHERE id = ${stockIdInt}
        `);
        const image = imageResult.rows[0] as any;
        if (image?.is_sold) {
          return NextResponse.json({ success: false, error: '已售出的库存不能删除' }, { status: 400 });
        }
        productId = image?.product_id;
        await db.execute(`DELETE FROM channel_pro_product_images WHERE id = ${stockIdInt}`);
        break;

      case 'link':
        const linkResult = await db.execute(`
          SELECT product_id, is_sold FROM channel_pro_product_links WHERE id = ${stockIdInt}
        `);
        const link = linkResult.rows[0] as any;
        if (link?.is_sold) {
          return NextResponse.json({ success: false, error: '已售出的库存不能删除' }, { status: 400 });
        }
        productId = link?.product_id;
        await db.execute(`DELETE FROM channel_pro_product_links WHERE id = ${stockIdInt}`);
        break;

      default:
        return NextResponse.json({ success: false, error: '不支持的商品类型' }, { status: 400 });
    }

    // 更新商品库存
    if (productId) {
      await db.execute(`
        UPDATE channel_pro_shop_products 
        SET stock = GREATEST(stock - 1, 0), updated_at = NOW()
        WHERE id = ${productId}
      `);
    }

    return NextResponse.json({ success: true, message: '库存已删除' });
  } catch (error) {
    console.error('删除库存失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
