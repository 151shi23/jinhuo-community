export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { S3Storage } from 'coze-coding-dev-sdk';
import { requireAdmin } from '@/lib/security';
import { ensureAllTables } from '../../lib/ensure-tables';

// GET /api/admin/resources - 管理员获取所有资源列表
export async function GET(request: NextRequest) {
  try {
    const db = await getDb();
    const authResult = await requireAdmin(db, request.headers.get('authorization'));
    if (authResult.error || !authResult.user) {
      return NextResponse.json({ error: authResult.error || '未授权' }, { status: 401 });
    }

    await ensureAllTables();
    const { searchParams } = new URL(request.url);
    const folderId = searchParams.get('folder_id');
    const page = Math.max(1, parseInt(searchParams.get('page') || '1'));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '20')));
    const offset = (page - 1) * limit;

    let whereClause = 'WHERE 1=1';
    if (folderId) {
      const fid = parseInt(folderId);
      if (!isNaN(fid)) {
        whereClause += ` AND r.folder_id = ${fid}`;
      }
    } else {
      whereClause += ' AND r.folder_id IS NULL';
    }

    const resources = await db.execute(`
      SELECT r.*, u.username as author_name,
             rf.name as folder_name
      FROM resources r
      LEFT JOIN users u ON r.created_by = u.id
      LEFT JOIN resource_folders rf ON r.folder_id = rf.id
      ${whereClause}
      ORDER BY r.created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `);

    const countResult = await db.execute(`SELECT COUNT(*) as total FROM resources r ${whereClause}`);
    const total = parseInt(String(countResult.rows[0]?.total || '0'));

    return NextResponse.json({ resources: resources.rows, total, page, limit });
  } catch (error) {
    console.error('管理员获取资源列表失败:', error);
    return NextResponse.json({ error: '获取资源列表失败' }, { status: 500 });
  }
}

// DELETE /api/admin/resources - 管理员删除资源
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
      return NextResponse.json({ error: '无效的资源ID' }, { status: 400 });
    }

    // 获取资源信息以删除文件
    const result = await db.execute(`SELECT file_key FROM resources WHERE id = ${id}`);
    if (result.rows.length > 0) {
      const storage = new S3Storage({
        endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
        accessKey: '',
        secretKey: '',
        bucketName: process.env.COZE_BUCKET_NAME,
        region: 'cn-beijing',
      });
      await storage.deleteFile({ fileKey: String(result.rows[0].file_key) });
    }

    await db.execute(`DELETE FROM resources WHERE id = ${id}`);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('管理员删除资源失败:', error);
    return NextResponse.json({ error: '删除资源失败' }, { status: 500 });
  }
}
