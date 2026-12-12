/**
 * 频道por列表API
 * 获取频道列表、创建频道
 */

export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureChannelProTables } from '@/lib/db-channel-pro';

// GET: 获取频道列表
export async function GET(request: NextRequest) {
  try {
    await ensureChannelProTables();
    const db = await getDb();

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const userId = searchParams.get('userId');
    const search = searchParams.get('search');
    const offset = (page - 1) * limit;

    // 构建查询条件
    let whereClause = 'WHERE cp.is_active = true';
    const params: string[] = [];

    if (search) {
      const safeSearch = search.replace(/'/g, "''").replace(/%/g, '\\%').replace(/_/g, '\\_');
      whereClause += ` AND cp.name ILIKE '%${safeSearch}%'`;
    }

    // 获取频道列表（包含认证信息）
    const result = await db.execute(`
      SELECT
        cp.*,
        u.username as owner_name,
        cpc.cert_type,
        cpc.cert_text,
        (SELECT COUNT(*) FROM channel_pro_members cpm WHERE cpm.channel_id = cp.id) as actual_member_count
      FROM channel_pro cp
      LEFT JOIN users u ON cp.owner_id = u.id
      LEFT JOIN channel_pro_certifications cpc ON cp.id = cpc.channel_id
      ${whereClause}
      ORDER BY
        CASE WHEN cp.version = 'pro_max' THEN 0 ELSE 1 END,
        cp.member_count DESC,
        cp.created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `);

    // 获取总数
    const countResult = await db.execute(`
      SELECT COUNT(*) as total FROM channel_pro cp ${whereClause}
    `);
    const total = (countResult.rows[0] as any)?.total || 0;

    // 如果有userId，获取用户是否已加入这些频道
    let memberStatus: Record<number, boolean> = {};
    if (userId) {
      const memberResult = await db.execute(`
        SELECT channel_id FROM channel_pro_members WHERE user_id = ${parseInt(userId)}
      `);
      memberResult.rows.forEach((row: any) => {
        memberStatus[row.channel_id] = true;
      });
    }

    // 处理结果
    const channels = result.rows.map((row: any) => ({
      ...row,
      member_count: row.actual_member_count || row.member_count,
      is_joined: memberStatus[row.id] || false
    }));

    return NextResponse.json({
      success: true,
      channels,
      total,
      page,
      totalPages: Math.ceil(total / limit)
    });
  } catch (error) {
    console.error('获取频道列表失败:', error);
    return NextResponse.json({
      success: false,
      error: '获取频道列表失败'
    }, { status: 500 });
  }
}

// POST: 创建频道
export async function POST(request: NextRequest) {
  try {
    await ensureChannelProTables();
    const db = await getDb();
    const body = await request.json();

    const { userId, name, description, logoUrl } = body;

    if (!userId || !name) {
      return NextResponse.json({
        success: false,
        error: '缺少必填参数'
      }, { status: 400 });
    }

    const userIdInt = parseInt(userId);

    // 获取全局设置
    const settingsResult = await db.execute(`SELECT * FROM channel_pro_global_settings WHERE id = 1`);
    const settings = settingsResult.rows[0] as any;

    // 检查用户火币余额
    console.log(`[ChannelPro] 查询用户ID: ${userIdInt}, 类型: ${typeof userIdInt}`);
    const userResult = await db.execute(`
      SELECT id, fire_coins FROM users WHERE id = ${userIdInt}
    `);
    console.log(`[ChannelPro] 用户查询结果:`, JSON.stringify(userResult.rows));
    const user = userResult.rows[0] as any;

    // 获取用户余额
    const userCoins = parseInt(user?.fire_coins) || 0;
    const createPrice = parseInt(settings?.create_price) || 55;

    console.log(`[ChannelPro] 用户余额: ${userCoins}, 创建价格: ${createPrice}`);

    if (!user || userCoins < createPrice) {
      return NextResponse.json({
        success: false,
        error: `火币不足，创建频道需要 ${createPrice} 🔥币，当前余额 ${userCoins} 🔥币`
      }, { status: 400 });
    }

    // 检查用户是否已有频道（每个用户只能创建一个）
    const existingResult = await db.execute(`
      SELECT id FROM channel_pro WHERE owner_id = ${userIdInt}
    `);
    if (existingResult.rows.length > 0) {
      return NextResponse.json({
        success: false,
        error: '您已创建过频道，每个用户只能创建一个频道'
      }, { status: 400 });
    }

    // 扣除火币
    await db.execute(`
      UPDATE users SET fire_coins = fire_coins - ${createPrice} WHERE id = ${userIdInt}
    `);

    // 计算到期时间（1个月后）
    const expiredAt = new Date();
    expiredAt.setMonth(expiredAt.getMonth() + 1);

    // 创建频道
    const insertResult = await db.execute(`
      INSERT INTO channel_pro (owner_id, name, description, logo_url, expired_at)
      VALUES (${userIdInt}, '${name.replace(/'/g, "''")}', ${description ? `'${description.replace(/'/g, "''")}'` : 'NULL'}, ${logoUrl ? `'${logoUrl}'` : 'NULL'}, '${expiredAt.toISOString()}')
      RETURNING *
    `);
    const channel = insertResult.rows[0] as any;

    // 创建默认设置
    await db.execute(`
      INSERT INTO channel_pro_settings (channel_id, entry_mode, member_price)
      VALUES (${channel.id}, 'free', 0)
    `);

    // 创建默认主板块
    await db.execute(`
      INSERT INTO channel_pro_boards (channel_id, name, description, type, order_index)
      VALUES (${channel.id}, '综合讨论', '频道综合讨论区', 'text', 0)
    `);

    // 创建默认公告板块
    await db.execute(`
      INSERT INTO channel_pro_boards (channel_id, name, description, type, order_index)
      VALUES (${channel.id}, '公告', '频道公告区', 'announcement', 1)
    `);

    // 创建默认主群聊
    await db.execute(`
      INSERT INTO channel_pro_chats (channel_id, name, description, order_index)
      VALUES (${channel.id}, '综合聊天', '频道综合聊天室', 0)
    `);

    // 添加频道主为成员
    await db.execute(`
      INSERT INTO channel_pro_members (channel_id, user_id, nickname, is_member)
      VALUES (${channel.id}, ${userIdInt}, NULL, true)
    `);

    // 更新成员数
    await db.execute(`
      UPDATE channel_pro SET member_count = 1 WHERE id = ${channel.id}
    `);

    // 获取扣除后的火币余额
    const updatedUserResult = await db.execute(`
      SELECT fire_coins, "fireCoins" FROM users WHERE id = ${userIdInt}
    `);
    const newBalance = (updatedUserResult.rows[0] as any)?.fire_coins || (updatedUserResult.rows[0] as any)?.fireCoins || 0;

    return NextResponse.json({
      success: true,
      channel: {
        ...channel,
        settings: {
          entry_mode: 'free',
          member_price: 0
        }
      },
      newBalance
    });
  } catch (error) {
    console.error('创建频道失败:', error);
    return NextResponse.json({
      success: false,
      error: '创建频道失败'
    }, { status: 500 });
  }
}
