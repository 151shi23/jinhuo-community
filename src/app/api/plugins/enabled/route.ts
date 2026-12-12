export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../lib/ensure-tables';

/**
 * GET /api/plugins/enabled
 * 获取当前用户已启用并加载的插件
 * 
 * 请求头：
 * - x-user-id: 当前登录用户ID
 */
export async function GET(request: Request) {
  try {
    await ensureAllTables();
    
    // 获取当前用户ID（从header中获取）
    const userId = request.headers.get('x-user-id');
    
    if (!userId) {
      // 未登录用户不加载任何插件
      return NextResponse.json({
        success: true,
        data: {
          plugins: [],
          count: 0,
        },
      });
    }

    const db = await getDb();
    
    // 查询用户已安装且已启用的插件
    // 同时获取插件的代码（从plugin_versions表获取最新版本的代码）
    const result = await db.execute(`
      SELECT 
        p.id,
        p.slug,
        p.name,
        p.permissions,
        COALESCE(pv.code_main, '') as "codeMain",
        COALESCE(pv.code_html, '') as "codeHtml",
        COALESCE(pv.code_css, '') as "codeCss"
      FROM user_installed_plugins uip
      JOIN plugins p ON uip.plugin_id = p.id
      LEFT JOIN LATERAL (
        SELECT code_main, code_html, code_css
        FROM plugin_versions
        WHERE plugin_id = p.id
        ORDER BY created_at DESC
        LIMIT 1
      ) pv ON true
      WHERE uip.user_id = ${userId}
        AND uip.is_enabled = true
        AND p.status = 'approved'
    `);

    const plugins = result.rows;

    return NextResponse.json({
      success: true,
      data: {
        plugins,
        count: plugins.length,
      },
    });
  } catch (error) {
    console.error('获取已启用插件失败:', error);
    return NextResponse.json(
      { success: false, error: '获取插件列表失败' },
      { status: 500 }
    );
  }
}
