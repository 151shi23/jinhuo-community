export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureChannelProTables } from '@/lib/db-channel-pro';

const PLATFORM_FEE_RATE = 0.10; // 10% 手续费

/**
 * POST /api/channel-pro/[id]/membership/buy
 * 购买会员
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
    const { userId, tierId, durationMonths } = body;

    if (!userId || !tierId) {
      return NextResponse.json({ success: false, error: '缺少参数' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);
    const tierIdInt = parseInt(tierId);
    const months = parseInt(durationMonths) || 1;

    // 获取会员等级信息
    const tierResult = await db.execute(`
      SELECT * FROM channel_pro_member_tiers WHERE id = ${tierIdInt} AND channel_id = ${channelId}
    `);
    const tier = tierResult.rows[0] as any;

    if (!tier) {
      return NextResponse.json({ success: false, error: '会员等级不存在' }, { status: 404 });
    }

    // 计算价格
    const basePrice = tier.price * months;
    const platformFee = Math.floor(basePrice * PLATFORM_FEE_RATE);
    const totalPrice = basePrice;
    const channelEarnings = basePrice - platformFee;

    // 检查用户火币余额
    const userResult = await db.execute(`
      SELECT fire_coins FROM users WHERE id = ${userIdInt}
    `);
    const user = userResult.rows[0] as any;

    if (!user) {
      return NextResponse.json({ success: false, error: '用户不存在' }, { status: 404 });
    }

    if (user.fire_coins < totalPrice) {
      return NextResponse.json({ 
        success: false, 
        error: '火币余额不足',
        needCoins: totalPrice,
        currentCoins: user.fire_coins
      }, { status: 400 });
    }

    // 检查用户是否已是该频道成员
    const memberResult = await db.execute(`
      SELECT * FROM channel_pro_members WHERE channel_id = ${channelId} AND user_id = ${userIdInt}
    `);
    const existingMember = memberResult.rows[0] as any;

    // 防止降级购买：检查当前会员等级
    if (existingMember && existingMember.member_tier_id) {
      const currentTierResult = await db.execute(`
        SELECT id, tier_level, name FROM channel_pro_member_tiers WHERE id = ${existingMember.member_tier_id}
      `);
      const currentTier = currentTierResult.rows[0] as any;
      
      if (currentTier && currentTier.tier_level > tier.tier_level) {
        return NextResponse.json({
          success: false,
          error: `您当前是 ${currentTier.name}（等级${currentTier.tier_level}），不能降级购买 ${tier.name}（等级${tier.tier_level}）`,
          currentTier: {
            id: currentTier.id,
            name: currentTier.name,
            level: currentTier.tier_level
          },
          requestedTier: {
            id: tier.id,
            name: tier.name,
            level: tier.tier_level
          }
        }, { status: 400 });
      }
      
      // 如果是同等级续费，检查是否还没过期
      if (currentTier.tier_level === tier.tier_level && existingMember.member_expired_at) {
        const expireDate = new Date(existingMember.member_expired_at);
        if (expireDate > new Date()) {
          // 允许续费，继续执行
        }
      }
    }

    // 计算会员到期时间
    let expiredAt: Date;
    if (existingMember?.member_expired_at && new Date(existingMember.member_expired_at) > new Date()) {
      // 续费：在现有到期时间基础上延长
      expiredAt = new Date(existingMember.member_expired_at);
    } else {
      expiredAt = new Date();
    }
    expiredAt.setMonth(expiredAt.getMonth() + months);

    // 开始事务
    try {
      // 1. 扣除用户火币
      await db.execute(`
        UPDATE users SET fire_coins = fire_coins - ${totalPrice} WHERE id = ${userIdInt}
      `);

      // 2. 给频道主增加火币（扣除手续费）
      const channelResult = await db.execute(`
        SELECT owner_id FROM channel_pro WHERE id = ${channelId}
      `);
      const ownerId = (channelResult.rows[0] as any)?.owner_id;

      if (ownerId) {
        await db.execute(`
          UPDATE users SET fire_coins = fire_coins + ${channelEarnings} WHERE id = ${ownerId}
        `);
      }

      // 3. 记录交易
      await db.execute(`
        INSERT INTO channel_pro_earnings (
          channel_id, type, amount, fee_amount, from_user_id, description, created_at
        ) VALUES (
          ${channelId}, 'membership', ${channelEarnings}, ${platformFee}, ${userIdInt}, '会员购买: ${tier.name} x ${months}个月', NOW()
        )
      `);

      // 4. 更新或创建会员记录
      if (existingMember) {
        await db.execute(`
          UPDATE channel_pro_members 
          SET is_member = true,
              member_expired_at = '${expiredAt.toISOString()}',
              member_tier_id = ${tierIdInt},
              member_level = ${tier.tier_level},
              member_tier_name = '${tier.name}',
              member_badge = '${tier.badge_icon || ''}',
              discount_rate = ${tier.discount_rate || 0}
          WHERE channel_id = ${channelId} AND user_id = ${userIdInt}
        `);
      } else {
        await db.execute(`
          INSERT INTO channel_pro_members (
            channel_id, user_id, joined_at, is_member, member_expired_at,
            member_tier_id, member_level, member_tier_name, member_badge, discount_rate
          ) VALUES (
            ${channelId}, ${userIdInt}, NOW(), true, '${expiredAt.toISOString()}',
            ${tierIdInt}, ${tier.tier_level}, '${tier.name}', '${tier.badge_icon || ''}', ${tier.discount_rate || 0}
          )
        `);
      }

      // 5. 更新频道会员数
      await db.execute(`
        UPDATE channel_pro SET member_count = (
          SELECT COUNT(*) FROM channel_pro_members WHERE channel_id = ${channelId}
        ) WHERE id = ${channelId}
      `);

      // 6. 更新该频道所有群聊的 member_count
      await db.execute(`
        UPDATE channel_pro_chats 
        SET member_count = (
          SELECT COUNT(*) FROM channel_pro_members WHERE channel_id = ${channelId}
        )
        WHERE channel_id = ${channelId}
      `);

      return NextResponse.json({
        success: true,
        message: '购买会员成功',
        membership: {
          tierName: tier.name,
          tierLevel: tier.tier_level,
          badgeIcon: tier.badge_icon,
          expiredAt: expiredAt.toISOString(),
          price: totalPrice,
          platformFee,
          channelEarnings
        }
      });
    } catch (txError) {
      console.error('事务执行失败:', txError);
      throw txError;
    }
  } catch (error) {
    console.error('购买会员失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * GET /api/channel-pro/[id]/membership/buy
 * 获取会员购买预览信息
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
    const tierId = searchParams.get('tierId');
    const durationMonths = parseInt(searchParams.get('durationMonths') || '1');

    if (!tierId) {
      return NextResponse.json({ success: false, error: '缺少会员等级ID' }, { status: 400 });
    }

    const tierIdInt = parseInt(tierId);

    // 获取会员等级信息
    const tierResult = await db.execute(`
      SELECT * FROM channel_pro_member_tiers WHERE id = ${tierIdInt} AND channel_id = ${channelId}
    `);
    const tier = tierResult.rows[0] as any;

    if (!tier) {
      return NextResponse.json({ success: false, error: '会员等级不存在' }, { status: 404 });
    }

    const basePrice = tier.price * durationMonths;
    const platformFee = Math.floor(basePrice * PLATFORM_FEE_RATE);
    const channelEarnings = basePrice - platformFee;

    // 获取用户余额
    let userBalance = 0;
    if (userId) {
      const userResult = await db.execute(`
        SELECT fire_coins FROM users WHERE id = ${parseInt(userId)}
      `);
      userBalance = (userResult.rows[0] as any)?.fire_coins || 0;
    }

    return NextResponse.json({
      success: true,
      preview: {
        tierName: tier.name,
        tierLevel: tier.tier_level,
        badgeIcon: tier.badge_icon,
        durationMonths,
        basePrice,
        platformFee,
        totalPrice: basePrice,
        channelEarnings,
        userBalance,
        canAfford: userBalance >= basePrice
      }
    });
  } catch (error) {
    console.error('获取购买预览失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
