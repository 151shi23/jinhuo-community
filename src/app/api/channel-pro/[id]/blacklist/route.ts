/**
 * 黑名单管理API
 * 获取、添加、移除黑名单
 */

export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureChannelProTables } from '@/lib/db-channel-pro';

// GET: 获取黑名单列表
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureChannelProTables();
    const db = await getDb();
    const { id } = await params;
    const channelId = parseInt(id);

    const result = await db.execute(`
      SELECT 
        b.*,
        u.username
      FROM channel_pro_blacklist b
      LEFT JOIN users u ON b.user_id = u.id
      WHERE b.channel_id = ${channelId}
      ORDER BY b.created_at DESC
    `);

    return NextResponse.json({
      success: true,
      blacklist: result.rows
    });
  } catch (error) {
    console.error('获取黑名单失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

// POST: 添加黑名单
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

    const { userId, targetUserId, reason } = body;

    if (!userId || !targetUserId) {
      return NextResponse.json({ success: false, error: '缺少必填参数' }, { status: 400 });
    }

    // 验证权限
    const channelResult = await db.execute(`
      SELECT * FROM channel_pro WHERE id = ${channelId}
    `);
    const channel = channelResult.rows[0] as any;

    if (!channel) {
      return NextResponse.json({ success: false, error: '频道不存在' }, { status: 404 });
    }

    // 检查是否是管理员
    const adminResult = await db.execute(`
      SELECT * FROM channel_pro_admins 
      WHERE channel_id = ${channelId} AND user_id = ${userId}
    `);

    if (channel.owner_id !== userId && adminResult.rows.length === 0) {
      return NextResponse.json({ success: false, error: '无权限' }, { status: 403 });
    }

    // 不能拉黑频道主
    if (targetUserId === channel.owner_id) {
      return NextResponse.json({ success: false, error: '不能拉黑频道主' }, { status: 400 });
    }

    // 检查是否已在黑名单
    const existingResult = await db.execute(`
      SELECT * FROM channel_pro_blacklist 
      WHERE channel_id = ${channelId} AND user_id = ${targetUserId}
    `);

    if (existingResult.rows.length > 0) {
      return NextResponse.json({ success: false, error: '该用户已在黑名单中' }, { status: 400 });
    }

    // 获取全局设置检查黑名单上限
    const settingsResult = await db.execute(`SELECT * FROM channel_pro_global_settings WHERE id = 1`);
    const settings = settingsResult.rows[0] as any;

    const blacklistResult = await db.execute(`SELECT COUNT(*) as count FROM channel_pro_blacklist WHERE channel_id = ${channelId}`);
    const blacklistCount = (blacklistResult.rows[0] as any)?.count || 0;

    const maxBlacklist = channel.version === 'pro_max' 
      ? settings.max_blacklist_pro_max 
      : settings.max_blacklist_standard;

    if (maxBlacklist > 0 && blacklistCount >= maxBlacklist) {
      return NextResponse.json({ success: false, error: `已达黑名单上限(${maxBlacklist}个)，请升级PRO MAX版本` }, { status: 400 });
    }

    // 添加到黑名单
    await db.execute(`
      INSERT INTO channel_pro_blacklist (channel_id, user_id, reason, banned_by)
      VALUES (${channelId}, ${targetUserId}, ${reason ? `'${reason.replace(/'/g, "''")}'` : 'NULL'}, ${userId})
    `);

    // 移除成员
    await db.execute(`
      DELETE FROM channel_pro_members 
      WHERE channel_id = ${channelId} AND user_id = ${targetUserId}
    `);

    // 更新成员数
    await db.execute(`
      UPDATE channel_pro SET member_count = member_count - 1 
      WHERE id = ${channelId} AND member_count > 0
    `);

    return NextResponse.json({
      success: true,
      message: '已添加到黑名单'
    });
  } catch (error) {
    console.error('添加黑名单失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

// DELETE: 移除黑名单
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureChannelProTables();
    const db = await getDb();
    const { id } = await params;
    const channelId = parseInt(id);
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const targetUserId = searchParams.get('targetUserId');

    if (!userId || !targetUserId) {
      return NextResponse.json({ success: false, error: '缺少必填参数' }, { status: 400 });
    }

    // 验证权限
    const channelResult = await db.execute(`
      SELECT * FROM channel_pro WHERE id = ${channelId}
    `);
    const channel = channelResult.rows[0] as any;

    if (!channel) {
      return NextResponse.json({ success: false, error: '频道不存在' }, { status: 404 });
    }

    // 检查是否是管理员
    const adminResult = await db.execute(`
      SELECT * FROM channel_pro_admins 
      WHERE channel_id = ${channelId} AND user_id = ${userId}
    `);

    if (channel.owner_id !== userId && adminResult.rows.length === 0) {
      return NextResponse.json({ success: false, error: '无权限' }, { status: 403 });
    }

    // 移除黑名单
    await db.execute(`
      DELETE FROM channel_pro_blacklist 
      WHERE channel_id = ${channelId} AND user_id = ${targetUserId}
    `);

    return NextResponse.json({
      success: true,
      message: '已从黑名单移除'
    });
  } catch (error) {
    console.error('移除黑名单失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
