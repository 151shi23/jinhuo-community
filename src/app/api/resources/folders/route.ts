export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../lib/ensure-tables';

// GET /api/resources/folders - 获取公开文件夹列表（无需登录）
export async function GET(request: NextRequest) {
  try {
    await ensureAllTables();
    const db = await getDb();
    const { searchParams } = new URL(request.url);
    const parentId = searchParams.get('parent_id');

    let whereClause = 'WHERE f.is_public = true';
    if (parentId) {
      const pid = parseInt(parentId);
      if (!isNaN(pid)) {
        whereClause += ` AND f.parent_id = ${pid}`;
      }
    } else {
      whereClause += ' AND f.parent_id IS NULL';
    }

    const folders = await db.execute(`
      SELECT f.id, f.name, f.description, f.icon, f.parent_id, f.sort_order, f.created_at,
             (SELECT COUNT(*) FROM resources r WHERE r.folder_id = f.id AND r.is_public = true) as resource_count,
             (SELECT COUNT(*) FROM resource_folders sf WHERE sf.parent_id = f.id AND sf.is_public = true) as subfolder_count
      FROM resource_folders f
      ${whereClause}
      ORDER BY f.sort_order ASC, f.created_at ASC
    `);

    return NextResponse.json({ folders: folders.rows });
  } catch (error) {
    console.error('获取文件夹列表失败:', error);
    return NextResponse.json({ error: '获取文件夹列表失败' }, { status: 500 });
  }
}
