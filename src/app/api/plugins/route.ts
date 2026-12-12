/**
 * 插件管理API - 获取插件列表
 * GET /api/plugins
 * 
 * 查询参数：
 * - status: 审核状态筛选
 * - category: 分类筛选
 * - type: 类型筛选（free/paid）
 * - author: 作者ID筛选
 * - search: 搜索关键词
 * - page: 页码
 * - limit: 每页数量
 */

export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../lib/ensure-tables';

export async function GET(request: NextRequest) {
  try {
    await ensureAllTables();
    
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const category = searchParams.get('category');
    const type = searchParams.get('type');
    const authorId = searchParams.get('author');
    const search = searchParams.get('search');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const offset = (page - 1) * limit;

    const db = await getDb();
    
    // 构建查询条件
    const conditions: string[] = [];
    
    if (status) {
      conditions.push(`status = '${status}'`);
    } else {
      // 默认只显示已批准的插件
      conditions.push(`status = 'approved'`);
    }
    
    if (category) {
      conditions.push(`category = '${category}'`);
    }
    
    if (type) {
      conditions.push(`type = '${type}'`);
    }
    
    if (authorId) {
      conditions.push(`author_id = ${authorId}`);
    }
    
    if (search) {
      conditions.push(`(name ILIKE '%${search}%' OR description ILIKE '%${search}%')`);
    }
    
    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    
    // 查询总数
    const countResult = await db.execute(`
      SELECT COUNT(*) as total FROM plugins ${whereClause}
    `);
    const total = parseInt(countResult.rows[0].total as string);
    
    // 查询插件列表
    const result = await db.execute(`
      SELECT 
        p.*,
        u.username as author_name,
        u.avatar as author_avatar
      FROM plugins p
      LEFT JOIN users u ON p.author_id = u.id
      ${whereClause}
      ORDER BY p.download_count DESC, p.created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `);
    
    return NextResponse.json({
      success: true,
      data: {
        plugins: result.rows,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
    });
  } catch (error) {
    console.error('获取插件列表失败:', error);
    return NextResponse.json(
      { error: '服务器错误' },
      { status: 500 }
    );
  }
}
