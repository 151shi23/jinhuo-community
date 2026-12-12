export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { 
  checkMessageFrequency, 
  checkDuplicateMessage, 
  checkSensitiveWords,
  ensureAntiSpamTables 
} from '@/lib/anti-spam';

// 确保群聊相关表存在
async function ensureChatTables() {
  const db = await getDb();
  
  await db.execute(`
    CREATE TABLE IF NOT EXISTS channel_pro_chat_messages (
      id SERIAL PRIMARY KEY,
      channel_id INTEGER NOT NULL,
      chat_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      content TEXT NOT NULL,
      message_type VARCHAR(20) DEFAULT 'text',
      reply_to INTEGER,
      mentions TEXT,
      image_url TEXT,
      is_pinned BOOLEAN DEFAULT false,
      is_deleted BOOLEAN DEFAULT false,
      deleted_by INTEGER,
      deleted_at TIMESTAMP,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS channel_pro_chat_reads (
      id SERIAL PRIMARY KEY,
      chat_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      last_read_message_id INTEGER DEFAULT 0,
      last_read_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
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

  // 创建索引
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_chat_messages_chat ON channel_pro_chat_messages(chat_id)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_chat_messages_created ON channel_pro_chat_messages(created_at DESC)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_chat_online_chat ON channel_pro_chat_online(chat_id)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_chat_reads_chat ON channel_pro_chat_reads(chat_id)`);
}

/**
 * GET /api/channel-pro/[id]/chat/[chatId]/messages
 * 获取群聊消息列表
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
    const before = searchParams.get('before'); // 获取此ID之前的消息（用于加载更多）
    const limit = parseInt(searchParams.get('limit') || '50');

    if (!userId) {
      return NextResponse.json({ success: false, error: '缺少用户ID' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);

    // 获取频道信息，检查用户是否是频道主
    const channelResult = await db.execute(`
      SELECT owner_id FROM channel_pro WHERE id = ${channelId}
    `);
    const channel = channelResult.rows[0] as any;
    const isOwner = channel?.owner_id === userIdInt;

    console.log('[ChatMessages] 权限检查:', {
      channelId,
      chatId: chatIdInt,
      userId: userIdInt,
      owner_id: channel?.owner_id,
      isOwner
    });

    // 检查用户是否是频道成员（频道主无需检查）
    let member: any = null;
    if (!isOwner) {
      const memberResult = await db.execute(`
        SELECT id, is_member, member_tier_id FROM channel_pro_members 
        WHERE channel_id = ${channelId} AND user_id = ${userIdInt}
      `);

      if (memberResult.rows.length === 0) {
        return NextResponse.json({ success: false, error: '请先加入频道' }, { status: 403 });
      }
      member = memberResult.rows[0] as any;
    } else {
      // 频道主自动视为成员
      member = { id: 0, is_member: true, member_tier_id: null };
    }

    // 检查群聊是否存在及权限
    const chatResult = await db.execute(`
      SELECT id, is_member_only, name FROM channel_pro_chats 
      WHERE id = ${chatIdInt} AND channel_id = ${channelId}
    `);
    const chat = chatResult.rows[0] as any;

    if (!chat) {
      return NextResponse.json({ success: false, error: '群聊不存在' }, { status: 404 });
    }

    // 检查会员权限（频道主豁免）
    if (chat.is_member_only && !isOwner) {
      if (!member.is_member) {
        return NextResponse.json({ success: false, error: '需要会员权限' }, { status: 403 });
      }
    }

    // 构建查询条件
    let whereClause = `chat_id = ${chatIdInt} AND is_deleted = false`;
    if (before) {
      whereClause += ` AND id < ${parseInt(before)}`;
    }

    // 获取消息
    const messagesResult = await db.execute(`
      SELECT 
        m.id,
        m.user_id,
        m.content,
        m.message_type,
        m.reply_to,
        m.mentions,
        m.image_url,
        m.is_pinned,
        m.created_at,
        u.username,
        u.avatar
      FROM channel_pro_chat_messages m
      LEFT JOIN users u ON m.user_id = u.id
      WHERE ${whereClause}
      ORDER BY m.created_at DESC
      LIMIT ${limit}
    `);

    // 获取置顶消息
    const pinnedResult = await db.execute(`
      SELECT 
        m.id,
        m.user_id,
        m.content,
        m.message_type,
        m.reply_to,
        m.mentions,
        m.image_url,
        m.is_pinned,
        m.created_at,
        u.username,
        u.avatar
      FROM channel_pro_chat_messages m
      LEFT JOIN users u ON m.user_id = u.id
      WHERE m.chat_id = ${chatIdInt} AND m.is_pinned = true AND m.is_deleted = false
      ORDER BY m.created_at DESC
      LIMIT 5
    `);

    // 获取用户已读位置
    const readResult = await db.execute(`
      SELECT last_read_message_id FROM channel_pro_chat_reads 
      WHERE chat_id = ${chatIdInt} AND user_id = ${userIdInt}
    `);
    const lastReadId = (readResult.rows[0] as any)?.last_read_message_id || 0;

    // 获取在线成员
    const onlineResult = await db.execute(`
      SELECT user_id FROM channel_pro_chat_online 
      WHERE chat_id = ${chatIdInt} AND is_online = true
    `);
    const onlineUserIds = (onlineResult.rows || []).map((r: any) => r.user_id);

    // 检查用户是否被禁言
    const muteResult = await db.execute(`
      SELECT id FROM channel_pro_chat_mutes 
      WHERE chat_id = ${chatIdInt} AND user_id = ${userIdInt} AND is_active = true
      AND (end_time IS NULL OR end_time > NOW())
    `);
    const isMuted = muteResult.rows.length > 0;

    // 更新用户在线状态
    await db.execute(`
      INSERT INTO channel_pro_chat_online (chat_id, user_id, is_online, last_active_at)
      VALUES (${chatIdInt}, ${userIdInt}, true, NOW())
      ON CONFLICT (chat_id, user_id) 
      DO UPDATE SET is_online = true, last_active_at = NOW()
    `);

    const formatMessage = (msg: any) => ({
      id: msg.id,
      userId: msg.user_id,
      username: msg.username || '用户',
      avatar: msg.avatar,
      content: msg.content,
      type: msg.message_type || 'text',
      replyTo: msg.reply_to,
      mentions: msg.mentions ? msg.mentions.split(',').map(Number) : [],
      imageUrl: msg.image_url,
      isPinned: msg.is_pinned,
      createdAt: msg.created_at,
      isOnline: onlineUserIds.includes(msg.user_id)
    });

    return NextResponse.json({
      success: true,
      chat: {
        id: chat.id,
        name: chat.name,
        isMemberOnly: chat.is_member_only
      },
      messages: (messagesResult.rows || []).map(formatMessage).reverse(),
      pinnedMessages: (pinnedResult.rows || []).map(formatMessage),
      lastReadId,
      onlineUserIds,
      isMuted
    });
  } catch (error) {
    console.error('获取消息失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * POST /api/channel-pro/[id]/chat/[chatId]/messages
 * 发送消息
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; chatId: string }> }
) {
  try {
    await ensureChatTables();
    await ensureAntiSpamTables();
    const db = await getDb();
    const { id, chatId } = await params;
    const channelId = parseInt(id);
    const chatIdInt = parseInt(chatId);

    const body = await request.json();
    const { userId, content, type, replyTo, mentions, imageUrl } = body;

    if (!userId || !content) {
      return NextResponse.json({ success: false, error: '缺少参数' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);

    // 防刷屏检查：消息频率
    const frequencyCheck = await checkMessageFrequency(channelId, userIdInt);
    if (!frequencyCheck.allowed) {
      return NextResponse.json({ 
        success: false, 
        error: frequencyCheck.reason || '发送频率过快' 
      }, { status: 429 });
    }

    // 防刷屏检查：重复内容
    const duplicateCheck = await checkDuplicateMessage(channelId, userIdInt, content);
    if (!duplicateCheck.allowed) {
      return NextResponse.json({ 
        success: false, 
        error: duplicateCheck.reason || '请勿重复发送相同内容' 
      }, { status: 400 });
    }

    // 防刷屏检查：敏感词
    const sensitiveCheck = checkSensitiveWords(content);
    if (!sensitiveCheck.allowed) {
      return NextResponse.json({ 
        success: false, 
        error: '消息包含敏感词汇',
        filteredContent: sensitiveCheck.filteredContent
      }, { status: 400 });
    }

    // 获取频道信息，检查用户是否是频道主
    const channelResult = await db.execute(`
      SELECT owner_id FROM channel_pro WHERE id = ${channelId}
    `);
    const channel = channelResult.rows[0] as any;
    const isOwner = channel?.owner_id === userIdInt;

    console.log('[ChatMessages POST] 权限检查:', {
      channelId,
      chatId: chatIdInt,
      userId: userIdInt,
      owner_id: channel?.owner_id,
      isOwner
    });

    // 检查用户是否是频道成员（频道主无需检查）
    let member: any = null;
    if (!isOwner) {
      const memberResult = await db.execute(`
        SELECT id, is_member, member_tier_id FROM channel_pro_members 
        WHERE channel_id = ${channelId} AND user_id = ${userIdInt}
      `);

      if (memberResult.rows.length === 0) {
        return NextResponse.json({ success: false, error: '请先加入频道' }, { status: 403 });
      }
      member = memberResult.rows[0] as any;
    } else {
      // 频道主自动视为成员
      member = { id: 0, is_member: true, member_tier_id: null };
    }

    // 检查群聊是否存在
    const chatResult = await db.execute(`
      SELECT id, is_member_only FROM channel_pro_chats 
      WHERE id = ${chatIdInt} AND channel_id = ${channelId}
    `);
    const chat = chatResult.rows[0] as any;

    if (!chat) {
      return NextResponse.json({ success: false, error: '群聊不存在' }, { status: 404 });
    }

    // 检查会员权限（频道主豁免）
    if (chat.is_member_only && !isOwner) {
      if (!member.is_member) {
        return NextResponse.json({ success: false, error: '需要会员权限' }, { status: 403 });
      }
    }

    // 检查是否被禁言（频道主豁免）
    if (!isOwner) {
      const muteResult = await db.execute(`
        SELECT id FROM channel_pro_chat_mutes 
        WHERE chat_id = ${chatIdInt} AND user_id = ${userIdInt} AND is_active = true
        AND (end_time IS NULL OR end_time > NOW())
      `);

      if (muteResult.rows.length > 0) {
        return NextResponse.json({ success: false, error: '您已被禁言，无法发送消息' }, { status: 403 });
      }

      // 检查频道禁言状态
      const channelMuteResult = await db.execute(`
        SELECT id FROM channel_pro_mutes 
        WHERE channel_id = ${channelId} AND user_id = ${userIdInt} AND is_active = true
        AND (end_time IS NULL OR end_time > NOW())
      `);

      if (channelMuteResult.rows.length > 0) {
        return NextResponse.json({ success: false, error: '您已被频道禁言，无法发送消息' }, { status: 403 });
      }

      // 检查会员是否有禁言豁免权
      if (member.member_tier_id) {
        const tierResult = await db.execute(`
          SELECT mute_immunity FROM channel_pro_member_tiers WHERE id = ${member.member_tier_id}
        `);
        const tier = tierResult.rows[0] as any;
        // 如果有禁言豁免，跳过禁言检查
        if (tier?.mute_immunity) {
          // 可以发送
        }
      }
    }

    // 插入消息
    const mentionsStr = mentions && mentions.length > 0 ? mentions.join(',') : null;
    
    const result = await db.execute(`
      INSERT INTO channel_pro_chat_messages (
        channel_id, chat_id, user_id, content, message_type, reply_to, mentions, image_url, created_at
      ) VALUES (
        ${channelId}, ${chatIdInt}, ${userIdInt}, '${content.replace(/'/g, "''")}',
        '${type || 'text'}', ${replyTo || 'NULL'}, ${mentionsStr ? `'${mentionsStr}'` : 'NULL'},
        ${imageUrl ? `'${imageUrl}'` : 'NULL'}, NOW()
      ) RETURNING id
    `);

    const messageId = (result.rows[0] as any)?.id;

    // 更新用户活跃时间
    await db.execute(`
      INSERT INTO channel_pro_chat_online (chat_id, user_id, is_online, last_active_at)
      VALUES (${chatIdInt}, ${userIdInt}, true, NOW())
      ON CONFLICT (chat_id, user_id) 
      DO UPDATE SET last_active_at = NOW()
    `);

    return NextResponse.json({
      success: true,
      message: {
        id: messageId,
        content,
        type: type || 'text',
        createdAt: new Date().toISOString()
      }
    });
  } catch (error) {
    console.error('发送消息失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * PATCH /api/channel-pro/[id]/chat/[chatId]/messages
 * 标记已读 / 置顶消息 / 撤回消息
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; chatId: string }> }
) {
  try {
    const db = await getDb();
    const { id, chatId } = await params;
    const chatIdInt = parseInt(chatId);

    const body = await request.json();
    const { userId, action, messageId, isPinned } = body;

    if (!userId || !action) {
      return NextResponse.json({ success: false, error: '缺少参数' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);

    switch (action) {
      case 'markRead': {
        // 标记已读
        await db.execute(`
          INSERT INTO channel_pro_chat_reads (chat_id, user_id, last_read_message_id, last_read_at)
          VALUES (${chatIdInt}, ${userIdInt}, ${messageId || 0}, NOW())
          ON CONFLICT (chat_id, user_id) 
          DO UPDATE SET last_read_message_id = ${messageId || 0}, last_read_at = NOW()
        `);
        return NextResponse.json({ success: true, message: '已标记已读' });
      }

      case 'pin': {
        // 置顶消息
        const messageIdInt = parseInt(messageId);
        
        // 检查权限
        const channelResult = await db.execute(`
          SELECT owner_id FROM channel_pro WHERE id = ${parseInt(id)}
        `);
        const channel = channelResult.rows[0] as any;

        const isAdminResult = await db.execute(`
          SELECT id FROM channel_pro_admins 
          WHERE channel_id = ${parseInt(id)} AND user_id = ${userIdInt}
        `);
        const isOwner = Number(channel?.owner_id) === userIdInt;
        const isAdmin = isAdminResult.rows.length > 0;

        if (!isOwner && !isAdmin) {
          return NextResponse.json({ success: false, error: '无权限置顶消息' }, { status: 403 });
        }

        await db.execute(`
          UPDATE channel_pro_chat_messages SET is_pinned = ${isPinned ? 'true' : 'false'}
          WHERE id = ${messageIdInt} AND chat_id = ${chatIdInt}
        `);

        return NextResponse.json({ success: true, message: isPinned ? '消息已置顶' : '已取消置顶' });
      }

      case 'recall': {
        // 撤回消息（2分钟内）
        const messageIdInt = parseInt(messageId);
        
        // 获取消息
        const msgResult = await db.execute(`
          SELECT user_id, created_at FROM channel_pro_chat_messages 
          WHERE id = ${messageIdInt} AND chat_id = ${chatIdInt}
        `);
        const msg = msgResult.rows[0] as any;

        if (!msg) {
          return NextResponse.json({ success: false, error: '消息不存在' }, { status: 404 });
        }

        // 检查是否是自己的消息
        if (Number(msg.user_id) !== userIdInt) {
          return NextResponse.json({ success: false, error: '只能撤回自己的消息' }, { status: 403 });
        }

        // 检查时间（2分钟内）
        const createdAt = new Date(msg.created_at);
        const now = new Date();
        const diffMinutes = (now.getTime() - createdAt.getTime()) / 60000;

        if (diffMinutes > 2) {
          return NextResponse.json({ success: false, error: '超过2分钟，无法撤回' }, { status: 400 });
        }

        await db.execute(`
          UPDATE channel_pro_chat_messages 
          SET content = '[消息已撤回]', message_type = 'recalled'
          WHERE id = ${messageIdInt} AND chat_id = ${chatIdInt}
        `);

        return NextResponse.json({ success: true, message: '消息已撤回' });
      }

      default:
        return NextResponse.json({ success: false, error: '未知操作' }, { status: 400 });
    }
  } catch (error) {
    console.error('操作失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * DELETE /api/channel-pro/[id]/chat/[chatId]/messages
 * 删除消息（管理员）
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
    const messageId = searchParams.get('messageId');

    if (!userId || !messageId) {
      return NextResponse.json({ success: false, error: '缺少参数' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);
    const messageIdInt = parseInt(messageId);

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
      return NextResponse.json({ success: false, error: '无权限删除消息' }, { status: 403 });
    }

    // 软删除消息
    await db.execute(`
      UPDATE channel_pro_chat_messages 
      SET is_deleted = true, deleted_by = ${userIdInt}, deleted_at = NOW()
      WHERE id = ${messageIdInt} AND chat_id = ${chatIdInt}
    `);

    return NextResponse.json({ success: true, message: '消息已删除' });
  } catch (error) {
    console.error('删除消息失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
