import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { S3Storage } from 'coze-coding-dev-sdk';
import { requireAdmin } from '@/lib/security';
import { ensureAllTables } from '../../../lib/ensure-tables';

// POST /api/admin/resources/upload - 管理员上传资源文件
export async function POST(request: NextRequest) {
  try {
    const db = await getDb();
    const authResult = await requireAdmin(db, request.headers.get('authorization'));
    if (authResult.error || !authResult.user) {
      return NextResponse.json({ error: authResult.error || '未授权' }, { status: 401 });
    }

    await ensureAllTables();
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const name = formData.get('name') as string | null;
    const description = formData.get('description') as string | null;
    const folderId = formData.get('folder_id') as string | null;
    const isPublic = formData.get('is_public') !== 'false';

    if (!file) {
      return NextResponse.json({ error: '请选择要上传的文件' }, { status: 400 });
    }

    const fileName = (name || file.name).trim();
    if (!fileName) {
      return NextResponse.json({ error: '资源名称不能为空' }, { status: 400 });
    }

    // 上传文件到对象存储
    const storage = new S3Storage({
      endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
      accessKey: '',
      secretKey: '',
      bucketName: process.env.COZE_BUCKET_NAME,
      region: 'cn-beijing',
    });

    const buffer = Buffer.from(await file.arrayBuffer());
    const fileKey = await storage.uploadFile({
      fileContent: buffer,
      fileName: `resources/${Date.now()}_${file.name}`,
      contentType: file.type || 'application/octet-stream',
    });

    // 保存资源记录
    const safeName = fileName.replace(/'/g, "''");
    const safeDesc = (description || '').replace(/'/g, "''");
    const safeFileType = (file.name.split('.').pop() || '').replace(/'/g, "''");
    const safeContentType = (file.type || 'application/octet-stream').replace(/'/g, "''");
    const fid = folderId ? parseInt(folderId) : null;

    const result = await db.execute(`
      INSERT INTO resources (name, description, file_key, file_size, file_type, content_type, folder_id, is_public, created_by)
      VALUES ('${safeName}', '${safeDesc}', '${fileKey}', ${file.size}, '${safeFileType}', '${safeContentType}', ${fid || 'NULL'}, ${isPublic}, ${authResult.user.id})
      RETURNING id
    `);

    return NextResponse.json({
      success: true,
      id: result.rows[0]?.id,
      fileKey,
      fileName: file.name,
      fileSize: file.size,
    });
  } catch (error) {
    console.error('管理员上传资源失败:', error);
    return NextResponse.json({ error: '上传资源失败' }, { status: 500 });
  }
}
