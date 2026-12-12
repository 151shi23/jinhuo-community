export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';

/**
 * POST /api/plugins/[slug]/review - 审核插件
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const body = await request.json();
    const { action, note } = body;
    const db = await getDb();

    // 获取插件
    const pluginResult = await db.execute(`
      SELECT * FROM plugins WHERE slug = '${slug}'
    `);

    if (pluginResult.rows.length === 0) {
      return NextResponse.json(
        { success: false, error: '插件不存在' },
        { status: 404 }
      );
    }

    const plugin = pluginResult.rows[0] as any;

    if (plugin.status !== 'pending') {
      return NextResponse.json(
        { success: false, error: '插件不在审核状态' },
        { status: 400 }
      );
    }

    if (action === 'approve') {
      // 审核通过
      await db.execute(`
        UPDATE plugins SET
          status = 'approved',
          published_at = NOW(),
          updated_at = NOW()
        WHERE slug = '${slug}'
      `);

      // 审核通过最新版本
      await db.execute(`
        UPDATE plugin_versions SET
          status = 'approved',
          reviewed_at = NOW()
        WHERE plugin_id = ${plugin.id} AND status = 'pending'
      `);

      // 审核通过权限申请
      await db.execute(`
        UPDATE plugin_permissions SET
          status = 'approved',
          reviewed_at = NOW()
        WHERE plugin_id = ${plugin.id} AND status = 'pending'
      `);

      return NextResponse.json({
        success: true,
        message: '插件审核通过，已上架',
      });
    } else if (action === 'reject') {
      // 审核拒绝
      await db.execute(`
        UPDATE plugins SET
          status = 'rejected',
          updated_at = NOW()
        WHERE slug = '${slug}'
      `);

      // 记录拒绝原因
      const escapedNote = (note || '').replace(/'/g, "''");
      await db.execute(`
        UPDATE plugin_versions SET
          status = 'rejected',
          review_note = '${escapedNote}',
          reviewed_at = NOW()
        WHERE plugin_id = ${plugin.id} AND status = 'pending'
      `);

      return NextResponse.json({
        success: true,
        message: '插件已拒绝',
      });
    } else {
      return NextResponse.json(
        { success: false, error: '无效的操作' },
        { status: 400 }
      );
    }
  } catch (error) {
    console.error('审核插件失败:', error);
    return NextResponse.json(
      { success: false, error: '审核插件失败' },
      { status: 500 }
    );
  }
}

/**
 * GET /api/plugins/[slug]/review - 获取审核信息
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
    const db = await getDb();

    // 获取插件基本信息
    const pluginResult = await db.execute(`
      SELECT 
        p.*,
        u.username as author_name,
        u.avatar as author_avatar
      FROM plugins p
      LEFT JOIN users u ON p.author_id = u.id
      WHERE p.slug = '${slug}'
    `);

    if (pluginResult.rows.length === 0) {
      return NextResponse.json(
        { success: false, error: '插件不存在' },
        { status: 404 }
      );
    }

    const plugin = pluginResult.rows[0] as any;

    // 获取所有版本
    const versionsResult = await db.execute(`
      SELECT * FROM plugin_versions
      WHERE plugin_id = ${plugin.id}
      ORDER BY created_at DESC
    `);

    // 获取权限申请
    const permissionsResult = await db.execute(`
      SELECT * FROM plugin_permissions
      WHERE plugin_id = ${plugin.id}
    `);

    // 获取钩子
    const hooksResult = await db.execute(`
      SELECT * FROM plugin_hooks
      WHERE plugin_id = ${plugin.id}
    `);

    return NextResponse.json({
      success: true,
      data: {
        plugin,
        versions: versionsResult.rows,
        permissions: permissionsResult.rows,
        hooks: hooksResult.rows,
      },
    });
  } catch (error) {
    console.error('获取审核信息失败:', error);
    return NextResponse.json(
      { success: false, error: '获取审核信息失败' },
      { status: 500 }
    );
  }
}
