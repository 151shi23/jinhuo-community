export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureChannelProTables } from '@/lib/db-channel-pro';

/**
 * POST /api/channel-pro/[id]/subscribe
 * 订阅功能：PRO MAX升级、会员订阅、入场费支付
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
    const { userId, type } = body; // type: 'pro_max' | 'member' | 'entry_fee'

    if (!userId || !type) {
      return NextResponse.json({ success: false, error: '缺少参数' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);

    // 获取全局设置
    const globalSettingsResult = await db.execute(`
      SELECT * FROM channel_pro_global_settings WHERE id = 1
    `);
    const globalSettings = globalSettingsResult.rows[0] as any;

    // 获取用户火币余额
    const userResult = await db.execute(`
      SELECT id, fire_coins FROM users WHERE id = ${userIdInt}
    `);
    const user = userResult.rows[0] as any;
    const userCoins = parseInt(user?.fire_coins) || 0;

    if (!user) {
      return NextResponse.json({ success: false, error: '用户不存在' }, { status: 404 });
    }

    // 获取频道信息
    const channelResult = await db.execute(`
      SELECT cp.*, cps.entry_price, cps.member_price
      FROM channel_pro cp
      LEFT JOIN channel_pro_settings cps ON cps.channel_id = cp.id
      WHERE cp.id = ${channelId}
    `);
    const channel = channelResult.rows[0] as any;

    if (!channel) {
      return NextResponse.json({ success: false, error: '频道不存在' }, { status: 404 });
    }

    // 检查是否是频道主（只有频道主可以升级PRO MAX）
    if (type === 'pro_max' && Number(channel.owner_id) !== userIdInt) {
      return NextResponse.json({ success: false, error: '只有频道主可以升级PRO MAX' }, { status: 403 });
    }

    let amount = 0;
    let feeRate = 0;
    let description = '';

    switch (type) {
      case 'pro_max':
        amount = parseInt(globalSettings?.pro_max_price) || 100;
        feeRate = 0; // PRO MAX升级无手续费
        description = '升级PRO MAX版本';
        break;
      
      case 'member':
        amount = parseInt(channel?.member_price) || 0;
        feeRate = parseInt(globalSettings?.member_fee_rate) || 10;
        description = '频道会员订阅';
        break;
      
      case 'entry_fee':
        amount = parseInt(channel?.entry_price) || 0;
        feeRate = parseInt(globalSettings?.entry_fee_rate) || 10;
        description = '频道入场费';
        break;
      
      default:
        return NextResponse.json({ success: false, error: '无效的订阅类型' }, { status: 400 });
    }

    if (amount <= 0) {
      return NextResponse.json({ success: false, error: '金额无效' }, { status: 400 });
    }

    if (userCoins < amount) {
      return NextResponse.json({ 
        success: false, 
        error: `火币不足，需要 ${amount} 🔥币，当前余额 ${userCoins} 🔥币`,
        needCoins: amount - userCoins
      }, { status: 400 });
    }

    // 开始处理订阅
    const now = new Date();
    const oneMonthLater = new Date(now);
    oneMonthLater.setMonth(oneMonthLater.getMonth() + 1);

    // 扣除用户火币
    await db.execute(`
      UPDATE users SET fire_coins = fire_coins - ${amount} WHERE id = ${userIdInt}
    `);

    // 记录火币变动历史
    await db.execute(`
      INSERT INTO point_histories (user_id, points, type, reason, created_at)
      VALUES (${userIdInt}, ${-amount}, 'spend', '${description}', NOW())
    `);

    // 处理不同类型的订阅
    switch (type) {
      case 'pro_max':
        // 更新频道PRO MAX到期时间
        await db.execute(`
          UPDATE channel_pro 
          SET version = 'pro_max', 
              pro_max_expired_at = '${oneMonthLater.toISOString()}',
              updated_at = NOW()
          WHERE id = ${channelId}
        `);
        break;
      
      case 'member':
        // 计算手续费和卖家所得
        const memberFee = Math.floor(amount * feeRate / 100);
        const memberSellerAmount = amount - memberFee;

        // 更新成员会员状态
        await db.execute(`
          UPDATE channel_pro_members 
          SET is_member = true, 
              member_expired_at = '${oneMonthLater.toISOString()}'
          WHERE channel_id = ${channelId} AND user_id = ${userIdInt}
        `);

        // 记录收益
        await db.execute(`
          INSERT INTO channel_pro_earnings (channel_id, type, amount, fee_amount, from_user_id, description, created_at)
          VALUES (${channelId}, 'member_fee', ${memberSellerAmount}, ${memberFee}, ${userIdInt}, '会员订阅', NOW())
        `);

        // 给频道主增加火币
        await db.execute(`
          UPDATE users SET fire_coins = fire_coins + ${memberSellerAmount} WHERE id = ${channel.owner_id}
        `);
        break;
      
      case 'entry_fee':
        // 计算手续费和卖家所得
        const entryFee = Math.floor(amount * feeRate / 100);
        const entrySellerAmount = amount - entryFee;

        // 创建成员记录
        await db.execute(`
          INSERT INTO channel_pro_members (channel_id, user_id, is_member, joined_at)
          VALUES (${channelId}, ${userIdInt}, false, NOW())
          ON CONFLICT (channel_id, user_id) DO UPDATE SET joined_at = NOW()
        `);

        // 更新成员数
        await db.execute(`
          UPDATE channel_pro 
          SET member_count = member_count + 1, updated_at = NOW()
          WHERE id = ${channelId}
        `);

        // 记录收益
        await db.execute(`
          INSERT INTO channel_pro_earnings (channel_id, type, amount, fee_amount, from_user_id, description, created_at)
          VALUES (${channelId}, 'entry_fee', ${entrySellerAmount}, ${entryFee}, ${userIdInt}, '入场费', NOW())
        `);

        // 给频道主增加火币
        await db.execute(`
          UPDATE users SET fire_coins = fire_coins + ${entrySellerAmount} WHERE id = ${channel.owner_id}
        `);
        break;
    }

    // 获取更新后的用户余额
    const updatedUserResult = await db.execute(`
      SELECT fire_coins FROM users WHERE id = ${userIdInt}
    `);
    const newBalance = parseInt((updatedUserResult.rows[0] as any)?.fire_coins) || 0;

    return NextResponse.json({
      success: true,
      message: `${description}成功`,
      newBalance,
      expiredAt: oneMonthLater.toISOString()
    });
  } catch (error) {
    console.error('订阅失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * GET /api/channel-pro/[id]/subscribe
 * 获取订阅信息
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
    const userId = request.nextUrl.searchParams.get('userId');

    // 获取全局设置
    const globalSettingsResult = await db.execute(`
      SELECT pro_max_price, entry_fee_rate, member_fee_rate FROM channel_pro_global_settings WHERE id = 1
    `);
    const globalSettings = globalSettingsResult.rows[0] as any;

    // 获取频道信息
    const channelResult = await db.execute(`
      SELECT cp.*, cps.entry_price, cps.member_price
      FROM channel_pro cp
      LEFT JOIN channel_pro_settings cps ON cps.channel_id = cp.id
      WHERE cp.id = ${channelId}
    `);
    const channel = channelResult.rows[0] as any;

    if (!channel) {
      return NextResponse.json({ success: false, error: '频道不存在' }, { status: 404 });
    }

    const result: any = {
      pro_max: {
        price: parseInt(globalSettings?.pro_max_price) || 100,
        isProMax: channel.version === 'pro_max',
        expiredAt: channel.pro_max_expired_at
      },
      entry_fee: {
        price: parseInt(channel?.entry_price) || 0,
        feeRate: parseInt(globalSettings?.entry_fee_rate) || 10
      },
      member: {
        price: parseInt(channel?.member_price) || 0,
        feeRate: parseInt(globalSettings?.member_fee_rate) || 10
      }
    };

    // 如果有userId，获取用户会员状态
    if (userId) {
      const userIdInt = parseInt(userId);
      const memberResult = await db.execute(`
        SELECT is_member, member_expired_at FROM channel_pro_members 
        WHERE channel_id = ${channelId} AND user_id = ${userIdInt}
      `);
      const member = memberResult.rows[0] as any;
      
      result.userMemberStatus = {
        isMember: member?.is_member || false,
        expiredAt: member?.member_expired_at
      };
    }

    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error('获取订阅信息失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
