/**
 * 邀请码管理API
 * 获取、创建、删除邀请码
 */

export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureChannelProTables } from '@/lib/db-channel-pro';

// 生成随机邀请码
function generateInviteCode(length: number = 8): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let code = '';
  for (let i = 0; i < length; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

// GET: 获取邀请码列表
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
        ic.*,
        u.username as created_by_name
      FROM channel_pro_invite_codes ic
      LEFT JOIN users u ON ic.created_by = u.id
      WHERE ic.channel_id = ${channelId}
      ORDER BY ic.created_at DESC
    `);

    return NextResponse.json({
      success: true,
      inviteCodes: result.rows
    });
  } catch (error) {
    console.error('获取邀请码失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

// POST: 创建邀请码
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

    const { userId, maxUses = 1, expiredAt } = body;

    if (!userId) {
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

    // 获取全局设置检查邀请码上限
    const settingsResult = await db.execute(`SELECT * FROM channel_pro_global_settings WHERE id = 1`);
    const settings = settingsResult.rows[0] as any;

    const codesResult = await db.execute(`SELECT COUNT(*) as count FROM channel_pro_invite_codes WHERE channel_id = ${channelId}`);
    const codeCount = (codesResult.rows[0] as any)?.count || 0;

    const maxCodes = channel.version === 'pro_max' 
      ? settings.max_invite_codes_pro_max 
      : settings.max_invite_codes_standard;

    if (maxCodes > 0 && codeCount >= maxCodes) {
      return NextResponse.json({ success: false, error: `已达邀请码上限(${maxCodes}个)，请升级PRO MAX版本` }, { status: 400 });
    }

    // 生成唯一邀请码
    let code = generateInviteCode();
    let attempts = 0;
    while (attempts < 10) {
      const existingCode = await db.execute(`
        SELECT id FROM channel_pro_invite_codes WHERE code = '${code}'
      `);
      if (existingCode.rows.length === 0) break;
      code = generateInviteCode();
      attempts++;
    }

    // 插入邀请码
    const insertResult = await db.execute(`
      INSERT INTO channel_pro_invite_codes (channel_id, code, max_uses, expired_at, created_by)
      VALUES (${channelId}, '${code}', ${maxUses}, ${expiredAt ? `'${expiredAt}'` : 'NULL'}, ${userId})
      RETURNING *
    `);

    return NextResponse.json({
      success: true,
      inviteCode: insertResult.rows[0]
    });
  } catch (error) {
    console.error('创建邀请码失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

// DELETE: 删除邀请码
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
    const codeId = searchParams.get('codeId');

    if (!userId || !codeId) {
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

    // 删除邀请码
    await db.execute(`
      DELETE FROM channel_pro_invite_codes 
      WHERE id = ${codeId} AND channel_id = ${channelId}
    `);

    return NextResponse.json({
      success: true,
      message: '邀请码已删除'
    });
  } catch (error) {
    console.error('删除邀请码失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
