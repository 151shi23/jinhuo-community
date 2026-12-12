export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureChannelProTables } from '@/lib/db-channel-pro';

// 确保禁言表存在
async function ensureMuteTable() {
  const db = await getDb();
  
  await db.execute(`
    CREATE TABLE IF NOT EXISTS channel_pro_mutes (
      id SERIAL PRIMARY KEY,
      channel_id INTEGER NOT NULL,
      user_id INTEGER NOT NULL,
      muted_by INTEGER NOT NULL,
      reason TEXT,
      duration INTEGER DEFAULT 0,  -- 禁言时长（分钟），0为永久
      start_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      end_time TIMESTAMP,  -- 禁言结束时间，NULL为永久
      is_active BOOLEAN DEFAULT true,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(channel_id, user_id)
    )
  `);

  await db.execute(`CREATE INDEX IF NOT EXISTS idx_mutes_channel ON channel_pro_mutes(channel_id)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_mutes_user ON channel_pro_mutes(user_id)`);
}

/**
 * GET /api/channel-pro/[id]/mute
 * 获取禁言列表或检查用户禁言状态
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureChannelProTables();
    await ensureMuteTable();
    
    const db = await getDb();
    const { id } = await params;
    const channelId = parseInt(id);
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const targetUserId = searchParams.get('targetUserId');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = 50;
    const offset = (page - 1) * limit;

    if (!userId) {
      return NextResponse.json({ success: false, error: '缺少用户ID' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);

    // 验证权限
    const channelResult = await db.execute(`
      SELECT owner_id FROM channel_pro WHERE id = ${channelId}
    `);
    const channel = channelResult.rows[0] as any;

    if (!channel) {
      return NextResponse.json({ success: false, error: '频道不存在' }, { status: 404 });
    }

    const isAdminResult = await db.execute(`
      SELECT id FROM channel_pro_admins 
      WHERE channel_id = ${channelId} AND user_id = ${userIdInt}
    `);
    const isOwner = Number(channel.owner_id) === userIdInt;
    const isAdmin = isAdminResult.rows.length > 0;

    // 检查单个用户的禁言状态
    if (targetUserId) {
      const targetUserIdInt = parseInt(targetUserId);
      
      // 更新过期的禁言状态
      await db.execute(`
        UPDATE channel_pro_mutes 
        SET is_active = false 
        WHERE channel_id = ${channelId} AND user_id = ${targetUserIdInt} 
        AND is_active = true AND end_time IS NOT NULL AND end_time < NOW()
      `);

      const muteResult = await db.execute(`
        SELECT id, reason, duration, start_time, end_time, is_active
        FROM channel_pro_mutes
        WHERE channel_id = ${channelId} AND user_id = ${targetUserIdInt}
      `);
      const mute = muteResult.rows[0] as any;

      return NextResponse.json({
        success: true,
        isMuted: mute?.is_active || false,
        muteInfo: mute ? {
          reason: mute.reason,
          duration: mute.duration,
          startTime: mute.start_time,
          endTime: mute.end_time
        } : null
      });
    }

    // 获取禁言列表（需要管理员权限）
    if (!isOwner && !isAdmin) {
      return NextResponse.json({ success: false, error: '无权限查看禁言列表' }, { status: 403 });
    }

    // 先更新过期的禁言状态
    await db.execute(`
      UPDATE channel_pro_mutes 
      SET is_active = false 
      WHERE channel_id = ${channelId} AND is_active = true 
      AND end_time IS NOT NULL AND end_time < NOW()
    `);

    const mutesResult = await db.execute(`
      SELECT 
        m.id,
        m.user_id,
        m.reason,
        m.duration,
        m.start_time,
        m.end_time,
        m.is_active,
        u.username
      FROM channel_pro_mutes m
      LEFT JOIN users u ON m.user_id = u.id
      WHERE m.channel_id = ${channelId}
      ORDER BY m.created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `);

    const countResult = await db.execute(`
      SELECT COUNT(*) as total FROM channel_pro_mutes WHERE channel_id = ${channelId}
    `);
    const total = parseInt((countResult.rows[0] as any)?.total) || 0;

    return NextResponse.json({
      success: true,
      mutes: (mutesResult.rows || []).map((m: any) => ({
        id: m.id,
        userId: m.user_id,
        username: m.username || '用户',
        reason: m.reason,
        duration: m.duration,
        startTime: m.start_time,
        endTime: m.end_time,
        isActive: m.is_active
      })),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('获取禁言信息失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * POST /api/channel-pro/[id]/mute
 * 禁言用户
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureChannelProTables();
    await ensureMuteTable();
    
    const db = await getDb();
    const { id } = await params;
    const channelId = parseInt(id);
    const body = await request.json();
    const { userId, targetUserId, duration, reason } = body;

    if (!userId || !targetUserId) {
      return NextResponse.json({ success: false, error: '缺少参数' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);
    const targetUserIdInt = parseInt(targetUserId);

    // 验证权限
    const channelResult = await db.execute(`
      SELECT owner_id FROM channel_pro WHERE id = ${channelId}
    `);
    const channel = channelResult.rows[0] as any;

    if (!channel) {
      return NextResponse.json({ success: false, error: '频道不存在' }, { status: 404 });
    }

    const isAdminResult = await db.execute(`
      SELECT id, role FROM channel_pro_admins 
      WHERE channel_id = ${channelId} AND user_id = ${userIdInt}
    `);
    const isOwner = Number(channel.owner_id) === userIdInt;
    const isAdmin = isAdminResult.rows.length > 0;
    const adminRole = (isAdminResult.rows[0] as any)?.role;

    if (!isOwner && !isAdmin) {
      return NextResponse.json({ success: false, error: '无权限禁言用户' }, { status: 403 });
    }

    // 不能禁言频道主
    if (Number(channel.owner_id) === targetUserIdInt) {
      return NextResponse.json({ success: false, error: '不能禁言频道主' }, { status: 400 });
    }

    // 不能禁言超级管理员（除非是频道主）
    const targetAdminResult = await db.execute(`
      SELECT role FROM channel_pro_admins 
      WHERE channel_id = ${channelId} AND user_id = ${targetUserIdInt}
    `);
    const targetRole = (targetAdminResult.rows[0] as any)?.role;
    
    if (targetRole === 'super_admin' && !isOwner) {
      return NextResponse.json({ success: false, error: '不能禁言超级管理员' }, { status: 400 });
    }

    // 普通管理员不能禁言其他管理员
    if (adminRole === 'admin' && targetRole) {
      return NextResponse.json({ success: false, error: '无权限禁言管理员' }, { status: 403 });
    }

    // 计算禁言结束时间
    let endTime: string | null = null;
    const durationMinutes = parseInt(duration) || 0;
    if (durationMinutes > 0) {
      const endDate = new Date(Date.now() + durationMinutes * 60 * 1000);
      endTime = endDate.toISOString();
    }

    // 检查是否已存在禁言记录
    const existingResult = await db.execute(`
      SELECT id FROM channel_pro_mutes 
      WHERE channel_id = ${channelId} AND user_id = ${targetUserIdInt}
    `);

    if (existingResult.rows.length > 0) {
      // 更新禁言
      await db.execute(`
        UPDATE channel_pro_mutes 
        SET reason = '${reason?.replace(/'/g, "''") || ''}',
            duration = ${durationMinutes},
            start_time = NOW(),
            end_time = ${endTime ? `'${endTime}'` : 'NULL'},
            is_active = true,
            muted_by = ${userIdInt}
        WHERE channel_id = ${channelId} AND user_id = ${targetUserIdInt}
      `);
    } else {
      // 创建禁言
      await db.execute(`
        INSERT INTO channel_pro_mutes (channel_id, user_id, muted_by, reason, duration, start_time, end_time, is_active, created_at)
        VALUES (${channelId}, ${targetUserIdInt}, ${userIdInt}, '${reason?.replace(/'/g, "''") || ''}', ${durationMinutes}, NOW(), ${endTime ? `'${endTime}'` : 'NULL'}, true, NOW())
      `);
    }

    return NextResponse.json({ success: true, message: '禁言成功' });
  } catch (error) {
    console.error('禁言失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * DELETE /api/channel-pro/[id]/mute
 * 解除禁言
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureChannelProTables();
    await ensureMuteTable();
    
    const db = await getDb();
    const { id } = await params;
    const channelId = parseInt(id);
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const targetUserId = searchParams.get('targetUserId');

    if (!userId || !targetUserId) {
      return NextResponse.json({ success: false, error: '缺少参数' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);
    const targetUserIdInt = parseInt(targetUserId);

    // 验证权限
    const channelResult = await db.execute(`
      SELECT owner_id FROM channel_pro WHERE id = ${channelId}
    `);
    const channel = channelResult.rows[0] as any;

    if (!channel) {
      return NextResponse.json({ success: false, error: '频道不存在' }, { status: 404 });
    }

    const isAdminResult = await db.execute(`
      SELECT id FROM channel_pro_admins 
      WHERE channel_id = ${channelId} AND user_id = ${userIdInt}
    `);
    const isOwner = Number(channel.owner_id) === userIdInt;
    const isAdmin = isAdminResult.rows.length > 0;

    if (!isOwner && !isAdmin) {
      return NextResponse.json({ success: false, error: '无权限解除禁言' }, { status: 403 });
    }

    // 解除禁言
    await db.execute(`
      UPDATE channel_pro_mutes 
      SET is_active = false 
      WHERE channel_id = ${channelId} AND user_id = ${targetUserIdInt}
    `);

    return NextResponse.json({ success: true, message: '已解除禁言' });
  } catch (error) {
    console.error('解除禁言失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
