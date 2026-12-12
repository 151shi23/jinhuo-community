export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { requireAdmin } from '@/lib/security';
import { ensureAllTables } from '../../../lib/ensure-tables';

// GET /api/admin/resources/folders - 管理员获取所有文件夹列表
export async function GET(request: NextRequest) {
  try {
    const db = await getDb();
    const authResult = await requireAdmin(db, request.headers.get('authorization'));
    if (authResult.error || !authResult.user) {
      return NextResponse.json({ error: authResult.error || '未授权' }, { status: 401 });
    }

    await ensureAllTables();
    const { searchParams } = new URL(request.url);
    const parentId = searchParams.get('parent_id');

    let whereClause = 'WHERE 1=1';
    if (parentId) {
      const pid = parseInt(parentId);
      if (!isNaN(pid)) {
        whereClause += ` AND f.parent_id = ${pid}`;
      }
    } else {
      whereClause += ' AND f.parent_id IS NULL';
    }

    const folders = await db.execute(`
      SELECT f.*,
             (SELECT COUNT(*) FROM resources r WHERE r.folder_id = f.id) as resource_count,
             (SELECT COUNT(*) FROM resource_folders sf WHERE sf.parent_id = f.id) as subfolder_count,
             u.username as created_by_name
      FROM resource_folders f
      LEFT JOIN users u ON f.created_by = u.id
      ${whereClause}
      ORDER BY f.sort_order ASC, f.created_at ASC
    `);

    return NextResponse.json({ folders: folders.rows });
  } catch (error) {
    console.error('管理员获取文件夹列表失败:', error);
    return NextResponse.json({ error: '获取文件夹列表失败' }, { status: 500 });
  }
}

// POST /api/admin/resources/folders - 管理员创建文件夹
export async function POST(request: NextRequest) {
  try {
    const db = await getDb();
    const authResult = await requireAdmin(db, request.headers.get('authorization'));
    if (authResult.error || !authResult.user) {
      return NextResponse.json({ error: authResult.error || '未授权' }, { status: 401 });
    }

    await ensureAllTables();
    const body = await request.json();
    const { name, description, icon, parent_id, sort_order, is_public } = body;

    if (!name || typeof name !== 'string' || name.trim().length === 0) {
      return NextResponse.json({ error: '文件夹名称不能为空' }, { status: 400 });
    }

    const safeName = name.trim().replace(/'/g, "''");
    const safeDesc = (description || '').replace(/'/g, "''");
    const safeIcon = (icon || 'folder').replace(/'/g, "''");
    const parentId = parent_id ? parseInt(parent_id) : null;
    const sortOrder = parseInt(sort_order) || 0;
    const isPublic = is_public !== false;

    const result = await db.execute(`
      INSERT INTO resource_folders (name, description, icon, parent_id, sort_order, is_public, created_by)
      VALUES ('${safeName}', '${safeDesc}', '${safeIcon}', ${parentId || 'NULL'}, ${sortOrder}, ${isPublic}, ${authResult.user.id})
      RETURNING id
    `);

    return NextResponse.json({ success: true, id: result.rows[0]?.id });
  } catch (error) {
    console.error('管理员创建文件夹失败:', error);
    return NextResponse.json({ error: '创建文件夹失败' }, { status: 500 });
  }
}

// DELETE /api/admin/resources/folders - 管理员删除文件夹
export async function DELETE(request: NextRequest) {
  try {
    const db = await getDb();
    const authResult = await requireAdmin(db, request.headers.get('authorization'));
    if (authResult.error || !authResult.user) {
      return NextResponse.json({ error: authResult.error || '未授权' }, { status: 401 });
    }

    await ensureAllTables();
    const { searchParams } = new URL(request.url);
    const id = parseInt(searchParams.get('id') || '0');
    if (isNaN(id) || id <= 0) {
      return NextResponse.json({ error: '无效的文件夹ID' }, { status: 400 });
    }

    // 检查文件夹是否为空
    const resourceCount = await db.execute(`SELECT COUNT(*) as cnt FROM resources WHERE folder_id = ${id}`);
    const subfolderCount = await db.execute(`SELECT COUNT(*) as cnt FROM resource_folders WHERE parent_id = ${id}`);

    if (parseInt(String(resourceCount.rows[0]?.cnt || '0')) > 0 || parseInt(String(subfolderCount.rows[0]?.cnt || '0')) > 0) {
      return NextResponse.json({ error: '文件夹不为空，请先删除其中的资源和子文件夹' }, { status: 400 });
    }

    await db.execute(`DELETE FROM resource_folders WHERE id = ${id}`);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('管理员删除文件夹失败:', error);
    return NextResponse.json({ error: '删除文件夹失败' }, { status: 500 });
  }
}
