export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureChannelProTables } from '@/lib/db-channel-pro';

/**
 * GET /api/channel-pro/[id]/chat/[chatId]/settings
 * 获取群聊设置
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; chatId: string }> }
) {
  try {
    await ensureChannelProTables();
    const db = await getDb();
    const { id, chatId } = await params;
    const channelId = parseInt(id);
    const chatIdInt = parseInt(chatId);

    const result = await db.execute(`
      SELECT * FROM channel_pro_chats 
      WHERE id = ${chatIdInt} AND channel_id = ${channelId}
    `);

    if (result.rows.length === 0) {
      return NextResponse.json({ success: false, error: '群聊不存在' }, { status: 404 });
    }

    const chat = result.rows[0] as any;

    return NextResponse.json({
      success: true,
      settings: {
        id: chat.id,
        name: chat.name,
        description: chat.description,
        icon: chat.icon,
        isMemberOnly: chat.is_member_only,
        canVoice: chat.can_voice,
        voicePermission: chat.voice_permission,
        readReceiptMode: chat.read_receipt_mode,
        orderIndex: chat.order_index,
        memberCount: chat.member_count || 0
      }
    });
  } catch (error) {
    console.error('获取群聊设置失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * PUT /api/channel-pro/[id]/chat/[chatId]/settings
 * 更新群聊设置
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; chatId: string }> }
) {
  try {
    await ensureChannelProTables();
    const db = await getDb();
    const { id, chatId } = await params;
    const channelId = parseInt(id);
    const chatIdInt = parseInt(chatId);

    const body = await request.json();
    const { userId, name, description, icon, isMemberOnly, canVoice, voicePermission, readReceiptMode } = body;

    if (!userId) {
      return NextResponse.json({ success: false, error: '缺少用户ID' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);

    // 检查权限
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
      return NextResponse.json({ success: false, error: '无权限修改群聊设置' }, { status: 403 });
    }

    // 构建更新语句
    const updates: string[] = [];
    if (name !== undefined) updates.push(`name = '${name.replace(/'/g, "''")}'`);
    if (description !== undefined) updates.push(`description = ${description ? `'${description.replace(/'/g, "''")}'` : 'NULL'}`);
    if (icon !== undefined) updates.push(`icon = ${icon ? `'${icon}'` : 'NULL'}`);
    if (isMemberOnly !== undefined) updates.push(`is_member_only = ${isMemberOnly ? 'true' : 'false'}`);
    if (canVoice !== undefined) updates.push(`can_voice = ${canVoice ? 'true' : 'false'}`);
    if (voicePermission !== undefined) updates.push(`voice_permission = '${voicePermission}'`);
    if (readReceiptMode !== undefined) updates.push(`read_receipt_mode = '${readReceiptMode}'`);

    if (updates.length === 0) {
      return NextResponse.json({ success: false, error: '没有更新内容' }, { status: 400 });
    }

    await db.execute(`
      UPDATE channel_pro_chats 
      SET ${updates.join(', ')}
      WHERE id = ${chatIdInt} AND channel_id = ${channelId}
    `);

    return NextResponse.json({
      success: true,
      message: '群聊设置已更新'
    });
  } catch (error) {
    console.error('更新群聊设置失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * POST /api/channel-pro/[id]/chat/[chatId]/announcement
 * 设置群聊公告
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; chatId: string }> }
) {
  try {
    const db = await getDb();
    const { id, chatId } = await params;
    const channelId = parseInt(id);
    const chatIdInt = parseInt(chatId);

    const body = await request.json();
    const { userId, content } = body;

    if (!userId) {
      return NextResponse.json({ success: false, error: '缺少用户ID' }, { status: 400 });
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
    const isOwner = Number(channel.owner_id) === userIdInt;
    const isAdmin = isAdminResult.rows.length > 0;

    if (!isOwner && !isAdmin) {
      return NextResponse.json({ success: false, error: '无权限设置公告' }, { status: 403 });
    }

    // 检查群聊是否存在
    const chatResult = await db.execute(`
      SELECT id FROM channel_pro_chats WHERE id = ${chatIdInt}
    `);

    if (chatResult.rows.length === 0) {
      return NextResponse.json({ success: false, error: '群聊不存在' }, { status: 404 });
    }

    // 使用description字段存储公告（可以改为专门的announcement字段）
    if (content !== undefined) {
      await db.execute(`
        UPDATE channel_pro_chats 
        SET description = ${content ? `'${content.replace(/'/g, "''")}'` : 'NULL'}
        WHERE id = ${chatIdInt}
      `);
    }

    return NextResponse.json({
      success: true,
      message: content ? '公告已设置' : '公告已清除'
    });
  } catch (error) {
    console.error('设置群聊公告失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * GET /api/channel-pro/[id]/chat/[chatId]/statistics
 * 获取群聊统计数据
 */
export async function GETStatistics(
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

    if (!userId) {
      return NextResponse.json({ success: false, error: '缺少用户ID' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);

    // 检查权限
    const memberResult = await db.execute(`
      SELECT id FROM channel_pro_members 
      WHERE channel_id = ${channelId} AND user_id = ${userIdInt}
    `);

    if (memberResult.rows.length === 0) {
      return NextResponse.json({ success: false, error: '无权限查看统计' }, { status: 403 });
    }

    // 获取消息统计
    const messageCountResult = await db.execute(`
      SELECT COUNT(*) as count FROM channel_pro_chat_messages
      WHERE chat_id = ${chatIdInt}
    `);
    const totalMessages = (messageCountResult.rows[0] as any)?.count || 0;

    // 获取今日消息数
    const todayMessagesResult = await db.execute(`
      SELECT COUNT(*) as count FROM channel_pro_chat_messages
      WHERE chat_id = ${chatIdInt} AND DATE(created_at) = CURRENT_DATE
    `);
    const todayMessages = (todayMessagesResult.rows[0] as any)?.count || 0;

    // 获取活跃用户数（最近7天发过消息的用户）
    const activeUsersResult = await db.execute(`
      SELECT COUNT(DISTINCT user_id) as count FROM channel_pro_chat_messages
      WHERE chat_id = ${chatIdInt} AND created_at > NOW() - INTERVAL '7 days'
    `);
    const activeUsers = (activeUsersResult.rows[0] as any)?.count || 0;

    // 获取发消息最多的用户（Top 5）
    const topUsersResult = await db.execute(`
      SELECT m.user_id, u.username, COUNT(*) as message_count
      FROM channel_pro_chat_messages m
      LEFT JOIN users u ON m.user_id = u.id
      WHERE m.chat_id = ${chatIdInt}
      GROUP BY m.user_id, u.username
      ORDER BY message_count DESC
      LIMIT 5
    `);
    const topUsers = topUsersResult.rows || [];

    return NextResponse.json({
      success: true,
      statistics: {
        totalMessages,
        todayMessages,
        activeUsers,
        topUsers: topUsers.map((u: any) => ({
          userId: u.user_id,
          username: u.username || 'Unknown',
          messageCount: u.message_count
        }))
      }
    });
  } catch (error) {
    console.error('获取群聊统计失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
