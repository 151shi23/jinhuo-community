export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';
import { ensureChannelProTables } from '@/lib/db-channel-pro';

// 获取所有频道列表（管理员）
export async function GET(request: NextRequest) {
  try {
    await ensureChannelProTables();
    const db = await getDb();
    
    const userId = request.nextUrl.searchParams.get('userId');
    console.log('[Admin ChannelPro] userId:', userId);
    
    // 验证管理员权限
    if (userId) {
      const userResult = await db.execute(`
        SELECT email FROM users WHERE id = ${parseInt(userId)}
      `);
      const userEmail = (userResult.rows[0] as any)?.email;
      console.log('[Admin ChannelPro] userEmail:', userEmail, 'isAdmin:', ADMIN_EMAILS.includes(userEmail));
      
      if (!ADMIN_EMAILS.includes(userEmail)) {
        return NextResponse.json({ success: false, error: '无权限' }, { status: 403 });
      }
    }

    // 分步获取数据，避免复杂JOIN
    // 1. 获取基础频道数据
    const channelsResult = await db.execute(`
      SELECT 
        c.id,
        c.name,
        c.description,
        c.logo_url,
        c.owner_id,
        c.version,
        c.member_count,
        c.is_paused,
        c.created_at
      FROM channel_pro c
      ORDER BY c.created_at DESC
    `);

    // 2. 获取创建者信息
    const ownerIds = channelsResult.rows.map((r: any) => r.owner_id).filter(Boolean);
    let owners: Record<number, { username: string; email: string }> = {};
    if (ownerIds.length > 0) {
      const ownersResult = await db.execute(`
        SELECT id, username, email FROM users WHERE id IN (${ownerIds.join(',')})
      `);
      ownersResult.rows.forEach((row: any) => {
        owners[row.id] = { username: row.username, email: row.email };
      });
    }

    // 3. 获取认证信息（实际列名：cert_type, cert_text）
    const channelIds = channelsResult.rows.map((r: any) => r.id);
    let certs: Record<number, { cert_type: string; cert_text: string }> = {};
    if (channelIds.length > 0) {
      try {
        const certsResult = await db.execute(`
          SELECT channel_id, cert_type, cert_text FROM channel_pro_certifications
        `);
        certsResult.rows.forEach((row: any) => {
          if (channelIds.includes(row.channel_id)) {
            certs[row.channel_id] = { cert_type: row.cert_type, cert_text: row.cert_text };
          }
        });
      } catch (e) {
        console.log('[Admin ChannelPro] 获取认证信息失败，可能表不存在');
      }
    }

    // 4. 获取封禁信息
    let bans: Record<number, { is_banned: boolean; reason: string }> = {};
    if (channelIds.length > 0) {
      try {
        const bansResult = await db.execute(`
          SELECT channel_id, reason FROM channel_pro_bans
        `);
        bansResult.rows.forEach((row: any) => {
          if (channelIds.includes(row.channel_id)) {
            bans[row.channel_id] = { is_banned: true, reason: row.reason };
          }
        });
      } catch (e) {
        console.log('[Admin ChannelPro] 获取封禁信息失败，可能表不存在');
      }
    }

    // 5. 获取月费设置
    let fees: Record<number, number> = {};
    if (channelIds.length > 0) {
      try {
        const feesResult = await db.execute(`
          SELECT channel_id, member_price FROM channel_pro_settings
        `);
        feesResult.rows.forEach((row: any) => {
          if (channelIds.includes(row.channel_id)) {
            fees[row.channel_id] = row.member_price || 0;
          }
        });
      } catch (e) {
        console.log('[Admin ChannelPro] 获取月费设置失败，可能表不存在');
      }
    }

    // 组装数据
    const channels = channelsResult.rows.map((row: any) => {
      const owner = owners[row.owner_id] || { username: '未知', email: '' };
      const cert = certs[row.id] || { cert_type: null, cert_text: null };
      const ban = bans[row.id] || { is_banned: false, reason: null };
      
      return {
        id: row.id,
        name: row.name,
        description: row.description,
        logo_url: row.logo_url,
        owner_id: row.owner_id,
        owner_name: owner.username,
        owner_email: owner.email,
        version: row.version,
        member_count: row.member_count || 0,
        is_paused: row.is_paused,
        is_banned: ban.is_banned,
        ban_reason: ban.reason,
        cert_type: cert.cert_type,
        cert_text: cert.cert_text,
        monthly_fee: fees[row.id] || 0,
        created_at: row.created_at
      };
    });

    console.log('[Admin ChannelPro] found channels:', channels.length);
    return NextResponse.json({ success: true, channels });
  } catch (error) {
    console.error('[Admin ChannelPro] 获取频道列表失败:', error);
    return NextResponse.json({ 
      success: false, 
      error: error instanceof Error ? error.message : '服务器错误' 
    }, { status: 500 });
  }
}
