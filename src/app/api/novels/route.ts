export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { guardFeature } from '@/lib/aegis/punish';
import { ensureNovelTables } from '@/lib/db-novel';

/**
 * GET /api/novels
 * 获取小说列表（仅显示审核通过的小说）
 */
export async function GET(request: NextRequest) {
  try {
    await ensureNovelTables();
    const db = await getDb();

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const category = searchParams.get('category');
    const status = searchParams.get('status');
    const sort = searchParams.get('sort') || 'latest';
    const keyword = searchParams.get('keyword');

    const offset = (page - 1) * limit;

    // 构建查询条件
    const conditions: string[] = ["n.status = 'published'"]; // 只显示审核通过的
    if (category) {
      conditions.push(`n.category_id = ${parseInt(category)}`);
    }
    if (status) {
      conditions.push(`n.novel_status = '${status}'`); // novel_status 是小说状态（连载中/已完结/暂停）
    }
    if (keyword) {
      conditions.push(`(n.title ILIKE '%${keyword}%' OR n.description ILIKE '%${keyword}%')`);
    }

    const whereClause = conditions.join(' AND ');

    // 排序
    let orderBy = 'n.created_at DESC';
    if (sort === 'popular') {
      orderBy = 'n.view_count DESC';
    } else if (sort === 'rating') {
      orderBy = 'n.like_count DESC';
    } else if (sort === 'collection') {
      orderBy = 'n.collection_count DESC';
    }

    // 获取小说列表
    const result = await db.execute(`
      SELECT
        n.id, n.title, n.cover, n.description, n.author_id, n.category_id,
        n.tags, n.status, n.novel_status, n.is_paid, n.word_count, n.view_count,
        n.like_count, n.collection_count, n.created_at,
        c.name as category_name, c.icon as category_icon,
        u.username as author_name
      FROM novels n
      LEFT JOIN novel_categories c ON n.category_id = c.id
      LEFT JOIN users u ON n.author_id = u.id
      WHERE ${whereClause}
      ORDER BY ${orderBy}
      LIMIT ${limit} OFFSET ${offset}
    `);

    // 转换字段名，统一使用 total_words 和 novel_status
    const novels = result.rows.map((row: any) => ({
      ...row,
      total_words: row.word_count,
      word_count: row.word_count,  // 保留 word_count 用于兼容
      novel_status: row.novel_status
    }));

    // 获取总数
    const countResult = await db.execute(`
      SELECT COUNT(*) as count FROM novels n
      WHERE ${whereClause}
    `);
    const total = (countResult.rows[0] as any)?.count || 0;

    return NextResponse.json({
      success: true,
      novels,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('获取小说列表失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}

/**
 * POST /api/novels
 * 创建小说
 */
export async function POST(request: NextRequest) {
  try {
    await ensureNovelTables();
    const db = await getDb();

    const body = await request.json();
    const { userId, title, cover, description, categoryId, tags, novelStatus, isPaid } = body;

    if (!userId || !title || !description) {
      return NextResponse.json({ success: false, error: '缺少必填字段' }, { status: 400 });
    }

    const userIdInt = parseInt(userId);

    // AEGIS 处罚检查
    const aegisDenied = await guardFeature(userIdInt, 'novel_publish');
    if (aegisDenied) return aegisDenied;

    // 插入小说
    const result = await db.execute(`
      INSERT INTO novels (
        title, cover, description, author_id, category_id, tags, novel_status, is_paid, status
      ) VALUES (
        '${title.replace(/'/g, "''")}',
        ${cover ? `'${cover}'` : 'NULL'},
        '${description.replace(/'/g, "''")}',
        ${userIdInt},
        ${categoryId || 'NULL'},
        ${tags && tags.length > 0 ? `'${JSON.stringify(tags)}'` : "'{}'"},
        '${novelStatus || 'ongoing'}',
        ${isPaid ? 'true' : 'false'},
        'pending'
      ) RETURNING id
    `);

    const novelId = (result.rows[0] as any)?.id;

    return NextResponse.json({
      success: true,
      novel: {
        id: novelId,
        title,
        status: 'pending'
      }
    });
  } catch (error) {
    console.error('创建小说失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
