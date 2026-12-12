/**
 * 频道por全局设置API
 * 管理员可配置各项费用和限制
 */

export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureChannelProTables } from '@/lib/db-channel-pro';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';

// 验证管理员权限
async function checkAdmin(userEmail?: string): Promise<boolean> {
  if (!userEmail) return false;
  return ADMIN_EMAILS.includes(userEmail);
}

// GET: 获取全局设置
export async function GET(request: NextRequest) {
  try {
    await ensureChannelProTables();
    const db = await getDb();

    const result = await db.execute(`
      SELECT * FROM channel_pro_global_settings WHERE id = 1
    `);

    if (result.rows.length === 0) {
      return NextResponse.json({
        success: true,
        settings: {
          create_price: 55,
          default_monthly_price: 35,
          pro_max_price: 100,
          entry_fee_rate: 10,
          member_fee_rate: 10,
          shop_fee_rate: 15,
          max_members_standard: 500,
          max_members_pro_max: 0,
          max_admins_standard: 5,
          max_admins_pro_max: 0,
          max_boards_standard: 10,
          max_boards_pro_max: 0,
          max_chats_standard: 5,
          max_chats_pro_max: 0,
          max_products_standard: 20,
          max_products_pro_max: 0,
          max_blacklist_standard: 500,
          max_blacklist_pro_max: 0,
          max_invite_codes_standard: 50,
          max_invite_codes_pro_max: 0,
        }
      });
    }

    return NextResponse.json({
      success: true,
      settings: result.rows[0]
    });
  } catch (error) {
    console.error('获取全局设置失败:', error);
    return NextResponse.json({
      success: false,
      error: '获取设置失败'
    }, { status: 500 });
  }
}

// PUT: 更新全局设置（管理员）
export async function PUT(request: NextRequest) {
  try {
    await ensureChannelProTables();
    const body = await request.json();
    const { userEmail, ...settings } = body;

    // 验证管理员权限
    const isAdmin = await checkAdmin(userEmail);
    if (!isAdmin) {
      return NextResponse.json({
        success: false,
        error: '无权限操作'
      }, { status: 403 });
    }

    const db = await getDb();

    // 构建更新语句
    const fields = [
      'create_price', 'default_monthly_price', 'pro_max_price',
      'entry_fee_rate', 'member_fee_rate', 'shop_fee_rate',
      'max_members_standard', 'max_members_pro_max',
      'max_admins_standard', 'max_admins_pro_max',
      'max_boards_standard', 'max_boards_pro_max',
      'max_chats_standard', 'max_chats_pro_max',
      'max_products_standard', 'max_products_pro_max',
      'max_blacklist_standard', 'max_blacklist_pro_max',
      'max_invite_codes_standard', 'max_invite_codes_pro_max'
    ];

    const updates: string[] = ['updated_at = CURRENT_TIMESTAMP'];
    
    for (const field of fields) {
      if (settings[field] !== undefined) {
        updates.push(`${field} = ${settings[field]}`);
      }
    }

    await db.execute(`
      UPDATE channel_pro_global_settings 
      SET ${updates.join(', ')}
      WHERE id = 1
    `);

    return NextResponse.json({
      success: true,
      message: '设置已更新'
    });
  } catch (error) {
    console.error('更新全局设置失败:', error);
    return NextResponse.json({
      success: false,
      error: '更新设置失败'
    }, { status: 500 });
  }
}
