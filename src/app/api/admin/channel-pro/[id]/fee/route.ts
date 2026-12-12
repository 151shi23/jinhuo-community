import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';
import { ensureChannelProTables } from '@/lib/db-channel-pro';

// 设置频道月费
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
    const { userId, monthlyFee } = body;
    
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

    // 检查设置是否存在
    const settingsResult = await db.execute(`
      SELECT id FROM channel_pro_settings WHERE channel_id = ${channelId}
    `);

    if (settingsResult.rows.length === 0) {
      // 创建新设置
      await db.execute(`
        INSERT INTO channel_pro_settings (channel_id, member_price)
        VALUES (${channelId}, ${monthlyFee})
      `);
    } else {
      // 更新现有设置
      await db.execute(`
        UPDATE channel_pro_settings SET member_price = ${monthlyFee} WHERE channel_id = ${channelId}
      `);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('设置月费失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
