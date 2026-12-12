import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureChannelProTables } from '@/lib/db-channel-pro';

// 加入频道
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
    const { userId, inviteCode } = body;

    if (!userId) {
      return NextResponse.json({ success: false, error: '缺少用户ID' }, { status: 400 });
    }

    // 获取频道信息
    const channelResult = await db.execute(`
      SELECT cp.*, cps.entry_mode, cps.entry_price
      FROM channel_pro cp
      LEFT JOIN channel_pro_settings cps ON cps.channel_id = cp.id
      WHERE cp.id = ${channelId}
    `);

    if (channelResult.rows.length === 0) {
      return NextResponse.json({ success: false, error: '频道不存在' }, { status: 404 });
    }

    const channel = channelResult.rows[0] as any;

    if (channel.is_paused) {
      return NextResponse.json({ success: false, error: '频道暂停加入' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);

    // 检查黑名单
    const blacklistResult = await db.execute(`
      SELECT * FROM channel_pro_blacklist 
      WHERE channel_id = ${channelId} AND user_id = ${userIdInt}
    `);

    if (blacklistResult.rows.length > 0) {
      return NextResponse.json({ success: false, error: '您已被该频道拉黑' }, { status: 403 });
    }

    // 检查是否已经是成员
    const memberResult = await db.execute(`
      SELECT * FROM channel_pro_members 
      WHERE channel_id = ${channelId} AND user_id = ${userIdInt}
    `);

    if (memberResult.rows.length > 0) {
      return NextResponse.json({ success: true, message: '已经是成员', member: memberResult.rows[0] });
    }

    // 检查入会方式
    const entryMode = channel.entry_mode || 'free';
    const entryPrice = channel.entry_price || 0;

    // 检查邀请码（如果需要）
    if (entryMode === 'invite_only') {
      if (!inviteCode) {
        return NextResponse.json({ 
          success: false, 
          error: '需要邀请码',
          needInviteCode: true 
        }, { status: 400 });
      }

      const codeResult = await db.execute(`
        SELECT * FROM channel_pro_invite_codes 
        WHERE channel_id = ${channelId} AND code = '${inviteCode.replace(/'/g, "''")}'
      `);

      if (codeResult.rows.length === 0) {
        return NextResponse.json({ success: false, error: '邀请码无效' }, { status: 400 });
      }

      const code = codeResult.rows[0] as any;
      if (code.used_at || code.used_count >= code.max_uses) {
        return NextResponse.json({ success: false, error: '邀请码已使用' }, { status: 400 });
      }
    }

    // 需要付费
    if (entryMode === 'paid' && entryPrice > 0) {
      return NextResponse.json({ 
        success: false, 
        error: '需要付费',
        needPay: true,
        amount: entryPrice
      }, { status: 402 });
    }

    // 创建成员
    await db.execute(`
      INSERT INTO channel_pro_members (channel_id, user_id, is_member, joined_at)
      VALUES (${channelId}, ${userIdInt}, false, NOW())
    `);

    // 更新成员数
    await db.execute(`
      UPDATE channel_pro 
      SET member_count = member_count + 1, updated_at = NOW()
      WHERE id = ${channelId}
    `);

    // 更新该频道所有群聊的 member_count
    await db.execute(`
      UPDATE channel_pro_chats 
      SET member_count = (
        SELECT COUNT(*) FROM channel_pro_members WHERE channel_id = ${channelId}
      )
      WHERE channel_id = ${channelId}
    `);

    // 如果使用了邀请码，更新使用次数
    if (entryMode === 'invite_only' && inviteCode) {
      await db.execute(`
        UPDATE channel_pro_invite_codes 
        SET used_count = used_count + 1
        WHERE code = '${inviteCode.replace(/'/g, "''")}'
      `);
    }

    return NextResponse.json({ 
      success: true, 
      message: '加入成功'
    });
  } catch (error) {
    console.error('加入频道失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
