export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../../lib/ensure-tables';

// 安全的插件权限列表 - 不包含任何管理员级别的危险权限
export const SAFE_PLUGIN_PERMISSIONS = {
  // 基础权限
  read: { label: '读取公开数据', level: 'basic', description: '读取公开的帖子、评论、用户信息' },
  write: { label: '创建/修改内容', level: 'standard', description: '创建和修改自己的帖子、评论' },
  
  // 标准权限
  notification: { label: '发送通知', level: 'standard', description: '向用户发送通知消息' },
  storage: { label: '本地存储', level: 'standard', description: '使用浏览器本地存储功能' },
  network: { label: '网络请求', level: 'standard', description: '发起网络请求（仅限白名单域名）' },
  
  // 高级权限（需要审核）
  user_data: { label: '访问用户数据', level: 'advanced', description: '读取当前登录用户的详细资料' },
  theme: { label: '修改界面主题', level: 'advanced', description: '修改用户的界面主题设置' },
  custom_page: { label: '自定义页面', level: 'advanced', description: '添加自定义页面到导航' },
} as const;

// 禁止的权限 - 插件绝对不能拥有这些权限
export const FORBIDDEN_PERMISSIONS = [
  'admin',        // 管理员权限
  'moderate',     // 审核权限
  'ban_user',     // 封禁用户
  'delete_user',  // 删除用户
  'manage_posts', // 管理帖子
  'system',       // 系统权限
  'super',        // 超级权限
  'security',     // 安全相关
  'audit',        // 审计权限
];

/**
 * GET /api/admin/plugins/review - 获取待审核插件列表
 */
export async function GET(request: NextRequest) {
  try {
    await ensureAllTables();
    const db = await getDb();
    
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') || 'pending'; // pending, approved, rejected, all
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const offset = (page - 1) * limit;
    const pluginId = searchParams.get('pluginId'); // 获取单个插件详情

    // 获取单个插件的详细信息（包含代码）
    if (pluginId) {
      const pluginResult = await db.execute(`
        SELECT 
          p.*,
          u.username as author_name,
          u.email as author_email
        FROM plugins p
        LEFT JOIN users u ON p.author_id = u.id
        WHERE p.id = ${pluginId}
      `);

      if (pluginResult.rows.length === 0) {
        return NextResponse.json(
          { success: false, error: '插件不存在' },
          { status: 404 }
        );
      }

      const plugin = pluginResult.rows[0] as any;

      // 获取最新版本的代码
      const versionResult = await db.execute(`
        SELECT * FROM plugin_versions
        WHERE plugin_id = ${pluginId}
        ORDER BY created_at DESC
        LIMIT 1
      `);

      const version = versionResult.rows[0] as any;

      // 获取权限申请
      const permsResult = await db.execute(`
        SELECT permission, status, reason FROM plugin_permissions
        WHERE plugin_id = ${pluginId}
      `);

      return NextResponse.json({
        success: true,
        data: {
          plugin: {
            ...plugin,
            permissions: permsResult.rows,
            codeMain: version?.code_main || '',
            codeHtml: version?.code_html || '',
            codeCss: version?.code_css || '',
            version: version?.version || '1.0.0',
            changelog: version?.changelog || '',
          },
        },
      });
    }

    let whereClause = '';
    if (status !== 'all') {
      whereClause = `WHERE p.status = '${status}'`;
    }

    // 获取插件列表
    const pluginsResult = await db.execute(`
      SELECT 
        p.*,
        u.username as author_name,
        u.email as author_email,
        (SELECT COUNT(*) FROM plugin_versions pv WHERE pv.plugin_id = p.id) as version_count
      FROM plugins p
      LEFT JOIN users u ON p.author_id = u.id
      ${whereClause}
      ORDER BY p.created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `);

    // 获取总数
    const countResult = await db.execute(`
      SELECT COUNT(*) as total FROM plugins p ${whereClause}
    `);
    const total = (countResult.rows[0] as any)?.total || 0;

    // 获取每个插件的权限申请
    const plugins = await Promise.all(
      pluginsResult.rows.map(async (plugin: any) => {
        const permsResult = await db.execute(`
          SELECT permission, status, reason FROM plugin_permissions
          WHERE plugin_id = ${plugin.id}
        `);
        
        return {
          ...plugin,
          permissions: permsResult.rows,
        };
      })
    );

    return NextResponse.json({
      success: true,
      data: {
        plugins,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    console.error('获取待审核插件失败:', error);
    return NextResponse.json(
      { success: false, error: '获取待审核插件失败' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/admin/plugins/review - 审核插件
 */
export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();
    const db = await getDb();
    
    const body = await request.json();
    const { pluginId, action, reason, permissions } = body;

    if (!pluginId || !action) {
      return NextResponse.json(
        { success: false, error: '缺少必要参数' },
        { status: 400 }
      );
    }

    if (!['approve', 'reject', 'takedown'].includes(action)) {
      return NextResponse.json(
        { success: false, error: '无效的操作类型' },
        { status: 400 }
      );
    }

    // 获取插件信息
    const pluginResult = await db.execute(`
      SELECT * FROM plugins WHERE id = ${pluginId}
    `);

    if (pluginResult.rows.length === 0) {
      return NextResponse.json(
        { success: false, error: '插件不存在' },
        { status: 404 }
      );
    }

    const plugin = pluginResult.rows[0] as any;

    if (action === 'approve') {
      // 验证权限是否都在安全列表中
      if (permissions && Array.isArray(permissions)) {
        const forbiddenFound = permissions.filter(p => FORBIDDEN_PERMISSIONS.includes(p));
        if (forbiddenFound.length > 0) {
          return NextResponse.json(
            { success: false, error: `禁止授权以下权限: ${forbiddenFound.join(', ')}` },
            { status: 400 }
          );
        }
      }

      // 批准插件
      await db.execute(`
        UPDATE plugins 
        SET status = 'approved', 
            published_at = NOW(),
            updated_at = NOW()
        WHERE id = ${pluginId}
      `);

      // 批准版本
      await db.execute(`
        UPDATE plugin_versions 
        SET status = 'approved',
            reviewed_at = NOW()
        WHERE plugin_id = ${pluginId} AND status = 'pending'
      `);

      // 批准权限
      if (permissions && Array.isArray(permissions)) {
        // 先清除所有权限
        await db.execute(`
          DELETE FROM plugin_permissions WHERE plugin_id = ${pluginId}
        `);
        
        // 添加批准的权限
        for (const perm of permissions) {
          if (SAFE_PLUGIN_PERMISSIONS[perm as keyof typeof SAFE_PLUGIN_PERMISSIONS]) {
            await db.execute(`
              INSERT INTO plugin_permissions (plugin_id, permission, status, reason)
              VALUES (${pluginId}, '${perm}', 'approved', '管理员审核通过')
            `);
          }
        }
      } else {
        // 批准所有待审核权限
        await db.execute(`
          UPDATE plugin_permissions 
          SET status = 'approved'
          WHERE plugin_id = ${pluginId} AND status = 'pending'
        `);
      }

      return NextResponse.json({
        success: true,
        message: '插件已批准上架',
      });
    } else if (action === 'takedown') {
      // 下架插件
      const escapedReason = (reason || '管理员下架').replace(/'/g, "''");
      
      await db.execute(`
        UPDATE plugins 
        SET status = 'taken_down',
            updated_at = NOW()
        WHERE id = ${pluginId}
      `);

      return NextResponse.json({
        success: true,
        message: '插件已下架',
      });
    } else {
      // 拒绝插件
      const escapedReason = (reason || '审核未通过').replace(/'/g, "''");
      
      await db.execute(`
        UPDATE plugins 
        SET status = 'rejected',
            updated_at = NOW()
        WHERE id = ${pluginId}
      `);

      // 更新版本状态
      await db.execute(`
        UPDATE plugin_versions 
        SET status = 'rejected',
            reviewed_at = NOW(),
            review_note = '${escapedReason}'
        WHERE plugin_id = ${pluginId} AND status = 'pending'
      `);

      return NextResponse.json({
        success: true,
        message: '插件已拒绝',
      });
    }
  } catch (error) {
    console.error('审核插件失败:', error);
    return NextResponse.json(
      { success: false, error: '审核插件失败' },
      { status: 500 }
    );
  }
}
