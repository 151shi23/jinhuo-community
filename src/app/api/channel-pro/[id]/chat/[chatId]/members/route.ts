export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';

// 确保群聊相关表存在
async function ensureChatTables() {
  const db = await getDb();
  
  await db.execute(`
    CREATE TABLE IF NOT EXISTS channel_pro_chat_mutes (
      id SERIAL PRIMARY KEY,
      chat_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      muted_by INTEGER NOT NULL,
      reason TEXT,
      duration INTEGER DEFAULT 0,
      start_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      end_time TIMESTAMP,
      is_active BOOLEAN DEFAULT true,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(chat_id, user_id)
    )
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS channel_pro_chat_online (
      id SERIAL PRIMARY KEY,
      chat_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      is_online BOOLEAN DEFAULT false,
      last_active_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(chat_id, user_id)
    )
  `);
}

/**
 * GET /api/channel-pro/[id]/chat/[chatId]/members
 * 获取群聊成员列表和在线状态
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; chatId: string }> }
) {
  try {
    await ensureChatTables();
    const db = await getDb();
    const { id, chatId } = await params;
    const channelId = parseInt(id);
    const chatIdInt = parseInt(chatId);

    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json({ success: false, error: '缺少用户ID' }, { status: 400 });
    }

    // 获取群聊成员（所有频道成员）
    const membersResult = await db.execute(`
      SELECT 
        m.user_id,
        m.is_member,
        m.member_tier_id,
        m.member_tier_name,
        m.member_badge,
        m.member_level,
        u.username,
        u.avatar
      FROM channel_pro_members m
      LEFT JOIN users u ON m.user_id = u.id
      WHERE m.channel_id = ${channelId}
      ORDER BY m.member_level DESC, m.joined_at ASC
    `);

    // 获取在线状态
    const onlineResult = await db.execute(`
      SELECT user_id, is_online, last_active_at 
      FROM channel_pro_chat_online 
      WHERE chat_id = ${chatIdInt}
    `);
    const onlineMap = new Map(
      (onlineResult.rows || []).map((r: any) => [r.user_id, r])
    );

    // 获取禁言状态
    const muteResult = await db.execute(`
      SELECT user_id FROM channel_pro_chat_mutes 
      WHERE chat_id = ${chatIdInt} AND is_active = true
      AND (end_time IS NULL OR end_time > NOW())
    `);
    const mutedUserIds = new Set(
      (muteResult.rows || []).map((r: any) => r.user_id)
    );

    const members = (membersResult.rows || []).map((m: any) => {
      const onlineInfo = onlineMap.get(m.user_id);
      return {
        userId: m.user_id,
        username: m.username || '用户',
        avatar: m.avatar_url,
        isMember: m.is_member,
        memberTierId: m.member_tier_id,
        memberTierName: m.member_tier_name,
        memberBadge: m.member_badge,
        memberLevel: m.member_level,
        isOnline: onlineInfo?.is_online || false,
        lastActiveAt: onlineInfo?.last_active_at,
        isMuted: mutedUserIds.has(m.user_id)
      };
    });

    // 统计
    const onlineCount = members.filter(m => m.isOnline).length;
    const totalCount = members.length;

    return NextResponse.json({
      success: true,
      members,
      stats: {
        total: totalCount,
        online: onlineCount
      }
    });
  } catch (error) {
    console.error('获取成员列表失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * POST /api/channel-pro/[id]/chat/[chatId]/members
 * 禁言用户
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; chatId: string }> }
) {
  try {
    await ensureChatTables();
    const db = await getDb();
    const { id, chatId } = await params;
    const channelId = parseInt(id);
    const chatIdInt = parseInt(chatId);

    const body = await request.json();
    const { userId, targetUserId, reason, duration } = body;

    if (!userId || !targetUserId) {
      return NextResponse.json({ success: false, error: '缺少参数' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);
    const targetUserIdInt = parseInt(targetUserId);

    // 检查权限
    const channelResult = await db.execute(`
      SELECT owner_id FROM channel_pro WHERE id = ${channelId}
    `);
    const channel = channelResult.rows[0] as any;

    if (!channel) {
      return NextResponse.json({ success: false, error: '频道不存在' }, { status: 404 });
    }

    const isAdminResult = await db.execute(`
      SELECT id, role FROM channel_pro_admins 
      WHERE channel_id = ${channelId} AND user_id = ${userIdInt}
    `);
    const isOwner = Number(channel.owner_id) === userIdInt;
    const isAdmin = isAdminResult.rows.length > 0;

    if (!isOwner && !isAdmin) {
      return NextResponse.json({ success: false, error: '无权限禁言用户' }, { status: 403 });
    }

    // 不能禁言频道主
    if (Number(channel.owner_id) === targetUserIdInt) {
      return NextResponse.json({ success: false, error: '不能禁言频道主' }, { status: 400 });
    }

    // 检查目标用户是否有禁言豁免权
    const targetTierResult = await db.execute(`
      SELECT m.member_tier_id, t.mute_immunity 
      FROM channel_pro_members m
      LEFT JOIN channel_pro_member_tiers t ON m.member_tier_id = t.id
      WHERE m.channel_id = ${channelId} AND m.user_id = ${targetUserIdInt}
    `);
    const targetTier = targetTierResult.rows[0] as any;
    
    if (targetTier?.mute_immunity && !isOwner) {
      return NextResponse.json({ success: false, error: '该用户具有禁言豁免权' }, { status: 403 });
    }

    // 计算禁言结束时间
    let endTime: string | null = null;
    const durationMinutes = parseInt(duration) || 0;
    if (durationMinutes > 0) {
      const endDate = new Date(Date.now() + durationMinutes * 60 * 1000);
      endTime = endDate.toISOString();
    }

    // 插入或更新禁言记录
    const existingResult = await db.execute(`
      SELECT id FROM channel_pro_chat_mutes 
      WHERE chat_id = ${chatIdInt} AND user_id = ${targetUserIdInt}
    `);

    if (existingResult.rows.length > 0) {
      await db.execute(`
        UPDATE channel_pro_chat_mutes 
        SET reason = '${reason?.replace(/'/g, "''") || ''}',
            duration = ${durationMinutes},
            start_time = NOW(),
            end_time = ${endTime ? `'${endTime}'` : 'NULL'},
            is_active = true,
            muted_by = ${userIdInt}
        WHERE chat_id = ${chatIdInt} AND user_id = ${targetUserIdInt}
      `);
    } else {
      await db.execute(`
        INSERT INTO channel_pro_chat_mutes (
          chat_id, user_id, muted_by, reason, duration, start_time, end_time, is_active, created_at
        ) VALUES (
          ${chatIdInt}, ${targetUserIdInt}, ${userIdInt}, '${reason?.replace(/'/g, "''") || ''}',
          ${durationMinutes}, NOW(), ${endTime ? `'${endTime}'` : 'NULL'}, true, NOW()
        )
      `);
    }

    return NextResponse.json({ success: true, message: '禁言成功' });
  } catch (error) {
    console.error('禁言失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * DELETE /api/channel-pro/[id]/chat/[chatId]/members
 * 解除禁言
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; chatId: string }> }
) {
  try {
    const db = await getDb();
    const { id, chatId } = await params;
    const channelId = parseInt(id);
    const chatIdInt = parseInt(chatId);

    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const targetUserId = searchParams.get('targetUserId');

    if (!userId || !targetUserId) {
      return NextResponse.json({ success: false, error: '缺少参数' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);

    // 检查权限
    const channelResult = await db.execute(`
      SELECT owner_id FROM channel_pro WHERE id = ${channelId}
    `);
    const channel = channelResult.rows[0] as any;

    const isAdminResult = await db.execute(`
      SELECT id FROM channel_pro_admins 
      WHERE channel_id = ${channelId} AND user_id = ${userIdInt}
    `);
    const isOwner = Number(channel?.owner_id) === userIdInt;
    const isAdmin = isAdminResult.rows.length > 0;

    if (!isOwner && !isAdmin) {
      return NextResponse.json({ success: false, error: '无权限解除禁言' }, { status: 403 });
    }

    // 解除禁言
    await db.execute(`
      UPDATE channel_pro_chat_mutes 
      SET is_active = false 
      WHERE chat_id = ${chatIdInt} AND user_id = ${parseInt(targetUserId)}
    `);

    return NextResponse.json({ success: true, message: '已解除禁言' });
  } catch (error) {
    console.error('解除禁言失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
