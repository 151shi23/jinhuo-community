export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';

/**
 * GET /api/channel-pro/[id]/user-tier
 * 获取用户在指定频道的会员等级详情
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const db = await getDb();
    const { id } = await params;
    const channelId = parseInt(id);
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json({ success: false, error: '缺少用户ID' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);

    // 获取用户会员信息
    const memberResult = await db.execute(`
      SELECT 
        m.id,
        m.channel_id,
        m.user_id,
        m.member_tier_id,
        m.member_tier_name,
        m.member_level,
        m.member_badge,
        m.joined_at,
        m.member_expired_at,
        m.discount_rate,
        mt.name as tier_name,
        mt.tier_level,
        mt.badge_icon,
        mt.badge_color,
        mt.can_voice,
        mt.can_access_boards,
        mt.can_access_chats,
        mt.discount_rate as tier_discount_rate,
        mt.mute_immunity,
        mt.priority_support,
        mt.custom_title
      FROM channel_pro_members m
      LEFT JOIN channel_pro_member_tiers mt ON m.member_tier_id = mt.id
      WHERE m.channel_id = ${channelId} AND m.user_id = ${userIdInt}
    `);

    const member = memberResult.rows?.[0] as any;

    if (!member || !member.member_tier_id) {
      return NextResponse.json({
        success: true,
        membership: null
      });
    }

    // 检查会员是否过期
    const isExpired = member.member_expired_at && new Date(member.member_expired_at) < new Date();

    if (isExpired) {
      return NextResponse.json({
        success: true,
        membership: null
      });
    }

    // 构造返回数据
    const membership = {
      id: member.id,
      channelId: member.channel_id,
      userId: member.user_id,
      tierId: member.member_tier_id,
      tierName: member.tier_name || member.member_tier_name || '会员',
      tierLevel: member.tier_level || member.member_level || 1,
      startDate: member.joined_at,
      expiredAt: member.member_expired_at,
      privileges: {
        canAccessBoards: member.can_access_boards === true,
        canAccessChats: member.can_access_chats === true,
        canVoice: member.can_voice === true,
        discountRate: member.discount_rate || member.tier_discount_rate || 0,
        muteImmunity: member.mute_immunity === true,
        prioritySupport: member.priority_support === true,
        customTitle: member.custom_title === true
      }
    };

    return NextResponse.json({
      success: true,
      membership
    });
  } catch (error) {
    console.error('获取用户会员等级详情失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
