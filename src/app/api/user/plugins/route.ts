export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../lib/ensure-tables';

/**
 * GET /api/user/plugins - 获取用户已安装的插件列表
 */
export async function GET(request: NextRequest) {
  try {
    await ensureAllTables();
    const db = await getDb();
    
    // 获取用户ID
    const userId = request.headers.get('x-user-id');
    if (!userId) {
      // 临时使用第一个用户
      const userResult = await db.execute(`SELECT id FROM users ORDER BY id LIMIT 1`);
      if (userResult.rows.length === 0) {
        return NextResponse.json(
          { success: false, error: '请先登录' },
          { status: 401 }
        );
      }
    }

    const actualUserId = userId || (await db.execute(`SELECT id FROM users ORDER BY id LIMIT 1`)).rows[0]?.id;

    // 获取已安装的插件
    const result = await db.execute(`
      SELECT 
        uip.id as install_id,
        uip.plugin_id,
        uip.version,
        uip.is_enabled,
        uip.settings,
        uip.installed_at,
        p.slug,
        p.name,
        p.description,
        p.icon_url,
        p.category,
        p.type,
        p.price
      FROM user_installed_plugins uip
      JOIN plugins p ON uip.plugin_id = p.id
      WHERE uip.user_id = ${actualUserId}
      ORDER BY uip.installed_at DESC
    `);

    return NextResponse.json({
      success: true,
      data: {
        plugins: result.rows,
      },
    });
  } catch (error) {
    console.error('获取已安装插件失败:', error);
    return NextResponse.json(
      { success: false, error: '获取已安装插件失败' },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/user/plugins - 更新插件状态（装备/卸下）
 */
export async function PUT(request: NextRequest) {
  try {
    await ensureAllTables();
    const db = await getDb();
    
    const body = await request.json();
    const { pluginId, isEnabled } = body;

    if (pluginId === undefined) {
      return NextResponse.json(
        { success: false, error: '缺少插件ID' },
        { status: 400 }
      );
    }

    // 获取用户ID
    const userResult = await db.execute(`SELECT id FROM users ORDER BY id LIMIT 1`);
    if (userResult.rows.length === 0) {
      return NextResponse.json(
        { success: false, error: '请先登录' },
        { status: 401 }
      );
    }
    const userId = (userResult.rows[0] as any).id;

    // 检查插件是否已安装
    const installResult = await db.execute(`
      SELECT uip.*, p.slug, p.name FROM user_installed_plugins uip
      JOIN plugins p ON uip.plugin_id = p.id
      WHERE uip.user_id = ${userId} AND uip.plugin_id = ${pluginId}
    `);

    if (installResult.rows.length === 0) {
      return NextResponse.json(
        { success: false, error: '插件未安装' },
        { status: 404 }
      );
    }

    const install = installResult.rows[0] as any;
    
    // 更新启用状态
    const newEnabled = isEnabled !== undefined ? isEnabled : !install.is_enabled;
    
    await db.execute(`
      UPDATE user_installed_plugins
      SET is_enabled = ${newEnabled}, updated_at = NOW()
      WHERE user_id = ${userId} AND plugin_id = ${pluginId}
    `);

    return NextResponse.json({
      success: true,
      message: newEnabled ? '插件已装备' : '插件已卸下',
      data: { 
        isEnabled: newEnabled,
        pluginId,
        slug: install.slug,
        name: install.name,
      },
    });
  } catch (error) {
    console.error('更新插件状态失败:', error);
    return NextResponse.json(
      { success: false, error: '更新插件状态失败' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/user/plugins - 卸载插件
 */
export async function DELETE(request: NextRequest) {
  try {
    await ensureAllTables();
    const db = await getDb();
    
    const { searchParams } = new URL(request.url);
    const pluginId = searchParams.get('pluginId');

    if (!pluginId) {
      return NextResponse.json(
        { success: false, error: '缺少插件ID' },
        { status: 400 }
      );
    }

    // 获取用户ID
    const userResult = await db.execute(`SELECT id FROM users ORDER BY id LIMIT 1`);
    if (userResult.rows.length === 0) {
      return NextResponse.json(
        { success: false, error: '请先登录' },
        { status: 401 }
      );
    }
    const userId = (userResult.rows[0] as any).id;

    // 删除安装记录
    await db.execute(`
      DELETE FROM user_installed_plugins
      WHERE user_id = ${userId} AND plugin_id = ${pluginId}
    `);

    return NextResponse.json({
      success: true,
      message: '插件已卸载',
    });
  } catch (error) {
    console.error('卸载插件失败:', error);
    return NextResponse.json(
      { success: false, error: '卸载插件失败' },
      { status: 500 }
    );
  }
}
