export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureChannelProTables } from '@/lib/db-channel-pro';

/**
 * GET /api/channel-pro/[id]/admins
 * 获取频道管理员列表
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

    const result = await db.execute(
      `SELECT a.id, a.user_id, a.created_at, u.username 
       FROM channel_pro_admins a 
       LEFT JOIN users u ON a.user_id = u.id 
       WHERE a.channel_id = ${channelId}
       ORDER BY a.created_at ASC`
    );

    return NextResponse.json({
      success: true,
      admins: (result.rows || []).map((row: any) => ({
        id: row.id,
        userId: row.user_id,
        username: row.username,
        createdAt: row.created_at
      }))
    });
  } catch (error) {
    console.error('获取管理员列表失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * POST /api/channel-pro/[id]/admins
 * 添加管理员（仅频道主）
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

    const { userId, targetUserId, targetUsername } = body;

    if (!userId || (!targetUserId && !targetUsername)) {
      return NextResponse.json({ success: false, error: '缺少参数' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);

    // 验证是否为频道主
    const channelResult = await db.execute(
      `SELECT owner_id FROM channel_pro WHERE id = ${channelId}`
    );
    const channel = channelResult.rows?.[0] as any;

    if (!channel) {
      return NextResponse.json({ success: false, error: '频道不存在' }, { status: 404 });
    }

    if (Number(channel.owner_id) !== userIdInt) {
      return NextResponse.json({ success: false, error: '仅频道主可以添加管理员' }, { status: 403 });
    }

    // 查找目标用户
    let targetUserIdInt = targetUserId;
    if (!targetUserIdInt && targetUsername) {
      const userResult = await db.execute(
        `SELECT id FROM users WHERE username = '${targetUsername.replace(/'/g, "''")}'`
      );
      const user = userResult.rows?.[0] as any;
      if (!user) {
        return NextResponse.json({ success: false, error: '用户不存在' }, { status: 404 });
      }
      targetUserIdInt = user.id;
    }

    // 不能把自己添加为管理员
    if (Number(targetUserIdInt) === userIdInt) {
      return NextResponse.json({ success: false, error: '不能添加自己为管理员' }, { status: 400 });
    }

    // 检查是否已是管理员
    const existingAdminResult = await db.execute(
      `SELECT id FROM channel_pro_admins WHERE channel_id = ${channelId} AND user_id = ${targetUserIdInt}`
    );
    if (existingAdminResult.rows && existingAdminResult.rows.length > 0) {
      return NextResponse.json({ success: false, error: '该用户已是管理员' }, { status: 400 });
    }

    // 添加管理员
    await db.execute(
      `INSERT INTO channel_pro_admins (channel_id, user_id, created_at) VALUES (${channelId}, ${targetUserIdInt}, NOW())`
    );

    return NextResponse.json({
      success: true,
      message: '管理员添加成功'
    });
  } catch (error) {
    console.error('添加管理员失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * DELETE /api/channel-pro/[id]/admins
 * 移除管理员（仅频道主）
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureChannelProTables();
    const db = await getDb();
    const { id } = await params;
    const channelId = parseInt(id);
    const url = new URL(request.url);
    const userId = url.searchParams.get('userId');
    const adminUserId = url.searchParams.get('adminUserId');

    if (!userId || !adminUserId) {
      return NextResponse.json({ success: false, error: '缺少参数' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);
    const adminUserIdInt = parseInt(adminUserId);

    // 验证是否为频道主
    const channelResult = await db.execute(
      `SELECT owner_id FROM channel_pro WHERE id = ${channelId}`
    );
    const channel = channelResult.rows?.[0] as any;

    if (!channel) {
      return NextResponse.json({ success: false, error: '频道不存在' }, { status: 404 });
    }

    if (Number(channel.owner_id) !== userIdInt) {
      return NextResponse.json({ success: false, error: '仅频道主可以移除管理员' }, { status: 403 });
    }

    // 移除管理员
    await db.execute(
      `DELETE FROM channel_pro_admins WHERE channel_id = ${channelId} AND user_id = ${adminUserIdInt}`
    );

    return NextResponse.json({
      success: true,
      message: '管理员移除成功'
    });
  } catch (error) {
    console.error('移除管理员失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
