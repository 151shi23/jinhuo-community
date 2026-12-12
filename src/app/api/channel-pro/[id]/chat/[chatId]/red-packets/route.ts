export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';

// 确保红包表存在
async function ensureRedPacketTables() {
  const db = await getDb();
  
  await db.execute(`
    CREATE TABLE IF NOT EXISTS channel_pro_red_packets (
      id SERIAL PRIMARY KEY,
      chat_id INTEGER NOT NULL,
      channel_id INTEGER NOT NULL,
      sender_id INTEGER NOT NULL,
      packet_type VARCHAR(20) DEFAULT 'normal',  -- normal(普通) / fixed(定额)
      total_amount INTEGER NOT NULL,  -- 总金额（🔥币）
      total_count INTEGER NOT NULL,  -- 红包数量
      remain_amount INTEGER DEFAULT 0,  -- 剩余金额
      remain_count INTEGER DEFAULT 0,  -- 剩余数量
      message TEXT,  -- 祝福语
      status VARCHAR(20) DEFAULT 'active',  -- active / completed / expired
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      expired_at TIMESTAMP,  -- 过期时间
      completed_at TIMESTAMP  -- 抢完时间
    )
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS channel_pro_red_packet_claims (
      id SERIAL PRIMARY KEY,
      packet_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      amount INTEGER NOT NULL,  -- 领取的金额
      claimed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(packet_id, user_id)
    )
  `);

  // 创建索引
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_red_packets_chat ON channel_pro_red_packets(chat_id)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_red_packet_claims_packet ON channel_pro_red_packet_claims(red_packet_id)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_red_packet_claims_user ON channel_pro_red_packet_claims(user_id)`);
}

/**
 * POST /api/channel-pro/[id]/chat/[chatId]/red-packets
 * 创建红包
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; chatId: string }> }
) {
  try {
    await ensureRedPacketTables();
    const db = await getDb();
    const { id, chatId } = await params;
    const channelId = parseInt(id);
    const chatIdInt = parseInt(chatId);

    const body = await request.json();
    const { userId, packetType, totalAmount, totalCount, message } = body;

    if (!userId || !totalAmount || !totalCount) {
      return NextResponse.json({ success: false, error: '缺少参数' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);

    // 验证参数
    if (totalCount < 1 || totalCount > 100) {
      return NextResponse.json({ success: false, error: '红包数量必须在1-100之间' }, { status: 400 });
    }

    if (totalAmount < totalCount) {
      return NextResponse.json({ success: false, error: '总金额不能少于红包数量' }, { status: 400 });
    }

    // 检查用户火币余额
    const userResult = await db.execute(`
      SELECT fire_coins FROM users WHERE id = ${userIdInt}
    `);
    const user = userResult.rows[0] as any;

    if (!user) {
      return NextResponse.json({ success: false, error: '用户不存在' }, { status: 404 });
    }

    if ((user.fire_coins || 0) < totalAmount) {
      return NextResponse.json({ success: false, error: '火币余额不足' }, { status: 400 });
    }

    // 扣除火币
    await db.execute(`
      UPDATE users SET fire_coins = fire_coins - ${totalAmount} WHERE id = ${userIdInt}
    `);

    // 计算过期时间（24小时后）
    const expiredAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    // 插入红包
    const result = await db.execute(`
      INSERT INTO channel_pro_red_packets (
        chat_id, sender_id, total_amount, count, 
        remain_amount, remain_count, message, created_at, expired_at
      ) VALUES (
        ${chatIdInt}, ${userIdInt}, 
        ${totalAmount}, ${totalCount}, 
        ${totalAmount}, ${totalCount}, 
        ${message ? `'${message.replace(/'/g, "''")}'` : 'NULL'}, 
        NOW(), '${expiredAt.toISOString()}'
      ) RETURNING id
    `);

    const packetId = (result.rows[0] as any)?.id;

    // 获取发送者信息
    const senderInfo = await db.execute(`
      SELECT username, avatar FROM users WHERE id = ${userIdInt}
    `);
    const sender = senderInfo.rows[0] as any;

    return NextResponse.json({
      success: true,
      packet: {
        id: packetId,
        senderId: userIdInt,
        senderName: sender?.username || 'Unknown',
        senderAvatar: sender?.avatar,
        packetType: packetType || 'normal',
        totalAmount,
        totalCount,
        remainAmount: totalAmount,
        remainCount: totalCount,
        message,
        createdAt: new Date().toISOString(),
        expiredAt: expiredAt.toISOString()
      }
    });
  } catch (error) {
    console.error('创建红包失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * GET /api/channel-pro/[id]/chat/[chatId]/red-packets/[packetId]
 * 获取红包详情
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; chatId: string }> }
) {
  try {
    await ensureRedPacketTables();
    const db = await getDb();
    const { id, chatId } = await params;
    const url = new URL(request.url);
    const packetId = url.searchParams.get('packetId');
    const userId = url.searchParams.get('userId');

    if (!packetId) {
      return NextResponse.json({ success: false, error: '缺少红包ID' }, { status: 400 });
    }

    const packetIdInt = parseInt(packetId);

    // 获取红包信息
    const packetResult = await db.execute(`
      SELECT * FROM channel_pro_red_packets WHERE id = ${packetIdInt}
    `);
    const packet = packetResult.rows[0] as any;

    if (!packet) {
      return NextResponse.json({ success: false, error: '红包不存在' }, { status: 404 });
    }

    // 检查是否过期
    const isExpired = new Date() > new Date(packet.expired_at);
    const isCompleted = packet.remain_count === 0;

    // 获取领取记录
    const claimsResult = await db.execute(`
      SELECT c.*, u.username, u.avatar
      FROM channel_pro_red_packet_claims c
      LEFT JOIN users u ON c.user_id = u.id
      WHERE c.red_packet_id = ${packetIdInt}
      ORDER BY c.claimed_at ASC
    `);
    const claims = claimsResult.rows || [];

    // 检查当前用户是否已领取
    let userClaim = null;
    if (userId) {
      const userClaimResult = await db.execute(`
        SELECT * FROM channel_pro_red_packet_claims 
        WHERE red_packet_id = ${packetIdInt} AND user_id = ${parseInt(userId)}
      `);
      userClaim = userClaimResult.rows[0] || null;
    }

    // 计算手气最佳
    const bestLuck = claims.length > 0 
      ? claims.reduce((max: any, curr: any) => curr.amount > max.amount ? curr : max)
      : null;

    return NextResponse.json({
      success: true,
      packet: {
        id: packet.id,
        senderId: packet.sender_id,
        packetType: 'normal',
        totalAmount: packet.total_amount,
        totalCount: packet.count,
        remainAmount: packet.remain_amount,
        remainCount: packet.remain_count,
        message: packet.message,
        status: isExpired ? 'expired' : (isCompleted ? 'completed' : 'active'),
        createdAt: packet.created_at,
        expiredAt: packet.expired_at
      },
      claims: claims.map((c: any) => ({
        userId: c.user_id,
        username: c.username || 'Unknown',
        avatar: c.avatar,
        amount: c.amount,
        claimedAt: c.claimed_at
      })),
      userClaim,
      bestLuck: bestLuck ? {
        userId: bestLuck.user_id,
        username: bestLuck.username,
        avatar: bestLuck.avatar,
        amount: bestLuck.amount
      } : null
    });
  } catch (error) {
    console.error('获取红包详情失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
