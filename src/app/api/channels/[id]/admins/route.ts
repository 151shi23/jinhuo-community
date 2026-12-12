export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';
import { ensureChannelsTable, ensureChannelAdminsTable } from '@/app/api/lib/ensure-tables';

// 检查用户是否是频道管理员
async function checkChannelAdmin(db: any, channelId: number, userId: string): Promise<boolean> {
  const result = await db.execute(`
    SELECT id FROM channel_admins 
    WHERE channel_id = ${channelId} AND user_id = ${parseInt(userId)}
  `);
  return result.rows.length > 0;
}

// 获取频道管理员列表
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureChannelsTable();
    await ensureChannelAdminsTable();
    
    const resolvedParams = await params;
    const channelId = parseInt(resolvedParams.id);
    const db = await getDb();

    const result = await db.execute(`
      SELECT ca.*, u.username, u.email
      FROM channel_admins ca
      LEFT JOIN users u ON ca.user_id = u.id
      WHERE ca.channel_id = ${channelId}
      ORDER BY ca.created_at ASC
    `);

    return NextResponse.json({
      success: true,
      admins: (result?.rows || []).map((admin: any) => ({
        id: admin.id,
        userId: admin.user_id,
        username: admin.username,
        email: admin.email,
        role: admin.role,
        createdAt: admin.created_at,
      })),
    });
  } catch (error) {
    console.error('获取频道管理员失败:', error);
    return NextResponse.json(
      { error: '获取频道管理员失败' },
      { status: 500 }
    );
  }
}

// 添加频道管理员
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureChannelsTable();
    await ensureChannelAdminsTable();
    
    const resolvedParams = await params;
    const channelId = parseInt(resolvedParams.id);
    const body = await request.json() as { userId?: string; targetUserId?: string; role?: string };
    const { userId, targetUserId, role = 'admin' } = body;

    if (!userId || !targetUserId) {
      return NextResponse.json(
        { error: '用户ID不能为空' },
        { status: 400 }
      );
    }

    const db = await getDb();

    // 检查频道是否存在
    const channelResult = await db.execute(`
      SELECT c.*, u.email as creator_email
      FROM channels c
      LEFT JOIN users u ON c.creator_id = u.id
      WHERE c.id = ${channelId}
    `);

    if (channelResult.rows.length === 0) {
      return NextResponse.json(
        { error: '频道不存在' },
        { status: 404 }
      );
    }

    const channel = channelResult.rows[0];

    // 检查权限（创建者或现有管理员可以添加新管理员）
    const isCreator = channel.creator_id === parseInt(userId);
    const isAdmin = await checkChannelAdmin(db, channelId, userId);
    const isSystemAdmin = ADMIN_EMAILS.includes(String(channel.creator_email || ''));

    if (!isCreator && !isAdmin && !isSystemAdmin) {
      return NextResponse.json(
        { error: '没有权限添加管理员' },
        { status: 403 }
      );
    }

    // 检查目标用户是否存在
    const targetUserResult = await db.execute(`
      SELECT id, username, email FROM users WHERE id = ${parseInt(targetUserId)}
    `);

    if (targetUserResult.rows.length === 0) {
      return NextResponse.json(
        { error: '目标用户不存在' },
        { status: 404 }
      );
    }

    // 检查是否已经是管理员
    const existingAdmin = await db.execute(`
      SELECT id FROM channel_admins 
      WHERE channel_id = ${channelId} AND user_id = ${parseInt(targetUserId)}
    `);

    if (existingAdmin.rows.length > 0) {
      return NextResponse.json(
        { error: '该用户已经是频道管理员' },
        { status: 400 }
      );
    }

    // 添加管理员
    await db.execute(`
      INSERT INTO channel_admins (channel_id, user_id, role)
      VALUES (${channelId}, ${parseInt(targetUserId)}, '${role}')
    `);

    const targetUser = targetUserResult.rows[0];

    return NextResponse.json({
      success: true,
      message: '管理员添加成功',
      admin: {
        userId: targetUser.id,
        username: targetUser.username,
        email: targetUser.email,
        role,
      },
    });
  } catch (error) {
    console.error('添加频道管理员失败:', error);
    return NextResponse.json(
      { error: '添加频道管理员失败' },
      { status: 500 }
    );
  }
}

// 删除频道管理员
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureChannelsTable();
    await ensureChannelAdminsTable();
    
    const resolvedParams = await params;
    const channelId = parseInt(resolvedParams.id);
    const searchParams = request.nextUrl.searchParams;
    const userId = searchParams.get('userId');
    const targetUserId = searchParams.get('targetUserId');

    if (!userId || !targetUserId) {
      return NextResponse.json(
        { error: '用户ID不能为空' },
        { status: 400 }
      );
    }

    const db = await getDb();

    // 检查频道是否存在
    const channelResult = await db.execute(`
      SELECT c.*, u.email as creator_email
      FROM channels c
      LEFT JOIN users u ON c.creator_id = u.id
      WHERE c.id = ${channelId}
    `);

    if (channelResult.rows.length === 0) {
      return NextResponse.json(
        { error: '频道不存在' },
        { status: 404 }
      );
    }

    const channel = channelResult.rows[0];

    // 检查权限
    const isCreator = channel.creator_id === parseInt(userId);
    const isSystemAdmin = ADMIN_EMAILS.includes(String(channel.creator_email || ''));

    if (!isCreator && !isSystemAdmin) {
      return NextResponse.json(
        { error: '只有频道创建者或系统管理员可以移除管理员' },
        { status: 403 }
      );
    }

    // 删除管理员
    await db.execute(`
      DELETE FROM channel_admins 
      WHERE channel_id = ${channelId} AND user_id = ${parseInt(targetUserId)}
    `);

    return NextResponse.json({
      success: true,
      message: '管理员移除成功',
    });
  } catch (error) {
    console.error('移除频道管理员失败:', error);
    return NextResponse.json(
      { error: '移除频道管理员失败' },
      { status: 500 }
    );
  }
}
