export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb, S3Storage } from 'coze-coding-dev-sdk';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';
import { ensureChannelsTable, ensureChannelAdminsTable, ensurePostsTable } from '../lib/ensure-tables';
import { guardFeature } from '@/lib/aegis/punish';

// 初始化对象存储
const storage = new S3Storage({
  endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
  accessKey: '',
  secretKey: '',
  bucketName: process.env.COZE_BUCKET_NAME,
  region: 'cn-beijing',
});

// 确保频道相关表存在
async function ensureChannelTables() {
  await ensureChannelsTable();
  await ensureChannelAdminsTable();
  await ensurePostsTable(); // 确保 posts 表有 channel_id 字段
}

// 获取频道列表
export async function GET(request: NextRequest) {
  try {
    await ensureChannelTables();

    const searchParams = request.nextUrl.searchParams;
    const search = searchParams.get('search') || '';
    const userId = searchParams.get('userId'); // 当前登录用户ID
    const limit = parseInt(searchParams.get('limit') || '50');

    const db = await getDb();

    // 重置today_post_count（如果是新的一天）
    await db.execute(`
      UPDATE channels 
      SET today_post_count = 0, last_post_date = CURRENT_DATE
      WHERE last_post_date IS NULL OR last_post_date < CURRENT_DATE
    `);

    // 构建搜索条件
    let query = `
      SELECT c.*, 
              u.username as creator_username,
              u.email as creator_email,
              (SELECT COUNT(*) FROM channel_admins ca WHERE ca.channel_id = c.id) as admin_count
       FROM channels c
       LEFT JOIN users u ON c.creator_id = u.id
    `;
    
    if (search) {
      query += ` WHERE (c.name ILIKE '%${search.replace(/'/g, "''")}%' OR c.description ILIKE '%${search.replace(/'/g, "''")}%')`;
    }
    
    query += ` ORDER BY c.is_official DESC, c.today_post_count DESC, c.post_count DESC, c.created_at DESC LIMIT ${limit}`;

    // 获取频道列表（官方频道置顶，其他按当日发帖量排序）
    const result = await db.execute(query);

    // 获取用户管理的频道
    let userAdminChannels: number[] = [];
    if (userId) {
      const adminResult = await db.execute(`
        SELECT channel_id FROM channel_admins WHERE user_id = ${parseInt(userId as string)}
      `);
      userAdminChannels = (adminResult?.rows || []).map((row: any) => row.channel_id);
    }

    const channels = await Promise.all((result?.rows || []).map(async (channel: any) => {
      let iconUrl = channel.icon_url;
      if (channel.icon_key) {
        try {
          iconUrl = await storage.generatePresignedUrl({
            key: channel.icon_key,
            expireTime: 7 * 24 * 60 * 60,
          });
        } catch (error) {
          console.error('生成频道图标URL失败:', error);
        }
      }

      const isAdmin = userId && (
        userAdminChannels.includes(channel.id) ||
        channel.creator_id === parseInt(userId) ||
        ADMIN_EMAILS.includes(channel.creator_email)
      );

      return {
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
        isAdmin: !!isAdmin,
        adminCount: channel.admin_count || 0,
      };
    }));

    return NextResponse.json({
      success: true,
      channels,
    });
  } catch (error) {
    console.error('获取频道列表失败:', error);
    return NextResponse.json(
      { error: '获取频道列表失败' },
      { status: 500 }
    );
  }
}

// 创建频道
export async function POST(request: NextRequest) {
  try {
    await ensureChannelTables();

    const body = await request.json();
    const { name, description, iconKey, iconUrl, userId } = body;

    if (!name || !userId) {
      return NextResponse.json(
        { error: '频道名称和用户ID不能为空' },
        { status: 400 }
      );
    }

    // AEGIS 处罚检查：创建频道限制
    const aegisChannelDenial = await guardFeature(Number(userId), 'channel_create');
    if (aegisChannelDenial) return aegisChannelDenial;

    // 检查频道名是否已存在
    const db = await getDb();
    const existingChannel = await db.execute(
      `SELECT id FROM channels WHERE name = '${name.replace(/'/g, "''")}'`
    );

    if (existingChannel.rows.length > 0) {
      return NextResponse.json(
        { error: '频道名称已存在' },
        { status: 400 }
      );
    }

    // 创建频道
    const result = await db.execute(`
      INSERT INTO channels (name, description, icon_key, icon_url, creator_id, is_official)
      VALUES ('${name.replace(/'/g, "''")}', ${description ? `'${description.replace(/'/g, "''")}'` : 'NULL'}, 
              ${iconKey ? `'${iconKey}'` : 'NULL'}, ${iconUrl ? `'${iconUrl}'` : 'NULL'}, 
              ${parseInt(userId)}, false)
      RETURNING id
    `);

    const channelId = result.rows[0].id;

    // 创建者自动成为频道管理员
    await db.execute(`
      INSERT INTO channel_admins (channel_id, user_id, role)
      VALUES (${channelId}, ${parseInt(userId)}, 'admin')
    `);

    return NextResponse.json({
      success: true,
      channelId,
      message: '频道创建成功',
    });
  } catch (error) {
    console.error('创建频道失败:', error);
    return NextResponse.json(
      { error: '创建频道失败' },
      { status: 500 }
    );
  }
}
