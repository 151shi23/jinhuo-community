export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { S3Storage } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../lib/ensure-tables';
import { guardFeature } from '@/lib/aegis/punish';

// GET /api/resources/[id] - 获取资源下载链接（无需登录，免登录下载）
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureAllTables();
    const db = await getDb();
    const { id } = await params;
    const resourceId = parseInt(id);
    if (isNaN(resourceId)) {
      return NextResponse.json({ error: '无效的资源ID' }, { status: 400 });
    }

    // AEGIS 处罚检查（带登录态时校验资源下载限制）
    try {
      const authHeader = request.headers.get('authorization');
      if (authHeader?.startsWith('Bearer ')) {
        const uid = parseInt(authHeader.slice(7).split('.')[0] || '0');
        if (uid > 0) {
          const aegisDenied = await guardFeature(uid, 'resource_download');
          if (aegisDenied) return aegisDenied;
        }
      }
    } catch { /* 下载限制校验失败不阻断 */ }

    const result = await db.execute(`
      SELECT r.id, r.name, r.description, r.file_key, r.file_size, r.file_type,
             r.content_type, r.download_count, r.is_public, r.created_at
      FROM resources r
      WHERE r.id = ${resourceId} AND r.is_public = true
    `);

    if (result.rows.length === 0) {
      return NextResponse.json({ error: '资源不存在或未公开' }, { status: 404 });
    }

    const resource = result.rows[0];

    // 生成签名下载URL（7天有效期）
    const storage = new S3Storage({
      endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
      accessKey: '',
      secretKey: '',
      bucketName: process.env.COZE_BUCKET_NAME,
      region: 'cn-beijing',
    });

    const downloadUrl = await storage.generatePresignedUrl({
      key: String(resource.file_key),
      expireTime: 604800, // 7天
    });

    // 增加下载计数
    await db.execute(`
      UPDATE resources SET download_count = download_count + 1 WHERE id = ${resourceId}
    `);

    return NextResponse.json({
      resource: {
        id: resource.id,
        name: resource.name,
        description: resource.description,
        file_size: resource.file_size,
        file_type: resource.file_type,
        content_type: resource.content_type,
        download_count: Number(resource.download_count) + 1,
        created_at: resource.created_at,
      },
      downloadUrl,
    });
  } catch (error) {
    console.error('获取资源下载链接失败:', error);
    return NextResponse.json({ error: '获取下载链接失败' }, { status: 500 });
  }
}
