export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb, S3Storage } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';
import { JWT, maskEmail } from '@/lib/security';
import { guardFeature } from '@/lib/aegis/punish';

// 初始化 S3Storage
const s3Storage = new S3Storage({
  endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
  accessKey: "",
  secretKey: "",
  bucketName: process.env.COZE_BUCKET_NAME,
  region: "cn-beijing",
});

/**
 * 获取聊天消息列表
 */
export async function GET(request: NextRequest) {
  try {
    await ensureAllTables();
    const db = await getDb();

    const { searchParams } = new URL(request.url);
    const limit = parseInt(searchParams.get('limit') || '50');
    const before = searchParams.get('before'); // 获取此ID之前的消息（用于加载更多）
    const userId = searchParams.get('userId'); // 当前用户ID，用于判断已读状态

    let query = `
      SELECT 
        m.id,
        m.user_id,
        m.content,
        m.voice_url,
        m.voice_duration,
        m.reply_to_id,
        m.reply_to_content,
        m.created_at,
        u.username,
        u.avatar
      FROM chat_messages m
      LEFT JOIN users u ON m.user_id = u.id
    `;

    const conditions: string[] = [];
    const params: any[] = [];

    if (before) {
      conditions.push(`m.id < ${parseInt(before)}`);
    }

    if (conditions.length > 0) {
      query += ` WHERE ${conditions.join(' AND ')}`;
    }

    query += ` ORDER BY m.created_at DESC LIMIT ${limit}`;

    const result = await db.execute(query);

    // 反转顺序，让最新消息在底部
    let messages = (result?.rows || []).reverse();

    // 如果有用户ID，获取已读状态
    if (userId) {
      const messageIds = messages.map((m: any) => m.id);
      if (messageIds.length > 0) {
        const readResult = await db.execute(`
          SELECT message_id FROM chat_reads 
          WHERE user_id = ${parseInt(userId)} 
          AND message_id IN (${messageIds.join(',')})
        `);
        const readIds = new Set((readResult?.rows || []).map((r: any) => r.message_id));

        messages = messages.map((m: any) => ({
          ...m,
          isRead: m.user_id === parseInt(userId) || readIds.has(m.id),
        }));
      }
    }

    // 处理头像URL
    const processedMessages = await Promise.all(messages.map(async (msg: any) => {
      let avatarUrl = msg.avatar as string | null;
      if (avatarUrl && typeof avatarUrl === 'string' && !avatarUrl.startsWith('http')) {
        try {
          avatarUrl = await s3Storage.generatePresignedUrl({
            key: avatarUrl,
            expireTime: 86400,
          });
        } catch (e) {
          avatarUrl = null;
        }
      }

      // 处理语音URL
      let voiceUrl = msg.voice_url as string | null;
      if (voiceUrl && typeof voiceUrl === 'string' && !voiceUrl.startsWith('http')) {
        try {
          voiceUrl = await s3Storage.generatePresignedUrl({
            key: voiceUrl,
            expireTime: 86400,
          });
        } catch (e) {
          voiceUrl = null;
        }
      }

      return {
        id: msg.id,
        userId: msg.user_id,
        content: msg.content,
        voiceUrl: voiceUrl,
        voiceDuration: msg.voice_duration,
        replyToId: msg.reply_to_id,
        replyToContent: msg.reply_to_content,
        createdAt: msg.created_at ? String(msg.created_at).replace(' ', 'T') : null,
        user: {
          id: msg.user_id,
          username: msg.username || maskEmail(msg.email || '') || '用户',
          avatar: avatarUrl,
        },
        isRead: msg.isRead ?? true,
      };
    }));

    return NextResponse.json({
      success: true,
      messages: processedMessages,
    });
  } catch (error) {
    console.error('获取聊天消息失败:', error);
    return NextResponse.json(
      { error: '获取聊天消息失败' },
      { status: 500 }
    );
  }
}

/**
 * 发送聊天消息
 */
export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();
    const db = await getDb();

    const body = await request.json();
    const { userId, content, voiceUrl, voiceDuration, replyToId, replyToContent } = body;

    // 优先使用 Authorization 头中的登录态，兼容旧客户端的 body.userId
    const authHeader = request.headers.get('authorization');
    let safeUserId: number | null = null;
    if (authHeader?.startsWith('Bearer ')) {
      try {
        const payload = (await JWT.verify(authHeader.slice(7))) as { userId: number } | null;
        if (payload?.userId) safeUserId = Number(payload.userId);
      } catch { /* token 无效，回退 body.userId */ }
    }
    if (!safeUserId && userId) safeUserId = Number(userId);
    if (!safeUserId) {
      return NextResponse.json(
        { error: '缺少用户ID' },
        { status: 400 }
      );
    }

    // AEGIS 处罚检查：聊天室发言限制
    const aegisChatDenial = await guardFeature(safeUserId, 'chat_send');
    if (aegisChatDenial) return aegisChatDenial;

    if (!content && !voiceUrl) {
      return NextResponse.json(
        { error: '消息内容或语音不能为空' },
        { status: 400 }
      );
    }

    // 插入消息
    const result = await db.execute(`
      INSERT INTO chat_messages (user_id, content, voice_url, voice_duration, reply_to_id, reply_to_content)
      VALUES (${safeUserId}, ${content ? `'${content.replace(/'/g, "''")}'` : 'NULL'}, 
              ${voiceUrl ? `'${voiceUrl}'` : 'NULL'}, 
              ${voiceDuration || 'NULL'}, 
              ${replyToId || 'NULL'}, 
              ${replyToContent ? `'${replyToContent.replace(/'/g, "''")}'` : 'NULL'})
      RETURNING *
    `);

    const message = result?.rows?.[0];

    // 获取用户信息
    const userResult = await db.execute(`
      SELECT id, username, email, avatar FROM users WHERE id = ${safeUserId}
    `);
    const user = userResult?.rows?.[0];

    // 处理头像URL
    let avatarUrl = user?.avatar as string | null;
    if (avatarUrl && typeof avatarUrl === 'string' && !avatarUrl.startsWith('http')) {
      try {
        avatarUrl = await s3Storage.generatePresignedUrl({
          key: avatarUrl,
          expireTime: 86400,
        });
      } catch (e) {
        avatarUrl = null;
      }
    }

    // 处理语音URL
    let processedVoiceUrl = message.voice_url as string | null;
    if (processedVoiceUrl && typeof processedVoiceUrl === 'string' && !processedVoiceUrl.startsWith('http')) {
      try {
        processedVoiceUrl = await s3Storage.generatePresignedUrl({
          key: processedVoiceUrl,
          expireTime: 86400,
        });
      } catch (e) {
        processedVoiceUrl = null;
      }
    }

    const userEmail = user?.email as string | undefined;
    return NextResponse.json({
      success: true,
      message: {
        id: message.id,
        userId: message.user_id,
        content: message.content,
        voiceUrl: processedVoiceUrl,
        voiceDuration: message.voice_duration,
        replyToId: message.reply_to_id,
        replyToContent: message.reply_to_content,
        createdAt: message.created_at ? String(message.created_at).replace(' ', 'T') : null,
        user: {
          id: user?.id,
          username: user?.username || (userEmail ? userEmail.split('@')[0] : '用户'),
          avatar: avatarUrl,
        },
        isRead: true,
      },
    });
  } catch (error) {
    console.error('发送聊天消息失败:', error);
    return NextResponse.json(
      { error: '发送聊天消息失败' },
      { status: 500 }
    );
  }
}

/**
 * 清除所有聊天消息（用于定时任务）
 */
export async function DELETE(request: NextRequest) {
  try {
    await ensureAllTables();
    const db = await getDb();

    // 检查是否是授权的清除请求（通过特定的header或token）
    const authHeader = request.headers.get('x-clear-auth');
    const expectedAuth = process.env.CHAT_CLEAR_SECRET || 'daily-clear-2024';

    if (authHeader !== expectedAuth) {
      return NextResponse.json(
        { error: '无权限清除消息' },
        { status: 403 }
      );
    }

    // 清除所有消息
    await db.execute(`DELETE FROM chat_reads`);
    await db.execute(`DELETE FROM chat_messages`);

    return NextResponse.json({
      success: true,
      message: '聊天记录已清除',
    });
  } catch (error) {
    console.error('清除聊天消息失败:', error);
    return NextResponse.json(
      { error: '清除聊天消息失败' },
      { status: 500 }
    );
  }
}
