export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureChannelProTables } from '@/lib/db-channel-pro';

// 获取频道详情
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureChannelProTables();
    const db = await getDb();
    const { id } = await params;
    const channelId = parseInt(id);
    const userId = request.nextUrl.searchParams.get('userId');

    // 获取频道信息
    const channelResult = await db.execute(`
      SELECT * FROM channel_pro WHERE id = ${channelId}
    `);

    if (channelResult.rows.length === 0) {
      return NextResponse.json({ success: false, error: '频道不存在' }, { status: 404 });
    }

    const channel = channelResult.rows[0] as any;

    // 获取创建者名称
    const ownerResult = await db.execute(`
      SELECT username FROM users WHERE id = ${channel.owner_id}
    `);
    const ownerName = (ownerResult.rows[0] as any)?.username || '未知';

    // 获取认证信息（添加try-catch以防表不存在）
    let cert: any = null;
    try {
      const certResult = await db.execute(`
        SELECT badge_type as cert_type, certification_text as cert_text 
        FROM channel_pro_certifications 
        WHERE channel_id = ${channelId} AND is_active = true
      `);
      cert = certResult.rows[0] as any;
    } catch (e) {
      // 忽略认证表错误
      console.log('认证信息查询失败，可能表不存在');
    }

    // 获取板块
    const boardsResult = await db.execute(`
      SELECT * FROM channel_pro_boards 
      WHERE channel_id = ${channelId}
      ORDER BY order_index
    `);

    // 获取群聊
    const chatsResult = await db.execute(`
      SELECT * FROM channel_pro_chats 
      WHERE channel_id = ${channelId}
      ORDER BY order_index
    `);

    // 获取管理员
    const adminsResult = await db.execute(`
      SELECT a.id, a.user_id, a.role, u.username 
      FROM channel_pro_admins a 
      LEFT JOIN users u ON a.user_id = u.id 
      WHERE a.channel_id = ${channelId}
    `);

    // 获取频道设置
    const settingsResult = await db.execute(`
      SELECT * FROM channel_pro_settings WHERE channel_id = ${channelId}
    `);
    const settings = settingsResult.rows[0] as any;

    // 用户状态
    let userStatus = {
      role: 'none',
      isMember: false,
      isMemberPaid: false,
      isBlacklisted: false,
      isAdmin: false
    };

    if (userId) {
      const userIdInt = parseInt(userId);
      
      // 检查成员状态
      const memberResult = await db.execute(`
        SELECT * FROM channel_pro_members 
        WHERE channel_id = ${channelId} AND user_id = ${userIdInt}
      `);

      if (memberResult.rows.length > 0) {
        const member = memberResult.rows[0] as any;
        userStatus = {
          role: member.role || (Number(channel.owner_id) === userIdInt ? 'owner' : 'member'),
          isMember: true,
          isMemberPaid: member.is_member || false,
          isBlacklisted: false,
          isAdmin: false
        };
      }

      // 如果是创建者，设置角色为owner
      if (Number(channel.owner_id) === userIdInt) {
        userStatus.role = 'owner';
        userStatus.isMember = true;
      }

      // 检查是否是管理员
      const adminResult = await db.execute(`
        SELECT id, role FROM channel_pro_admins 
        WHERE channel_id = ${channelId} AND user_id = ${userIdInt}
      `);
      
      if (adminResult.rows.length > 0) {
        userStatus.isAdmin = true;
        if (userStatus.role !== 'owner') {
          userStatus.role = (adminResult.rows[0] as any).role || 'admin';
        }
      }

      // 检查黑名单
      const blacklistResult = await db.execute(`
        SELECT * FROM channel_pro_blacklist 
        WHERE channel_id = ${channelId} AND user_id = ${userIdInt}
      `);

      if (blacklistResult.rows.length > 0) {
        userStatus.isBlacklisted = true;
        userStatus.role = 'blacklisted';
      }
    }

    // 构造返回数据
    const result = {
      id: channel.id,
      name: channel.name,
      description: channel.description,
      logo_url: channel.logo_url,
      background_url: channel.background_url,
      version: channel.version,
      member_count: channel.member_count,
      owner_id: channel.owner_id,
      owner_name: ownerName,
      is_paused: channel.is_paused,
      settings: {
        entry_mode: settings?.entry_mode || 'free',
        entry_price: settings?.entry_price || 0,
        member_price: settings?.member_price || 0,
        member_can_voice: settings?.member_can_voice || true
      },
      cert_type: cert?.cert_type,
      cert_text: cert?.cert_text,
      boards: boardsResult.rows.map((b: any) => ({
        id: b.id,
        name: b.name,
        description: b.description,
        type: b.type,
        is_member_only: b.is_member_only,
        parent_id: b.parent_id
      })),
      chats: chatsResult.rows.map((c: any) => ({
        id: c.id,
        name: c.name,
        description: c.description,
        is_member_only: c.is_member_only,
        member_count: c.member_count,
        parent_id: c.parent_id
      })),
      admins: adminsResult.rows.map((a: any) => ({
        id: a.id,
        user_id: a.user_id,
        username: a.username,
        role: a.role
      })),
      userStatus
    };

    return NextResponse.json({ success: true, channel: result });
  } catch (error) {
    console.error('获取频道详情失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

// 更新频道设置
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

    const { userId, name, description, entryMode, entryPrice, memberPrice, isPaused } = body;

    if (!userId) {
      return NextResponse.json({ success: false, error: '缺少用户ID' }, { status: 400 });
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

    // 更新频道基本信息（仅频道主可修改）
    if (isOwner && (name !== undefined || description !== undefined)) {
      const channelUpdates: string[] = [];
      if (name !== undefined) channelUpdates.push(`name = '${name.replace(/'/g, "''")}'`);
      if (description !== undefined) channelUpdates.push(`description = ${description ? `'${description.replace(/'/g, "''")}'` : 'NULL'}`);
      if (isPaused !== undefined) channelUpdates.push(`is_paused = ${isPaused ? 'true' : 'false'}`);
      
      if (channelUpdates.length > 0) {
        channelUpdates.push(`updated_at = NOW()`);
        await db.execute(
          `UPDATE channel_pro SET ${channelUpdates.join(', ')} WHERE id = ${channelId}`
        );
      }
    }

    // 更新频道设置
    const settingsUpdates: string[] = [];
    if (entryMode !== undefined) settingsUpdates.push(`entry_mode = '${entryMode}'`);
    if (entryPrice !== undefined) settingsUpdates.push(`entry_price = ${entryPrice}`);
    if (memberPrice !== undefined) settingsUpdates.push(`member_price = ${memberPrice}`);

    if (settingsUpdates.length > 0) {
      settingsUpdates.push(`updated_at = NOW()`);
      
      // 检查设置是否存在
      const settingsCheck = await db.execute(
        `SELECT id FROM channel_pro_settings WHERE channel_id = ${channelId}`
      );
      
      if (settingsCheck.rows && settingsCheck.rows.length > 0) {
        await db.execute(
          `UPDATE channel_pro_settings SET ${settingsUpdates.join(', ')} WHERE channel_id = ${channelId}`
        );
      } else {
        await db.execute(
          `INSERT INTO channel_pro_settings (channel_id, entry_mode, entry_price, member_price, created_at, updated_at) VALUES (${channelId}, '${entryMode || 'free'}', ${entryPrice || 0}, ${memberPrice || 0}, NOW(), NOW())`
        );
      }
    }

    return NextResponse.json({
      success: true,
      message: '频道设置更新成功'
    });
  } catch (error) {
    console.error('更新频道设置失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
