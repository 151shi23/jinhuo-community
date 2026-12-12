export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureChannelProTables } from '@/lib/db-channel-pro';
import { maskEmail } from '@/lib/security';

/**
 * GET /api/channel-pro/[id]/members
 * 获取频道会员列表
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
    const limit = 50;
    const offset = (page - 1) * limit;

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
      return NextResponse.json({ success: false, error: '无权限查看会员列表' }, { status: 403 });
    }

    // 获取会员列表
    const membersResult = await db.execute(`
      SELECT 
        m.id,
        m.user_id,
        m.joined_at,
        m.member_expired_at,
        m.is_member,
        m.nickname,
        u.username,
        u.email
      FROM channel_pro_members m
      LEFT JOIN users u ON m.user_id = u.id
      WHERE m.channel_id = ${channelId}
      ORDER BY m.joined_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `);

    // 获取总数
    const countResult = await db.execute(`
      SELECT COUNT(*) as total FROM channel_pro_members WHERE channel_id = ${channelId}
    `);
    const total = parseInt((countResult.rows[0] as any)?.total) || 0;

    // 获取付费会员数
    const paidCountResult = await db.execute(`
      SELECT COUNT(*) as count FROM channel_pro_members 
      WHERE channel_id = ${channelId} AND is_member = true
    `);
    const paidCount = parseInt((paidCountResult.rows[0] as any)?.count) || 0;

    return NextResponse.json({
      success: true,
      members: membersResult.rows.map((m: any) => ({
        id: m.id,
        userId: m.user_id,
        username: m.username || m.nickname || maskEmail(m.email || '') || '用户',
        joinedAt: m.joined_at,
        expiredAt: m.member_expired_at,
        isMember: m.is_member
      })),
      stats: {
        total,
        paidCount
      },
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('获取会员列表失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
