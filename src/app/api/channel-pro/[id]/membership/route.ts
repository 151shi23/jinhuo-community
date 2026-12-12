export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureChannelProTables } from '@/lib/db-channel-pro';

/**
 * GET /api/channel-pro/[id]/membership
 * 获取频道会员信息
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

    // 获取频道会员设置（从 channel_pro_settings 表）
    const settingsResult = await db.execute(`
      SELECT 
        id,
        member_price,
        entry_mode
      FROM channel_pro_settings
      WHERE channel_id = ${channelId}
    `);
    const settings = settingsResult.rows[0] as any;

    // 获取会员统计
    const statsResult = await db.execute(`
      SELECT 
        COUNT(*) as total_members,
        COUNT(CASE WHEN is_member = true THEN 1 END) as active_members
      FROM channel_pro_members
      WHERE channel_id = ${channelId}
    `);
    const stats = statsResult.rows[0] as any;

    // 如果有userId，检查用户会员状态
    let userMembership = null;
    if (userId) {
      const userIdInt = parseInt(userId);
      const userMemberResult = await db.execute(`
        SELECT 
          m.id,
          m.joined_at,
          m.member_expired_at,
          m.is_member,
          u.username
        FROM channel_pro_members m
        LEFT JOIN users u ON m.user_id = u.id
        WHERE m.channel_id = ${channelId} AND m.user_id = ${userIdInt}
      `);
      userMembership = userMemberResult.rows[0] as any;
    }

    return NextResponse.json({
      success: true,
      membership: settings ? {
        id: settings.id,
        membership_fee: settings.member_price || 0,
        membership_duration: 30,
        membership_benefits: '',
        required_membership: settings.entry_mode === 'member_only'
      } : null,
      stats: {
        totalMembers: parseInt(stats?.total_members) || 0,
        activeMembers: parseInt(stats?.active_members) || 0
      },
      userMembership: userMembership ? {
        id: userMembership.id,
        joinTime: userMembership.joined_at,
        expireTime: userMembership.member_expired_at,
        isActive: userMembership.is_member,
        username: userMembership.username
      } : null
    });
  } catch (error) {
    console.error('获取会员信息失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * POST /api/channel-pro/[id]/membership
 * 配置会员系统或购买会员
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
      action, 
      membershipFee, 
      membershipDuration, 
      membershipBenefits, 
      requiredMembership 
    } = body;

    if (!userId || !action) {
      return NextResponse.json({ success: false, error: '缺少参数' }, { status: 400 });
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

    if (action === 'configure') {
      // 只有频道主可以配置会员系统
      if (Number(channel.owner_id) !== userIdInt) {
        return NextResponse.json({ success: false, error: '只有频道主可以配置会员系统' }, { status: 403 });
      }

      // 更新 channel_pro_settings 表
      const entryMode = requiredMembership ? 'member_only' : 'free';
      
      // 检查是否存在设置
      const existingResult = await db.execute(`
        SELECT id FROM channel_pro_settings WHERE channel_id = ${channelId}
      `);

      if (existingResult.rows.length > 0) {
        await db.execute(`
          UPDATE channel_pro_settings 
          SET member_price = ${parseInt(membershipFee) || 0},
              entry_mode = '${entryMode}',
              updated_at = NOW()
          WHERE channel_id = ${channelId}
        `);
      } else {
        await db.execute(`
          INSERT INTO channel_pro_settings (channel_id, member_price, entry_mode, created_at)
          VALUES (${channelId}, ${parseInt(membershipFee) || 0}, '${entryMode}', NOW())
        `);
      }

      return NextResponse.json({ success: true, message: '会员配置已保存' });
    }

    if (action === 'buy') {
      // 用户购买会员
      const userResult = await db.execute(`
        SELECT id, username, fire_coins FROM users WHERE id = ${userIdInt}
      `);
      const user = userResult.rows[0] as any;

      if (!user) {
        return NextResponse.json({ success: false, error: '用户不存在' }, { status: 404 });
      }

      // 获取会员配置
      const configResult = await db.execute(`
        SELECT member_price FROM channel_pro_settings WHERE channel_id = ${channelId}
      `);
      const config = configResult.rows[0] as any;

      if (!config || parseInt(config.member_price) === 0) {
        return NextResponse.json({ success: false, error: '该频道未开启付费会员' }, { status: 400 });
      }

      const fee = parseInt(config.member_price);
      if (parseInt(user.fire_coins) < fee) {
        return NextResponse.json({ 
          success: false, 
          error: `火币余额不足，需要 ${fee} 🔥币，当前余额 ${user.fire_coins} 🔥币` 
        }, { status: 400 });
      }

      // 检查是否已是会员
      const memberResult = await db.execute(`
        SELECT id, member_expired_at FROM channel_pro_members WHERE channel_id = ${channelId} AND user_id = ${userIdInt}
      `);
      const existingMember = memberResult.rows[0] as any;

      const durationDays = 30; // 默认30天
      let newExpireTime: Date;
      
      if (existingMember) {
        const existingExpire = new Date(existingMember.member_expired_at);
        if (existingExpire > new Date()) {
          newExpireTime = new Date(existingExpire.getTime() + durationDays * 24 * 60 * 60 * 1000);
        } else {
          newExpireTime = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000);
        }

        await db.execute(`
          UPDATE channel_pro_members 
          SET member_expired_at = '${newExpireTime.toISOString()}', is_member = true, joined_at = NOW()
          WHERE id = ${existingMember.id}
        `);
      } else {
        newExpireTime = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000);
        
        await db.execute(`
          INSERT INTO channel_pro_members (channel_id, user_id, joined_at, member_expired_at, is_member)
          VALUES (${channelId}, ${userIdInt}, NOW(), '${newExpireTime.toISOString()}', true)
        `);
      }

      // 扣除火币
      await db.execute(`
        UPDATE users SET fire_coins = fire_coins - ${fee} WHERE id = ${userIdInt}
      `);

      // 给频道主增加收益（扣除10%平台费）
      const platformFee = Math.floor(fee * 0.1);
      const earnings = fee - platformFee;
      
      await db.execute(`
        UPDATE users SET fire_coins = fire_coins + ${earnings} WHERE id = ${channel.owner_id}
      `);

      return NextResponse.json({ 
        success: true, 
        message: '会员购买成功',
        expireTime: newExpireTime.toISOString()
      });
    }

    return NextResponse.json({ success: false, error: '未知操作' }, { status: 400 });
  } catch (error) {
    console.error('会员操作失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * DELETE /api/channel-pro/[id]/membership
 * 关闭会员系统或移除会员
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
    const memberId = searchParams.get('memberId');
    const action = searchParams.get('action'); // 'disable' | 'remove'

    if (!userId) {
      return NextResponse.json({ success: false, error: '缺少参数' }, { status: 400 });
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

    if (Number(channel.owner_id) !== userIdInt) {
      return NextResponse.json({ success: false, error: '只有频道主可以操作' }, { status: 403 });
    }

    if (action === 'remove' && memberId) {
      // 移除会员
      await db.execute(`
        DELETE FROM channel_pro_members WHERE id = ${parseInt(memberId)} AND channel_id = ${channelId}
      `);
      return NextResponse.json({ success: true, message: '会员已移除' });
    }

    // 关闭会员系统
    await db.execute(`
      UPDATE channel_pro_settings 
      SET entry_mode = 'free', updated_at = NOW() 
      WHERE channel_id = ${channelId}
    `);

    return NextResponse.json({ success: true, message: '会员系统已关闭' });
  } catch (error) {
    console.error('删除会员失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
