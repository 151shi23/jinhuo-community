import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';
import { ensureChannelProTables } from '@/lib/db-channel-pro';

// 删除频道（管理员）
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureChannelProTables();
    const db = await getDb();
    const { id } = await params;
    const channelId = parseInt(id);
    
    const body = await request.json();
    const { userId } = body;
    
    // 验证管理员权限
    const userResult = await db.execute(`
      SELECT email FROM users WHERE id = ${parseInt(userId)}
    `);
    const userEmail = (userResult.rows[0] as any)?.email;
    
    if (!ADMIN_EMAILS.includes(userEmail)) {
      return NextResponse.json({ success: false, error: '无权限' }, { status: 403 });
    }

    // 验证频道是否存在
    const channelResult = await db.execute(`
      SELECT id FROM channel_pro WHERE id = ${channelId}
    `);
    
    if (channelResult.rows.length === 0) {
      return NextResponse.json({ success: false, error: '频道不存在' }, { status: 404 });
    }

    // 删除所有关联数据
    // 1. 删除红包领取记录
    await db.execute(`
      DELETE FROM channel_pro_red_packet_claims 
      WHERE red_packet_id IN (
        SELECT id FROM channel_pro_red_packets 
        WHERE chat_id IN (SELECT id FROM channel_pro_chats WHERE channel_id = ${channelId})
      )
    `);

    // 2. 删除红包
    await db.execute(`
      DELETE FROM channel_pro_red_packets 
      WHERE chat_id IN (SELECT id FROM channel_pro_chats WHERE channel_id = ${channelId})
    `);

    // 3. 删除消息已读记录
    await db.execute(`
      DELETE FROM channel_pro_message_reads 
      WHERE message_id IN (
        SELECT id FROM channel_pro_messages 
        WHERE chat_id IN (SELECT id FROM channel_pro_chats WHERE channel_id = ${channelId})
      )
    `);

    // 4. 删除消息
    await db.execute(`
      DELETE FROM channel_pro_messages 
      WHERE chat_id IN (SELECT id FROM channel_pro_chats WHERE channel_id = ${channelId})
    `);

    // 5. 删除商品相关
    await db.execute(`
      DELETE FROM channel_pro_product_keys 
      WHERE product_id IN (SELECT id FROM channel_pro_shop_products WHERE channel_id = ${channelId})
    `);
    await db.execute(`
      DELETE FROM channel_pro_product_images 
      WHERE product_id IN (SELECT id FROM channel_pro_shop_products WHERE channel_id = ${channelId})
    `);
    await db.execute(`
      DELETE FROM channel_pro_product_links 
      WHERE product_id IN (SELECT id FROM channel_pro_shop_products WHERE channel_id = ${channelId})
    `);

    // 6. 删除订单
    await db.execute(`DELETE FROM channel_pro_shop_orders WHERE channel_id = ${channelId}`);

    // 7. 删除商品
    await db.execute(`DELETE FROM channel_pro_shop_products WHERE channel_id = ${channelId}`);

    // 8. 删除收益记录
    await db.execute(`DELETE FROM channel_pro_earnings WHERE channel_id = ${channelId}`);

    // 9. 删除群聊
    await db.execute(`DELETE FROM channel_pro_chats WHERE channel_id = ${channelId}`);

    // 10. 删除板块
    await db.execute(`DELETE FROM channel_pro_boards WHERE channel_id = ${channelId}`);

    // 11. 删除成员
    await db.execute(`DELETE FROM channel_pro_members WHERE channel_id = ${channelId}`);

    // 12. 删除管理员
    await db.execute(`DELETE FROM channel_pro_admins WHERE channel_id = ${channelId}`);

    // 13. 删除黑名单
    await db.execute(`DELETE FROM channel_pro_blacklist WHERE channel_id = ${channelId}`);

    // 14. 删除邀请码
    await db.execute(`DELETE FROM channel_pro_invite_codes WHERE channel_id = ${channelId}`);

    // 15. 删除会员等级
    await db.execute(`DELETE FROM channel_pro_member_tiers WHERE channel_id = ${channelId}`);

    // 16. 删除设置
    await db.execute(`DELETE FROM channel_pro_settings WHERE channel_id = ${channelId}`);

    // 17. 删除认证
    await db.execute(`DELETE FROM channel_pro_certifications WHERE channel_id = ${channelId}`);

    // 18. 删除封禁记录
    await db.execute(`DELETE FROM channel_pro_bans WHERE channel_id = ${channelId}`);

    // 19. 删除频道主表
    await db.execute(`DELETE FROM channel_pro WHERE id = ${channelId}`);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('删除频道失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
