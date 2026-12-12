export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureChannelProTables } from '@/lib/db-channel-pro';

/**
 * GET /api/channel-pro/[id]/boards
 * 获取频道板块列表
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
      `SELECT * FROM channel_pro_boards WHERE channel_id = ${channelId} ORDER BY order_index ASC, id ASC`
    );

    return NextResponse.json({
      success: true,
      boards: (result.rows || []).map((row: any) => ({
        id: row.id,
        channelId: row.channel_id,
        name: row.name,
        description: row.description,
        type: row.type,
        isMemberOnly: row.is_member_only,
        parentId: row.parent_id,
        orderIndex: row.order_index,
        createdAt: row.created_at
      }))
    });
  } catch (error) {
    console.error('获取板块列表失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * POST /api/channel-pro/[id]/boards
 * 创建板块（频道主/管理员）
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

    const { userId, name, description, type, isMemberOnly, parentId } = body;

    if (!userId || !name) {
      return NextResponse.json({ success: false, error: '缺少参数' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);

    // 验证权限
    const channelResult = await db.execute(
      `SELECT owner_id FROM channel_pro WHERE id = ${channelId}`
    );
    const channel = channelResult.rows?.[0] as any;

    if (!channel) {
      return NextResponse.json({ success: false, error: '频道不存在' }, { status: 404 });
    }

    const isAdminResult = await db.execute(
      `SELECT id FROM channel_pro_admins WHERE channel_id = ${channelId} AND user_id = ${userIdInt}`
    );
    const isOwner = Number(channel.owner_id) === userIdInt;
    const isAdmin = isAdminResult.rows && isAdminResult.rows.length > 0;

    if (!isOwner && !isAdmin) {
      return NextResponse.json({ success: false, error: '无权限' }, { status: 403 });
    }

    // 获取最大排序值
    const maxOrderResult = await db.execute(
      `SELECT COALESCE(MAX(order_index), 0) as max_order FROM channel_pro_boards WHERE channel_id = ${channelId}`
    );
    const maxOrder = (maxOrderResult.rows?.[0] as any)?.max_order || 0;

    // 创建板块
    const escapedName = name.replace(/'/g, "''");
    const escapedDesc = description ? description.replace(/'/g, "''") : '';
    
    const result = await db.execute(
      `INSERT INTO channel_pro_boards (channel_id, name, description, type, is_member_only, parent_id, order_index, created_at) VALUES (${channelId}, '${escapedName}', ${escapedDesc ? `'${escapedDesc}'` : 'NULL'}, '${type || 'text'}', ${isMemberOnly ? 'true' : 'false'}, ${parentId || 'NULL'}, ${maxOrder + 1}, NOW()) RETURNING id`
    );

    const boardId = (result.rows?.[0] as any)?.id;

    return NextResponse.json({
      success: true,
      message: '板块创建成功',
      boardId
    });
  } catch (error) {
    console.error('创建板块失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * PUT /api/channel-pro/[id]/boards
 * 更新板块（频道主/管理员）
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureChannelProTables();
    const db = await getDb();
    const { id } = await params;
    const channelId = parseInt(id);
    const body = await request.json();

    const { userId, boardId, name, description, type, isMemberOnly, orderIndex } = body;

    if (!userId || !boardId) {
      return NextResponse.json({ success: false, error: '缺少参数' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);
    const boardIdInt = parseInt(boardId);

    // 验证权限
    const channelResult = await db.execute(
      `SELECT owner_id FROM channel_pro WHERE id = ${channelId}`
    );
    const channel = channelResult.rows?.[0] as any;

    if (!channel) {
      return NextResponse.json({ success: false, error: '频道不存在' }, { status: 404 });
    }

    const isAdminResult = await db.execute(
      `SELECT id FROM channel_pro_admins WHERE channel_id = ${channelId} AND user_id = ${userIdInt}`
    );
    const isOwner = Number(channel.owner_id) === userIdInt;
    const isAdmin = isAdminResult.rows && isAdminResult.rows.length > 0;

    if (!isOwner && !isAdmin) {
      return NextResponse.json({ success: false, error: '无权限' }, { status: 403 });
    }

    // 更新板块
    const updates: string[] = [];
    if (name !== undefined) updates.push(`name = '${name.replace(/'/g, "''")}'`);
    if (description !== undefined) updates.push(`description = ${description ? `'${description.replace(/'/g, "''")}'` : 'NULL'}`);
    if (type !== undefined) updates.push(`type = '${type}'`);
    if (isMemberOnly !== undefined) updates.push(`is_member_only = ${isMemberOnly ? 'true' : 'false'}`);
    if (orderIndex !== undefined) updates.push(`order_index = ${orderIndex}`);

    if (updates.length === 0) {
      return NextResponse.json({ success: false, error: '没有更新内容' }, { status: 400 });
    }

    await db.execute(
      `UPDATE channel_pro_boards SET ${updates.join(', ')} WHERE id = ${boardIdInt} AND channel_id = ${channelId}`
    );

    return NextResponse.json({
      success: true,
      message: '板块更新成功'
    });
  } catch (error) {
    console.error('更新板块失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * DELETE /api/channel-pro/[id]/boards
 * 删除板块（频道主/管理员）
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
    const boardId = url.searchParams.get('boardId');

    if (!userId || !boardId) {
      return NextResponse.json({ success: false, error: '缺少参数' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);
    const boardIdInt = parseInt(boardId);

    // 验证权限
    const channelResult = await db.execute(
      `SELECT owner_id FROM channel_pro WHERE id = ${channelId}`
    );
    const channel = channelResult.rows?.[0] as any;

    if (!channel) {
      return NextResponse.json({ success: false, error: '频道不存在' }, { status: 404 });
    }

    const isAdminResult = await db.execute(
      `SELECT id FROM channel_pro_admins WHERE channel_id = ${channelId} AND user_id = ${userIdInt}`
    );
    const isOwner = Number(channel.owner_id) === userIdInt;
    const isAdmin = isAdminResult.rows && isAdminResult.rows.length > 0;

    if (!isOwner && !isAdmin) {
      return NextResponse.json({ success: false, error: '无权限' }, { status: 403 });
    }

    // 删除板块
    await db.execute(
      `DELETE FROM channel_pro_boards WHERE id = ${boardIdInt} AND channel_id = ${channelId}`
    );

    return NextResponse.json({
      success: true,
      message: '板块删除成功'
    });
  } catch (error) {
    console.error('删除板块失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
