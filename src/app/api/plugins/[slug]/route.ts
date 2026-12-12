export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../lib/ensure-tables';

/**
 * GET /api/plugins/[slug] - 获取插件详情
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    await ensureAllTables();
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

    // 只返回已上架的插件（管理员和作者可以看到其他状态的插件）
    if (plugin.status !== 'approved') {
      return NextResponse.json(
        { success: false, error: '插件不存在或未上架' },
        { status: 404 }
      );
    }

    // 获取最新版本
    const versionResult = await db.execute(`
      SELECT id, version, changelog, created_at
      FROM plugin_versions
      WHERE plugin_id = ${plugin.id} AND status = 'approved'
      ORDER BY created_at DESC
      LIMIT 1
    `);

    const version = versionResult.rows[0] || null;

    // 获取评价（前10条）
    const reviewsResult = await db.execute(`
      SELECT 
        r.id, r.rating, r.content, r.created_at,
        u.username, u.avatar
      FROM plugin_reviews r
      LEFT JOIN users u ON r.user_id = u.id
      WHERE r.plugin_id = ${plugin.id}
      ORDER BY r.created_at DESC
      LIMIT 10
    `);

    const reviews = reviewsResult.rows.map((r: any) => ({
      id: r.id,
      user_id: r.user_id,
      username: r.username || '匿名用户',
      avatar: r.avatar,
      rating: r.rating,
      content: r.content,
      created_at: r.created_at,
    }));

    // 获取权限
    const permissionsResult = await db.execute(`
      SELECT permission FROM plugin_permissions
      WHERE plugin_id = ${plugin.id} AND status = 'approved'
    `);

    const permissions = permissionsResult.rows.map((p: any) => p.permission);

    // 获取钩子
    const hooksResult = await db.execute(`
      SELECT hook_type FROM plugin_hooks
      WHERE plugin_id = ${plugin.id} AND is_active = true
    `);

    const hooks = hooksResult.rows.map((h: any) => h.hook_type);

    return NextResponse.json({
      success: true,
      data: {
        plugin: {
          id: plugin.id,
          slug: plugin.slug,
          name: plugin.name,
          description: plugin.description,
          long_description: plugin.long_description,
          author_id: plugin.author_id,
          author_name: plugin.author_name,
          author_avatar: plugin.author_avatar,
          category: plugin.category,
          type: plugin.type,
          price: plugin.price,
          icon_url: plugin.icon_url,
          cover_url: plugin.cover_url,
          screenshots: plugin.screenshots || [],
          version: version?.version || '1.0.0',
          download_count: plugin.download_count,
          purchase_count: plugin.purchase_count,
          rating_avg: plugin.rating_avg || 0,
          rating_count: plugin.rating_count,
          permissions,
          hooks,
          tags: plugin.tags || [],
          homepage_url: plugin.homepage_url,
          repository_url: plugin.repository_url,
          support_url: plugin.support_url,
          created_at: plugin.created_at,
          published_at: plugin.published_at,
        },
        version,
        reviews,
      },
    });
  } catch (error) {
    console.error('获取插件详情失败:', error);
    return NextResponse.json(
      { success: false, error: '获取插件详情失败' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/plugins/[slug] - 删除插件
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  try {
    const { slug } = await params;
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

    // 软删除（下架）
    await db.execute(`
      UPDATE plugins SET status = 'taken_down', updated_at = NOW()
      WHERE slug = '${slug}'
    `);

    return NextResponse.json({
      success: true,
      message: '插件已下架',
    });
  } catch (error) {
    console.error('删除插件失败:', error);
    return NextResponse.json(
      { success: false, error: '删除插件失败' },
      { status: 500 }
    );
  }
}
