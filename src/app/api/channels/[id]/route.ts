export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb, S3Storage } from 'coze-coding-dev-sdk';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';
import { ensureChannelsTable, ensureChannelAdminsTable } from '@/app/api/lib/ensure-tables';

// 初始化对象存储
const storage = new S3Storage({
  endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
  accessKey: '',
  secretKey: '',
  bucketName: process.env.COZE_BUCKET_NAME,
  region: 'cn-beijing',
});

// 检查用户是否是频道管理员
async function checkChannelAdmin(db: any, channelId: number, userId: string): Promise<boolean> {
  const result = await db.execute(`
    SELECT id FROM channel_admins 
    WHERE channel_id = ${channelId} AND user_id = ${parseInt(userId)}
  `);
  return result.rows.length > 0;
}

// 获取频道详情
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

    // 获取频道信息
    const channelResult = await db.execute(`
      SELECT c.*, u.username as creator_username, u.email as creator_email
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

    // 获取频道管理员
    const adminsResult = await db.execute(`
      SELECT ca.*, u.username, u.email
      FROM channel_admins ca
      LEFT JOIN users u ON ca.user_id = u.id
      WHERE ca.channel_id = ${channelId}
    `);

    let iconUrl: string | null = null;
    if (channel.icon_url && typeof channel.icon_url === 'string') {
      iconUrl = channel.icon_url;
    }
    if (channel.icon_key && typeof channel.icon_key === 'string') {
      try {
        iconUrl = await storage.generatePresignedUrl({
          key: channel.icon_key,
          expireTime: 7 * 24 * 60 * 60,
        });
      } catch (error) {
        console.error('生成频道图标URL失败:', error);
      }
    }

    return NextResponse.json({
      success: true,
      channel: {
        id: channel.id,
        name: channel.name,
        description: channel.description,
        iconUrl,
        creatorId: channel.creator_id,
        creatorUsername: channel.creator_username,
        isOfficial: channel.is_official,
        banStatus: channel.ban_status || 'active',
        banReason: channel.ban_reason,
        postCount: channel.post_count,
        todayPostCount: channel.today_post_count,
        createdAt: channel.created_at,
      },
      admins: (adminsResult?.rows || []).map((admin: any) => ({
        id: admin.id,
        userId: admin.user_id,
        username: admin.username,
        email: admin.email,
        role: admin.role,
        createdAt: admin.created_at,
      })),
    });
  } catch (error) {
    console.error('获取频道详情失败:', error);
    return NextResponse.json(
      { error: '获取频道详情失败' },
      { status: 500 }
    );
  }
}

// 更新频道
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureChannelsTable();
    await ensureChannelAdminsTable();
    
    const resolvedParams = await params;
    const channelId = parseInt(resolvedParams.id);
    const body = await request.json() as { 
      name?: string; 
      description?: string; 
      iconKey?: string; 
      iconUrl?: string; 
      userId?: string;
      banStatus?: string;
      banReason?: string;
    };
    const { name, description, iconKey, iconUrl, userId, banStatus, banReason } = body;

    const db = await getDb();

    // 获取当前用户信息
    const currentUserResult = await db.execute(`
      SELECT email FROM users WHERE id = ${parseInt(userId || '0')}
    `);
    const currentUserEmail = (currentUserResult.rows[0] as any)?.email || '';

    // 检查权限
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

    // 检查是否是论坛管理员
    const isForumAdmin = ADMIN_EMAILS.includes(currentUserEmail);

    // 如果是封禁/解封操作，只有论坛管理员可以执行
    if (banStatus !== undefined) {
      if (!isForumAdmin) {
        return NextResponse.json(
          { error: '只有论坛管理员可以封禁/解封频道' },
          { status: 403 }
        );
      }

      if (banStatus === 'banned') {
        // 封禁频道
        await db.execute(`
          UPDATE channels 
          SET ban_status = 'banned', 
              ban_reason = '${banReason ? banReason.replace(/'/g, "''") : '违反社区规则'}',
              updated_at = NOW()
          WHERE id = ${channelId}
        `);
        return NextResponse.json({
          success: true,
          message: '频道已封禁',
        });
      } else if (banStatus === 'active') {
        // 解封频道
        await db.execute(`
          UPDATE channels 
          SET ban_status = 'active', 
              ban_reason = NULL,
              updated_at = NOW()
          WHERE id = ${channelId}
        `);
        return NextResponse.json({
          success: true,
          message: '频道已解封',
        });
      }
    }

    // 检查是否是频道管理员
    const isChannelAdmin = await checkChannelAdmin(db, channelId, userId || '');

    if (!isChannelAdmin && !isForumAdmin) {
      return NextResponse.json(
        { error: '没有权限编辑此频道' },
        { status: 403 }
      );
    }

    // 更新频道基本信息
    const updates: string[] = [];
    if (name) updates.push(`name = '${name.replace(/'/g, "''")}'`);
    if (description !== undefined) updates.push(`description = ${description ? `'${description.replace(/'/g, "''")}'` : 'NULL'}`);
    if (iconKey !== undefined) updates.push(`icon_key = ${iconKey ? `'${iconKey}'` : 'NULL'}`);
    if (iconUrl !== undefined) updates.push(`icon_url = ${iconUrl ? `'${iconUrl}'` : 'NULL'}`);
    updates.push(`updated_at = NOW()`);

    if (updates.length > 1) {
      await db.execute(`
        UPDATE channels SET ${updates.join(', ')} WHERE id = ${channelId}
      `);
    }

    return NextResponse.json({
      success: true,
      message: '频道更新成功',
    });
  } catch (error) {
    console.error('更新频道失败:', error);
    return NextResponse.json(
      { error: '更新频道失败' },
      { status: 500 }
    );
  }
}

// 删除频道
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

    const db = await getDb();

    // 检查权限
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

    // 官方频道不能删除
    if (channel.is_official) {
      return NextResponse.json(
        { error: '官方频道不能删除' },
        { status: 400 }
      );
    }

    // 检查是否是频道创建者或系统管理员
    const isCreator = channel.creator_id === parseInt(userId || '0');
    const isSystemAdmin = ADMIN_EMAILS.includes(String(channel.creator_email || ''));

    if (!isCreator && !isSystemAdmin) {
      return NextResponse.json(
        { error: '只有频道创建者或系统管理员可以删除频道' },
        { status: 403 }
      );
    }

    // 删除频道
    await db.execute(`DELETE FROM channels WHERE id = ${channelId}`);

    return NextResponse.json({
      success: true,
      message: '频道删除成功',
    });
  } catch (error) {
    console.error('删除频道失败:', error);
    return NextResponse.json(
      { error: '删除频道失败' },
      { status: 500 }
    );
  }
}
