import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';
import { ensureChannelProTables } from '@/lib/db-channel-pro';

// 封禁频道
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
    const { userId, reason } = body;
    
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

    // 添加封禁记录
    await db.execute(`
      INSERT INTO channel_pro_bans (channel_id, reason, banned_by)
      VALUES (${channelId}, '${reason.replace(/'/g, "''")}', ${parseInt(userId)})
      ON CONFLICT (channel_id) DO UPDATE SET reason = EXCLUDED.reason, banned_by = EXCLUDED.banned_by
    `);

    // 更新频道状态
    await db.execute(`
      UPDATE channel_pro SET is_active = false, is_paused = true WHERE id = ${channelId}
    `);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('封禁频道失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

// 解封频道
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureChannelProTables();
    const db = await getDb();
    const { id } = await params;
    const channelId = parseInt(id);
    
    const userId = request.nextUrl.searchParams.get('userId');
    
    // 验证管理员权限
    const userResult = await db.execute(`
      SELECT email FROM users WHERE id = ${parseInt(userId || '0')}
    `);
    const userEmail = (userResult.rows[0] as any)?.email;
    
    if (!ADMIN_EMAILS.includes(userEmail)) {
      return NextResponse.json({ success: false, error: '无权限' }, { status: 403 });
    }

    // 移除封禁记录
    await db.execute(`
      DELETE FROM channel_pro_bans WHERE channel_id = ${channelId}
    `);

    // 恢复频道状态
    await db.execute(`
      UPDATE channel_pro SET is_active = true, is_paused = false WHERE id = ${channelId}
    `);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('解封频道失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
