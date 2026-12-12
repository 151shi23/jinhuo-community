export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';

// 确保会员等级表完整
async function ensureMemberTiersTable() {
  const db = await getDb();
  
  // 先创建基础表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS channel_pro_member_tiers (
      id SERIAL PRIMARY KEY,
      channel_id INTEGER NOT NULL,
      name VARCHAR(50) NOT NULL,
      tier_level INTEGER DEFAULT 1,
      price INTEGER DEFAULT 0,
      original_price INTEGER DEFAULT 0,
      duration_type VARCHAR(20) DEFAULT 'monthly',
      badge_icon VARCHAR(20),
      badge_color VARCHAR(20),
      can_voice BOOLEAN DEFAULT true,
      can_access_boards BOOLEAN DEFAULT true,
      can_access_chats BOOLEAN DEFAULT true,
      access_board_ids TEXT,
      access_chat_ids TEXT,
      discount_rate INTEGER DEFAULT 0,
      mute_immunity BOOLEAN DEFAULT false,
      priority_support BOOLEAN DEFAULT false,
      custom_title BOOLEAN DEFAULT false,
      is_active BOOLEAN DEFAULT true,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
  
  // 确保is_active列存在
  try {
    await db.execute(`ALTER TABLE channel_pro_member_tiers ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true`);
  } catch (e) {
    // 忽略列已存在的错误
  }
}

// 格式化会员等级数据
function formatTier(row: any) {
  return {
    id: row.id,
    channelId: row.channel_id,
    name: row.name,
    tierLevel: row.tier_level,
    price: row.price,
    originalPrice: row.original_price,
    durationType: row.duration_type,
    badgeIcon: row.badge_icon,
    badgeColor: row.badge_color,
    canVoice: row.can_voice,
    canAccessBoards: row.can_access_boards,
    canAccessChats: row.can_access_chats,
    accessBoardIds: row.access_board_ids ? row.access_board_ids.split(',') : [],
    accessChatIds: row.access_chat_ids ? row.access_chat_ids.split(',') : [],
    discountRate: row.discount_rate,
    muteImmunity: row.mute_immunity,
    prioritySupport: row.priority_support,
    customTitle: row.custom_title,
    isActive: row.is_active,
    createdAt: row.created_at
  };
}

/**
 * GET /api/channel-pro/[id]/member-tiers
 * 获取频道会员等级列表
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureMemberTiersTable();
    
    const db = await getDb();
    const { id } = await params;
    const channelId = parseInt(id);

    // 获取会员等级列表
    const tiersResult = await db.execute(
      `SELECT * FROM channel_pro_member_tiers WHERE channel_id = ${channelId} AND is_active = true ORDER BY tier_level ASC, price ASC`
    );

    // 如果没有会员等级，创建默认等级
    if (!tiersResult.rows || tiersResult.rows.length === 0) {
      // 创建默认会员等级
      const defaultTiers = [
        { name: '普通会员', level: 1, price: 100, badge: '🥉', color: '#CD7F32', muteImmunity: false, customTitle: false },
        { name: '高级会员', level: 2, price: 300, badge: '🥈', color: '#C0C0C0', muteImmunity: true, customTitle: false },
        { name: '超级会员', level: 3, price: 500, badge: '🥇', color: '#FFD700', muteImmunity: true, customTitle: true },
      ];

      for (const tier of defaultTiers) {
        await db.execute(
          `INSERT INTO channel_pro_member_tiers (channel_id, name, tier_level, price, original_price, badge_icon, badge_color, can_voice, can_access_boards, can_access_chats, mute_immunity, custom_title, is_active) VALUES (${channelId}, '${tier.name}', ${tier.level}, ${tier.price}, ${tier.price}, '${tier.badge}', '${tier.color}', true, true, true, ${tier.muteImmunity}, ${tier.customTitle}, true)`
        );
      }

      // 重新获取
      const newTiersResult = await db.execute(
        `SELECT * FROM channel_pro_member_tiers WHERE channel_id = ${channelId} AND is_active = true ORDER BY tier_level ASC`
      );

      return NextResponse.json({
        success: true,
        tiers: (newTiersResult.rows || []).map(formatTier)
      });
    }

    return NextResponse.json({
      success: true,
      tiers: (tiersResult.rows || []).map(formatTier)
    });
  } catch (error) {
    console.error('获取会员等级失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * POST /api/channel-pro/[id]/member-tiers
 * 创建会员等级（频道主/管理员）
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureMemberTiersTable();
    
    const db = await getDb();
    const { id } = await params;
    const channelId = parseInt(id);
    const body = await request.json();

    const {
      userId,
      name,
      tierLevel,
      price,
      originalPrice,
      durationType,
      badgeIcon,
      badgeColor,
      canVoice,
      canAccessBoards,
      canAccessChats,
      accessBoardIds,
      accessChatIds,
      discountRate,
      muteImmunity,
      prioritySupport,
      customTitle
    } = body;

    if (!userId || !name || price === undefined) {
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

    // 创建会员等级
    const escapedName = name.replace(/'/g, "''");
    const escapedBadgeIcon = badgeIcon ? badgeIcon.replace(/'/g, "''") : null;
    const escapedBadgeColor = badgeColor ? badgeColor.replace(/'/g, "''") : null;
    
    const result = await db.execute(
      `INSERT INTO channel_pro_member_tiers (channel_id, name, tier_level, price, original_price, duration_type, badge_icon, badge_color, can_voice, can_access_boards, can_access_chats, access_board_ids, access_chat_ids, discount_rate, mute_immunity, priority_support, custom_title, is_active, created_at) VALUES (${channelId}, '${escapedName}', ${tierLevel || 1}, ${price}, ${originalPrice || price}, '${durationType || 'monthly'}', ${escapedBadgeIcon ? `'${escapedBadgeIcon}'` : 'NULL'}, ${escapedBadgeColor ? `'${escapedBadgeColor}'` : 'NULL'}, ${canVoice !== false ? 'true' : 'false'}, ${canAccessBoards !== false ? 'true' : 'false'}, ${canAccessChats !== false ? 'true' : 'false'}, ${accessBoardIds ? `'${accessBoardIds}'` : 'NULL'}, ${accessChatIds ? `'${accessChatIds}'` : 'NULL'}, ${discountRate || 0}, ${muteImmunity ? 'true' : 'false'}, ${prioritySupport ? 'true' : 'false'}, ${customTitle ? 'true' : 'false'}, true, NOW()) RETURNING id`
    );

    const tierId = (result.rows?.[0] as any)?.id;

    return NextResponse.json({
      success: true,
      message: '会员等级创建成功',
      tierId
    });
  } catch (error) {
    console.error('创建会员等级失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * PUT /api/channel-pro/[id]/member-tiers
 * 更新会员等级（频道主/管理员）
 */
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureMemberTiersTable();
    
    const db = await getDb();
    const { id } = await params;
    const channelId = parseInt(id);
    const body = await request.json();

    const {
      userId,
      tierId,
      name,
      tierLevel,
      price,
      originalPrice,
      durationType,
      badgeIcon,
      badgeColor,
      canVoice,
      canAccessBoards,
      canAccessChats,
      accessBoardIds,
      accessChatIds,
      discountRate,
      muteImmunity,
      prioritySupport,
      customTitle,
      isActive
    } = body;

    if (!userId || !tierId) {
      return NextResponse.json({ success: false, error: '缺少参数' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);
    const tierIdInt = parseInt(tierId);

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

    // 更新会员等级
    const updates: string[] = [];
    
    if (name !== undefined) updates.push(`name = '${name.replace(/'/g, "''")}'`);
    if (tierLevel !== undefined) updates.push(`tier_level = ${tierLevel}`);
    if (price !== undefined) updates.push(`price = ${price}`);
    if (originalPrice !== undefined) updates.push(`original_price = ${originalPrice}`);
    if (durationType !== undefined) updates.push(`duration_type = '${durationType}'`);
    if (badgeIcon !== undefined) updates.push(`badge_icon = ${badgeIcon ? `'${badgeIcon}'` : 'NULL'}`);
    if (badgeColor !== undefined) updates.push(`badge_color = ${badgeColor ? `'${badgeColor}'` : 'NULL'}`);
    if (canVoice !== undefined) updates.push(`can_voice = ${canVoice ? 'true' : 'false'}`);
    if (canAccessBoards !== undefined) updates.push(`can_access_boards = ${canAccessBoards ? 'true' : 'false'}`);
    if (canAccessChats !== undefined) updates.push(`can_access_chats = ${canAccessChats ? 'true' : 'false'}`);
    if (accessBoardIds !== undefined) updates.push(`access_board_ids = ${accessBoardIds ? `'${accessBoardIds}'` : 'NULL'}`);
    if (accessChatIds !== undefined) updates.push(`access_chat_ids = ${accessChatIds ? `'${accessChatIds}'` : 'NULL'}`);
    if (discountRate !== undefined) updates.push(`discount_rate = ${discountRate}`);
    if (muteImmunity !== undefined) updates.push(`mute_immunity = ${muteImmunity ? 'true' : 'false'}`);
    if (prioritySupport !== undefined) updates.push(`priority_support = ${prioritySupport ? 'true' : 'false'}`);
    if (customTitle !== undefined) updates.push(`custom_title = ${customTitle ? 'true' : 'false'}`);
    if (isActive !== undefined) updates.push(`is_active = ${isActive ? 'true' : 'false'}`);

    if (updates.length === 0) {
      return NextResponse.json({ success: false, error: '没有更新内容' }, { status: 400 });
    }

    await db.execute(
      `UPDATE channel_pro_member_tiers SET ${updates.join(', ')} WHERE id = ${tierIdInt} AND channel_id = ${channelId}`
    );

    return NextResponse.json({
      success: true,
      message: '会员等级更新成功'
    });
  } catch (error) {
    console.error('更新会员等级失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * DELETE /api/channel-pro/[id]/member-tiers
 * 删除会员等级（频道主/管理员）
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureMemberTiersTable();
    
    const db = await getDb();
    const { id } = await params;
    const channelId = parseInt(id);
    const url = new URL(request.url);
    const userId = url.searchParams.get('userId');
    const tierId = url.searchParams.get('tierId');

    if (!userId || !tierId) {
      return NextResponse.json({ success: false, error: '缺少参数' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);
    const tierIdInt = parseInt(tierId);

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

    // 软删除会员等级
    await db.execute(
      `UPDATE channel_pro_member_tiers SET is_active = false WHERE id = ${tierIdInt} AND channel_id = ${channelId}`
    );

    return NextResponse.json({
      success: true,
      message: '会员等级删除成功'
    });
  } catch (error) {
    console.error('删除会员等级失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
