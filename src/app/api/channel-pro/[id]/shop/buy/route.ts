import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureChannelProTables } from '@/lib/db-channel-pro';

/**
 * POST /api/channel-pro/[id]/shop/buy
 * 购买商品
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
    const { userId, productId, quantity = 1 } = body;

    if (!userId || !productId) {
      return NextResponse.json({ success: false, error: '缺少参数' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);
    const productIdInt = parseInt(productId);
    const quantityInt = parseInt(quantity);

    // 获取用户信息
    const userResult = await db.execute(`
      SELECT id, username, fire_coins FROM users WHERE id = ${userIdInt}
    `);
    const user = userResult.rows[0] as any;

    if (!user) {
      return NextResponse.json({ success: false, error: '用户不存在' }, { status: 404 });
    }

    // 获取商品信息
    const productResult = await db.execute(`
      SELECT 
        p.id,
        p.name,
        p.type,
        p.price,
        p.stock,
        p.is_active,
        p.channel_id
      FROM channel_pro_shop_products p
      WHERE p.id = ${productIdInt}
    `);
    const product = productResult.rows[0] as any;

    if (!product) {
      return NextResponse.json({ success: false, error: '商品不存在' }, { status: 404 });
    }

    if (Number(product.channel_id) !== channelId) {
      return NextResponse.json({ success: false, error: '商品不属于该频道' }, { status: 400 });
    }

    if (!product.is_active) {
      return NextResponse.json({ success: false, error: '商品已下架' }, { status: 400 });
    }

    if (product.stock < quantityInt) {
      return NextResponse.json({ success: false, error: '库存不足' }, { status: 400 });
    }

    // 获取全局设置
    const settingsResult = await db.execute(`
      SELECT shop_fee_rate FROM channel_pro_global_settings WHERE id = 1
    `);
    const settings = settingsResult.rows[0] as any;
    const feeRate = (settings?.shop_fee_rate || 15) / 100; // 转换为小数

    const totalPrice = parseInt(product.price) * quantityInt;
    const platformFee = Math.floor(totalPrice * feeRate);

    // 检查用户余额
    if (parseInt(user.fire_coins) < totalPrice) {
      return NextResponse.json({ 
        success: false, 
        error: `火币余额不足，需要 ${totalPrice} 🔥币，当前余额 ${user.fire_coins} 🔥币` 
      }, { status: 400 });
    }

    // 检查频道会员系统
    const channelSettingsResult = await db.execute(`
      SELECT id, member_price, entry_mode
      FROM channel_pro_settings
      WHERE channel_id = ${channelId}
    `);
    const channelSettings = channelSettingsResult.rows[0] as any;

    // 如果设置了付费会员模式，检查用户是否是会员
    if (channelSettings?.entry_mode === 'member_only') {
      // 检查用户是否是会员
      const userMembershipResult = await db.execute(`
        SELECT id, is_member FROM channel_pro_members
        WHERE channel_id = ${channelId} AND user_id = ${userIdInt} AND is_member = true
      `);
      
      if (userMembershipResult.rows.length === 0) {
        return NextResponse.json({ 
          success: false, 
          error: '需要购买会员才能购买商品' 
        }, { status: 400 });
      }
    }

    // 检查黑名单
    const blacklistResult = await db.execute(`
      SELECT id FROM channel_pro_blacklist
      WHERE channel_id = ${channelId} AND user_id = ${userIdInt}
    `);
    
    if (blacklistResult.rows.length > 0) {
      return NextResponse.json({ 
        success: false, 
        error: '您已被加入黑名单，无法购买' 
      }, { status: 403 });
    }

    // 开始购买流程
    let stockItems: any[] = [];
    let stockType = '';

    // 根据商品类型获取库存
    switch (product.type) {
      case 'card_key':
        const keysResult = await db.execute(`
          SELECT id, card_key FROM channel_pro_product_keys
          WHERE product_id = ${productIdInt} AND is_sold = false
          LIMIT ${quantityInt}
          FOR UPDATE
        `);
        stockItems = keysResult.rows;
        stockType = 'card_key';
        break;

      case 'image':
        const imagesResult = await db.execute(`
          SELECT id, image_url FROM channel_pro_product_images
          WHERE product_id = ${productIdInt} AND is_sold = false
          LIMIT ${quantityInt}
          FOR UPDATE
        `);
        stockItems = imagesResult.rows;
        stockType = 'image';
        break;

      case 'link':
        const linksResult = await db.execute(`
          SELECT id, link_url FROM channel_pro_product_links
          WHERE product_id = ${productIdInt} AND is_sold = false
          LIMIT ${quantityInt}
          FOR UPDATE
        `);
        stockItems = linksResult.rows;
        stockType = 'link';
        break;
    }

    if (stockItems.length < quantityInt) {
      return NextResponse.json({ 
        success: false, 
        error: '库存不足，请稍后重试' 
      }, { status: 400 });
    }

    // 扣除用户火币
    await db.execute(`
      UPDATE users SET fire_coins = fire_coins - ${totalPrice} WHERE id = ${userIdInt}
    `);

    // 创建订单并标记库存为已售
    const purchasedItems: any[] = [];

    for (const item of stockItems) {
      // 创建订单
      const orderResult = await db.execute(`
        INSERT INTO channel_pro_shop_orders (channel_id, product_id, buyer_id, price, fee_rate, fee_amount, status, delivered_content, created_at)
        VALUES (${channelId}, ${productIdInt}, ${userIdInt}, ${product.price}, ${Math.round(feeRate * 100)}, ${Math.floor(parseInt(product.price) * feeRate)}, 'completed', '${stockType}:${item.id}', NOW())
        RETURNING id
      `);
      const orderId = (orderResult.rows[0] as any)?.id;

      // 标记库存为已售
      let itemContent = '';
      switch (stockType) {
        case 'card_key':
          await db.execute(`
            UPDATE channel_pro_product_keys 
            SET is_sold = true, sold_to = ${userIdInt}, sold_at = NOW()
            WHERE id = ${item.id}
          `);
          itemContent = (item as any).card_key;
          break;

        case 'image':
          await db.execute(`
            UPDATE channel_pro_product_images 
            SET is_sold = true, sold_to = ${userIdInt}, sold_at = NOW()
            WHERE id = ${item.id}
          `);
          itemContent = (item as any).image_url;
          break;

        case 'link':
          await db.execute(`
            UPDATE channel_pro_product_links 
            SET is_sold = true, sold_to = ${userIdInt}, sold_at = NOW()
            WHERE id = ${item.id}
          `);
          itemContent = (item as any).link_url;
          break;
      }

      purchasedItems.push({
        orderId,
        type: stockType,
        content: itemContent
      });
    }

    // 更新商品库存
    await db.execute(`
      UPDATE channel_pro_shop_products 
      SET stock = stock - ${quantityInt}, updated_at = NOW()
      WHERE id = ${productIdInt}
    `);

    // 给频道主增加收益（扣除平台费）
    const channelOwnerResult = await db.execute(`
      SELECT owner_id FROM channel_pro WHERE id = ${channelId}
    `);
    const owner = channelOwnerResult.rows[0] as any;
    
    if (owner) {
      const earnings = totalPrice - platformFee;
      await db.execute(`
        UPDATE users SET fire_coins = fire_coins + ${earnings} WHERE id = ${owner.owner_id}
      `);
    }

    return NextResponse.json({
      success: true,
      message: '购买成功',
      purchase: {
        productName: product.name,
        quantity: quantityInt,
        totalPrice,
        platformFee,
        items: purchasedItems
      }
    });
  } catch (error) {
    console.error('购买商品失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
