export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../lib/ensure-tables';

// GET /api/resources - 获取公开资源列表（无需登录）
export async function GET(request: NextRequest) {
  try {
    await ensureAllTables();
    const db = await getDb();
    const { searchParams } = new URL(request.url);
    const folderId = searchParams.get('folder_id');
    const page = Math.max(1, parseInt(searchParams.get('page') || '1'));
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get('limit') || '20')));
    const offset = (page - 1) * limit;

    let whereClause = 'WHERE r.is_public = true';
    if (folderId) {
      const fid = parseInt(folderId);
      if (!isNaN(fid)) {
        whereClause += ` AND r.folder_id = ${fid}`;
      }
    } else {
      whereClause += ' AND r.folder_id IS NULL';
    }

    const resources = await db.execute(`
      SELECT r.id, r.name, r.description, r.file_size, r.file_type, r.content_type,
             r.download_count, r.created_at, r.folder_id,
             u.username as author_name
      FROM resources r
      LEFT JOIN users u ON r.created_by = u.id
      ${whereClause}
      ORDER BY r.created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `);

    const countResult = await db.execute(`
      SELECT COUNT(*) as total FROM resources r ${whereClause}
    `);
    const total = parseInt(String(countResult.rows[0]?.total ?? '0'));

    return NextResponse.json({
      resources: resources.rows,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error('获取资源列表失败:', error);
    return NextResponse.json({ error: '获取资源列表失败' }, { status: 500 });
  }
}
