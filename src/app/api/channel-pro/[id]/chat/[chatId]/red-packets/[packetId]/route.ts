export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';

/**
 * POST /api/channel-pro/[id]/chat/[chatId]/red-packets/[packetId]
 * 领取红包
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; chatId: string; packetId: string }> }
) {
  try {
    const db = await getDb();
    const { id, chatId, packetId } = await params;
    const body = await request.json();
    const { userId } = body;

    if (!userId) {
      return NextResponse.json({ success: false, error: '缺少用户ID' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);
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
    if (new Date() > new Date(packet.expired_at)) {
      return NextResponse.json({ success: false, error: '红包已过期' }, { status: 400 });
    }

    // 检查是否已被抢完
    if (packet.remain_count <= 0 || packet.status === 'completed') {
      return NextResponse.json({ success: false, error: '红包已被抢完' }, { status: 400 });
    }

    // 检查是否已领取
    const existingClaimResult = await db.execute(`
      SELECT id FROM channel_pro_red_packet_claims 
      WHERE red_packet_id = ${packetIdInt} AND user_id = ${userIdInt}
    `);

    if (existingClaimResult.rows.length > 0) {
      return NextResponse.json({ success: false, error: '您已领取过该红包' }, { status: 400 });
    }

    // 检查是否是自己发的红包
    if (packet.sender_id === userIdInt) {
      return NextResponse.json({ success: false, error: '不能领取自己发的红包' }, { status: 400 });
    }

    // 计算领取金额
    let claimAmount = 0;

    // 普通红包：随机金额
    const remainingAmount = packet.remain_amount;
    const remainingCount = packet.remain_count;

    if (remainingCount === 1) {
      // 最后一个红包，领取剩余所有金额
      claimAmount = remainingAmount;
    } else {
      // 随机金额：保证至少1，最多不超过剩余金额减去剩余数量+1
      const minAmount = 1;
      const maxAmount = remainingAmount - (remainingCount - 1);
      claimAmount = Math.floor(Math.random() * (maxAmount - minAmount + 1)) + minAmount;
    }

    // 开始事务
    await db.execute('BEGIN');

    try {
      // 插入领取记录
      await db.execute(`
        INSERT INTO channel_pro_red_packet_claims (red_packet_id, user_id, amount, claimed_at)
        VALUES (${packetIdInt}, ${userIdInt}, ${claimAmount}, NOW())
      `);

      // 增加用户火币余额
      await db.execute(`
        UPDATE users SET fire_coins = fire_coins + ${claimAmount} WHERE id = ${userIdInt}
      `);

    // 更新红包状态
    const newRemainCount = packet.remain_count - 1;
    const newRemainAmount = packet.remain_amount - claimAmount;

    await db.execute(`
      UPDATE channel_pro_red_packets
      SET remain_count = ${newRemainCount},
          remain_amount = ${newRemainAmount}
      WHERE id = ${packetIdInt}
    `);

      await db.execute('COMMIT');

      // 获取用户信息
      const userInfo = await db.execute(`
        SELECT username, avatar FROM users WHERE id = ${userIdInt}
      `);
      const user = userInfo.rows[0] as any;

      return NextResponse.json({
        success: true,
        claim: {
          packetId: packetIdInt,
          userId: userIdInt,
          username: user?.username || 'Unknown',
          avatar: user?.avatar,
          amount: claimAmount,
          claimedAt: new Date().toISOString()
        },
        packet: {
          remainCount: newRemainCount,
          remainAmount: newRemainAmount,
          status: newRemainCount === 0 ? 'completed' : 'active'
        }
      });
    } catch (error) {
      await db.execute('ROLLBACK');
      throw error;
    }
  } catch (error) {
    console.error('领取红包失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * GET /api/channel-pro/[id]/chat/[chatId]/red-packets/[packetId]/claims
 * 获取红包领取记录
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string; chatId: string; packetId: string }> }
) {
  try {
    const db = await getDb();
    const { packetId } = await params;
    const packetIdInt = parseInt(packetId);

    const result = await db.execute(`
      SELECT c.*, u.username, u.avatar
      FROM channel_pro_red_packet_claims c
      LEFT JOIN users u ON c.user_id = u.id
      WHERE c.red_packet_id = ${packetIdInt}
      ORDER BY c.amount DESC, c.claimed_at ASC
    `);

    const claims = (result.rows || []).map((c: any) => ({
      userId: c.user_id,
      username: c.username || 'Unknown',
      avatar: c.avatar,
      amount: c.amount,
      claimedAt: c.claimed_at
    }));

    // 计算统计数据
    const totalClaimed = claims.reduce((sum: number, c: any) => sum + c.amount, 0);
    const bestLuck = claims.length > 0 ? claims[0] : null;

    return NextResponse.json({
      success: true,
      claims,
      stats: {
        totalClaimed,
        totalClaims: claims.length,
        bestLuck
      }
    });
  } catch (error) {
    console.error('获取领取记录失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
