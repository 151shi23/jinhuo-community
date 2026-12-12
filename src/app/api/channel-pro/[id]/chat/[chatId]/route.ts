/**
 * 群聊消息API
 * 获取消息列表、发送消息
 */

export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureChannelProTables } from '@/lib/db-channel-pro';

// GET: 获取消息列表
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; chatId: string }> }
) {
  try {
    await ensureChannelProTables();
    const db = await getDb();
    const { id, chatId } = await params;
    const channelId = parseInt(id);
    const chatIdNum = parseInt(chatId);

    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get('limit') || '50');
    const before = searchParams.get('before'); // 获取此ID之前的消息

    // 验证群聊属于该频道
    const chatResult = await db.execute(`
      SELECT * FROM channel_pro_chats 
      WHERE id = ${chatIdNum} AND channel_id = ${channelId}
    `);

    if (chatResult.rows.length === 0) {
      return NextResponse.json({ success: false, error: '群聊不存在' }, { status: 404 });
    }

    // 构建查询
    let query = `
      SELECT 
        m.*,
        u.username,
        u.avatar_url
      FROM channel_pro_messages m
      LEFT JOIN users u ON m.user_id = u.id
      WHERE m.chat_id = ${chatIdNum}
    `;

    if (before) {
      query += ` AND m.id < ${parseInt(before)}`;
    }

    query += ` ORDER BY m.created_at DESC LIMIT ${limit}`;

    const result = await db.execute(query);

    // 反转顺序，使最新消息在底部
    const messages = result.rows.reverse().map((row: any) => ({
      id: row.id,
      chat_id: row.chat_id,
      user_id: row.user_id,
      username: row.username || '未知用户',
      avatar_url: row.avatar_url,
      content: row.content,
      message_type: row.message_type,
      media_url: row.media_url,
      red_packet_id: row.red_packet_id,
      reply_to: row.reply_to,
      is_pinned: row.is_pinned,
      created_at: row.created_at
    }));

    return NextResponse.json({
      success: true,
      messages
    });
  } catch (error) {
    console.error('获取消息失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

// POST: 发送消息
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; chatId: string }> }
) {
  try {
    await ensureChannelProTables();
    const db = await getDb();
    const { id, chatId } = await params;
    const channelId = parseInt(id);
    const chatIdNum = parseInt(chatId);
    const body = await request.json();

    const { userId, content, messageType = 'text', mediaUrl, replyTo } = body;

    if (!userId) {
      return NextResponse.json({ success: false, error: '请先登录' }, { status: 401 });
    }

    if (!content && !mediaUrl) {
      return NextResponse.json({ success: false, error: '消息内容不能为空' }, { status: 400 });
    }

    // 验证群聊属于该频道
    const chatResult = await db.execute(`
      SELECT * FROM channel_pro_chats 
      WHERE id = ${chatIdNum} AND channel_id = ${channelId}
    `);

    if (chatResult.rows.length === 0) {
      return NextResponse.json({ success: false, error: '群聊不存在' }, { status: 404 });
    }

    // 验证用户是否是频道成员
    const memberResult = await db.execute(`
      SELECT * FROM channel_pro_members 
      WHERE channel_id = ${channelId} AND user_id = ${userId}
    `);

    if (memberResult.rows.length === 0) {
      return NextResponse.json({ success: false, error: '您不是该频道成员' }, { status: 403 });
    }

    // 检查黑名单
    const blacklistResult = await db.execute(`
      SELECT * FROM channel_pro_blacklist 
      WHERE channel_id = ${channelId} AND user_id = ${userId}
    `);

    if (blacklistResult.rows.length > 0) {
      return NextResponse.json({ success: false, error: '您已被该频道拉黑' }, { status: 403 });
    }

    // TODO: 检查发言间隔限制

    // 插入消息
    const insertResult = await db.execute(`
      INSERT INTO channel_pro_messages (chat_id, user_id, content, message_type, media_url, reply_to)
      VALUES (${chatIdNum}, ${userId}, '${content?.replace(/'/g, "''") || ''}', '${messageType}', ${mediaUrl ? `'${mediaUrl}'` : 'NULL'}, ${replyTo || 'NULL'})
      RETURNING *
    `);

    const message = insertResult.rows[0] as any;

    // 获取用户信息
    const userResult = await db.execute(`
      SELECT username, avatar_url FROM users WHERE id = ${userId}
    `);
    const user = userResult.rows[0] as any;

    return NextResponse.json({
      success: true,
      message: {
        id: message.id,
        chat_id: message.chat_id,
        user_id: message.user_id,
        username: user?.username || '未知用户',
        avatar_url: user?.avatar_url,
        content: message.content,
        message_type: message.message_type,
        media_url: message.media_url,
        reply_to: message.reply_to,
        is_pinned: message.is_pinned,
        created_at: message.created_at
      }
    });
  } catch (error) {
    console.error('发送消息失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
