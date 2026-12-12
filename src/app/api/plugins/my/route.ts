export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../lib/ensure-tables';

/**
 * GET /api/plugins/my - 获取用户相关的插件
 * - 审核中的插件
 * - 已上架的插件
 * - 已下载的插件
 */
export async function GET(request: NextRequest) {
  try {
    await ensureAllTables();
    const db = await getDb();
    
    // 获取用户ID（临时使用第一个用户）
    const userResult = await db.execute(`SELECT id FROM users ORDER BY id LIMIT 1`);
    if (userResult.rows.length === 0) {
      return NextResponse.json(
        { success: false, error: '请先登录' },
        { status: 401 }
      );
    }
    const userId = (userResult.rows[0] as any).id;

    // 获取我开发的插件（审核中、已上架、已下架、已拒绝）
    const developedResult = await db.execute(`
      SELECT 
        p.*,
        (SELECT COUNT(*) FROM user_installed_plugins uip WHERE uip.plugin_id = p.id) as install_count,
        (SELECT COUNT(*) FROM plugin_versions pv WHERE pv.plugin_id = p.id) as version_count
      FROM plugins p
      WHERE p.author_id = ${userId}
      ORDER BY p.updated_at DESC
    `);

    // 获取我下载/安装的插件
    const downloadedResult = await db.execute(`
      SELECT 
        p.*,
        uip.is_enabled,
        uip.installed_at,
        uip.version as installed_version
      FROM user_installed_plugins uip
      JOIN plugins p ON uip.plugin_id = p.id
      WHERE uip.user_id = ${userId}
      ORDER BY uip.installed_at DESC
    `);

    // 分类统计
    const developed = developedResult.rows as any[];
    const pending = developed.filter(p => p.status === 'pending');
    const approved = developed.filter(p => p.status === 'approved');
    const takenDown = developed.filter(p => p.status === 'taken_down');
    const rejected = developed.filter(p => p.status === 'rejected');
    const downloaded = downloadedResult.rows as any[];

    return NextResponse.json({
      success: true,
      data: {
        developed: {
          all: developed,
          pending,
          approved,
          takenDown,
          rejected,
          counts: {
            all: developed.length,
            pending: pending.length,
            approved: approved.length,
            takenDown: takenDown.length,
            rejected: rejected.length,
          },
        },
        downloaded: {
          all: downloaded,
          enabled: downloaded.filter(p => p.is_enabled),
          disabled: downloaded.filter(p => !p.is_enabled),
          counts: {
            all: downloaded.length,
            enabled: downloaded.filter(p => p.is_enabled).length,
            disabled: downloaded.filter(p => !p.is_enabled).length,
          },
        },
      },
    });
  } catch (error) {
    console.error('获取我的插件失败:', error);
    return NextResponse.json(
      { success: false, error: '获取我的插件失败' },
      { status: 500 }
    );
  }
}
