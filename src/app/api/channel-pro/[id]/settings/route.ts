export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureChannelProTables } from '@/lib/db-channel-pro';

/**
 * GET /api/channel-pro/[id]/settings
 * 获取频道设置
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureChannelProTables();
    const db = await getDb();
    const { id } = await params;
    const channelId = parseInt(id);

    // 获取频道设置
    const result = await db.execute(`
      SELECT entry_mode, entry_price, member_price, member_can_voice, member_badge_name, member_badge_color
      FROM channel_pro_settings
      WHERE channel_id = ${channelId}
    `);

    if (result.rows.length === 0) {
      // 返回默认设置
      return NextResponse.json({
        success: true,
        settings: {
          entry_mode: 'free',
          entry_price: 0,
          member_price: 0,
          member_can_voice: true,
          member_badge_name: 'VIP',
          member_badge_color: '#111111'
        }
      });
    }

    return NextResponse.json({
      success: true,
      settings: result.rows[0]
    });
  } catch (error) {
    console.error('获取频道设置失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * POST /api/channel-pro/[id]/settings
 * 更新频道设置（仅频道主和管理员可操作）
 */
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
    const { userId, entryMode, entryPrice, memberPrice, memberCanVoice, memberBadgeName, memberBadgeColor } = body;

    if (!userId) {
      return NextResponse.json({ success: false, error: '缺少用户ID' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);

    // 检查用户是否是频道主或管理员
    const channelResult = await db.execute(`
      SELECT owner_id FROM channel_pro WHERE id = ${channelId}
    `);
    const channel = channelResult.rows[0] as any;

    if (!channel) {
      return NextResponse.json({ success: false, error: '频道不存在' }, { status: 404 });
    }

    // 检查权限
    const isAdminResult = await db.execute(`
      SELECT id FROM channel_pro_admins 
      WHERE channel_id = ${channelId} AND user_id = ${userIdInt}
    `);
    
    const isOwner = Number(channel.owner_id) === userIdInt;
    const isAdmin = isAdminResult.rows.length > 0;

    if (!isOwner && !isAdmin) {
      return NextResponse.json({ success: false, error: '无权限修改设置' }, { status: 403 });
    }

    // 构建更新字段
    const updates: string[] = [];
    if (entryMode !== undefined) {
      updates.push(`entry_mode = '${entryMode}'`);
    }
    if (entryPrice !== undefined) {
      updates.push(`entry_price = ${parseInt(entryPrice)}`);
    }
    if (memberPrice !== undefined) {
      updates.push(`member_price = ${parseInt(memberPrice)}`);
    }
    if (memberCanVoice !== undefined) {
      updates.push(`member_can_voice = ${memberCanVoice}`);
    }
    if (memberBadgeName !== undefined) {
      updates.push(`member_badge_name = '${memberBadgeName.replace(/'/g, "''")}'`);
    }
    if (memberBadgeColor !== undefined) {
      updates.push(`member_badge_color = '${memberBadgeColor.replace(/'/g, "''")}'`);
    }

    if (updates.length === 0) {
      return NextResponse.json({ success: false, error: '没有要更新的内容' }, { status: 400 });
    }

    updates.push(`updated_at = NOW()`);

    // 更新设置
    await db.execute(`
      UPDATE channel_pro_settings 
      SET ${updates.join(', ')}
      WHERE channel_id = ${channelId}
    `);

    return NextResponse.json({ success: true, message: '设置已更新' });
  } catch (error) {
    console.error('更新频道设置失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
