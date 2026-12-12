export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../lib/ensure-tables';
import { guardFeature } from '@/lib/aegis/punish';

// 安全的插件权限列表
const SAFE_PERMISSIONS = ['read', 'write', 'notification', 'storage', 'network', 'user_data', 'theme', 'custom_page'];

/**
 * GET /api/plugins/create - 获取插件创建表单所需数据
 */
export async function GET(request: NextRequest) {
  try {
    await ensureAllTables();
    
    return NextResponse.json({
      success: true,
      data: {
        categories: [
          { id: 'ui', name: '界面增强' },
          { id: 'feature', name: '功能扩展' },
          { id: 'integration', name: '第三方集成' },
          { id: 'theme', name: '主题皮肤' },
          { id: 'security', name: '安全增强' },
          { id: 'social', name: '社交互动' },
          { id: 'media', name: '多媒体' },
          { id: 'analytics', name: '数据分析' },
          { id: 'other', name: '其他' },
        ],
        types: [
          { id: 'free', name: '免费' },
          { id: 'paid', name: '付费' },
        ],
        permissions: SAFE_PERMISSIONS.map(p => ({
          id: p,
          name: getPermissionLabel(p),
          level: getPermissionLevel(p),
        })),
      },
    });
  } catch (error) {
    console.error('获取插件创建数据失败:', error);
    return NextResponse.json(
      { success: false, error: '获取数据失败' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/plugins/create - 创建新插件
 */
export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();
    const db = await getDb();
    
    const body = await request.json();
    const {
      name,
      slug,
      description,
      longDescription,
      category,
      type,
      price,
      iconUrl,
      coverUrl,
      permissions,
      tags,
      homepageUrl,
      repositoryUrl,
      supportUrl,
      // 代码相关
      codeMain,
      codeHtml,
      codeCss,
    } = body;

    // 验证必填字段
    if (!name || !slug || !description || !category) {
      return NextResponse.json(
        { success: false, error: '请填写所有必填字段' },
        { status: 400 }
      );
    }

    // 验证代码
    if (!codeMain || codeMain.trim().length === 0) {
      return NextResponse.json(
        { success: false, error: '请编写插件主代码' },
        { status: 400 }
      );
    }

    // 验证slug格式
    if (!/^[a-z0-9-]+$/.test(slug)) {
      return NextResponse.json(
        { success: false, error: '插件标识只能包含小写字母、数字和连字符' },
        { status: 400 }
      );
    }

    // 检查slug是否已存在
    const existingPlugin = await db.execute(`
      SELECT id FROM plugins WHERE slug = '${slug}'
    `);

    if (existingPlugin.rows.length > 0) {
      return NextResponse.json(
        { success: false, error: '插件标识已被使用' },
        { status: 400 }
      );
    }

    // 获取用户ID（临时使用第一个用户）
    const userResult = await db.execute(`SELECT id FROM users ORDER BY id LIMIT 1`);
    if (userResult.rows.length === 0) {
      return NextResponse.json(
        { success: false, error: '请先登录' },
        { status: 401 }
      );
    }
    const authorId = (userResult.rows[0] as any).id;

    // AEGIS 处罚检查（插件上架限制）
    const aegisDenied = await guardFeature(authorId, 'plugin_publish');
    if (aegisDenied) return aegisDenied;

    // 验证权限是否都在安全列表中
    const safePerms = (permissions || []).filter((p: string) => SAFE_PERMISSIONS.includes(p));

    // 创建插件
    const result = await db.execute(`
      INSERT INTO plugins (
        slug, name, description, long_description,
        author_id, category, type, price,
        icon_url, cover_url, status, tags,
        homepage_url, repository_url, support_url,
        created_at, updated_at
      ) VALUES (
        '${slug}',
        '${name.replace(/'/g, "''")}',
        '${description.replace(/'/g, "''")}',
        '${(longDescription || '').replace(/'/g, "''")}',
        ${authorId},
        '${category}',
        '${type || 'free'}',
        ${type === 'paid' ? price || 0 : 0},
        ${iconUrl ? `'${iconUrl}'` : 'NULL'},
        ${coverUrl ? `'${coverUrl}'` : 'NULL'},
        'pending',
        '${JSON.stringify(tags || [])}',
        ${homepageUrl ? `'${homepageUrl}'` : 'NULL'},
        ${repositoryUrl ? `'${repositoryUrl}'` : 'NULL'},
        ${supportUrl ? `'${supportUrl}'` : 'NULL'},
        NOW(),
        NOW()
      )
      RETURNING id
    `);

    const pluginId = (result.rows[0] as any).id;

    // 添加权限申请
    for (const perm of safePerms) {
      await db.execute(`
        INSERT INTO plugin_permissions (plugin_id, permission, status, reason)
        VALUES (${pluginId}, '${perm}', 'pending', '开发者申请')
      `);
    }

    // 创建初始版本（包含代码）
    const escapedCodeMain = (codeMain || '').replace(/'/g, "''");
    const escapedCodeHtml = (codeHtml || '').replace(/'/g, "''");
    const escapedCodeCss = (codeCss || '').replace(/'/g, "''");
    
    await db.execute(`
      INSERT INTO plugin_versions (plugin_id, version, status, code_main, code_html, code_css, created_at)
      VALUES (${pluginId}, '1.0.0', 'pending', '${escapedCodeMain}', '${escapedCodeHtml}', '${escapedCodeCss}', NOW())
    `);

    return NextResponse.json({
      success: true,
      message: '插件已提交审核',
      data: { pluginId, slug },
    });
  } catch (error) {
    console.error('创建插件失败:', error);
    return NextResponse.json(
      { success: false, error: '创建插件失败' },
      { status: 500 }
    );
  }
}

function getPermissionLabel(perm: string): string {
  const labels: Record<string, string> = {
    read: '读取公开数据',
    write: '创建/修改内容',
    notification: '发送通知',
    storage: '本地存储',
    network: '网络请求',
    user_data: '访问用户数据',
    theme: '修改界面主题',
    custom_page: '自定义页面',
  };
  return labels[perm] || perm;
}

function getPermissionLevel(perm: string): string {
  const levels: Record<string, string> = {
    read: 'basic',
    write: 'standard',
    notification: 'standard',
    storage: 'standard',
    network: 'standard',
    user_data: 'advanced',
    theme: 'advanced',
    custom_page: 'advanced',
  };
  return levels[perm] || 'standard';
}
