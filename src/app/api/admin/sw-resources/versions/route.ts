export const dynamic = 'force-dynamic';

/**
 * 管理端 - 资源文件管理（文件包模型）
 *
 * 一个资源标识（slug）下可挂多个文件，每个文件独立下载计数、独立直链：
 *   - 上传同名文件 = 替换包内同名文件（保留序号与下载量）
 *   - 上传新文件名 = 追加为包内新文件（序号自动 max+1）
 *
 * GET   /api/admin/sw-resources/versions?resource_id=1
 *       返回包内全部文件，每行附 preview_url（10 分钟有效，管理端复制/测试直链）
 * POST  /api/admin/sw-resources/versions
 *        方式一 multipart/form-data: files[]（或兼容单数 file）+ resource_id + changelog（单文件 ≤100MB）
 *        方式二 application/json:    { resource_id, source_url, changelog }（≤500MB，URL 转存）
 * PATCH /api/admin/sw-resources/versions   { id, action: 'archive'|'publish' }（单文件下架/恢复）
 *
 * 鉴权：requireAdmin（ADMIN_EMAILS 白名单）
 */

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { toRows } from '@/lib/db/rows';
import { requireAdmin, Validator } from '@/lib/security';
import { ensureSwResourceTables } from '@/app/api/lib/ensure-sw-resource-tables';
import {
  asciiSafeName,
  fetchRemoteToBuffer,
  getSwStorage,
  isAllowedFileExt,
  presignDownloadUrl,
  sanitizeFileName,
  sha256OfBuffer,
} from '@/lib/sw-resources';

const FORM_MAX_BYTES = 100 * 1024 * 1024; // multipart 单文件上限 100MB
const PREVIEW_URL_TTL_SECONDS = 600; // 管理端预览直链 10 分钟

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(await getDb(), request.headers.get('authorization'));
  if (auth.error || !auth.user) {
    return NextResponse.json({ error: auth.error || '需要管理员权限' }, { status: 403 });
  }

  try {
    await ensureSwResourceTables();
    const db = await getDb();
    const resourceId = Validator.parsePositiveInt(request.nextUrl.searchParams.get('resource_id'), 0);
    if (!resourceId) return NextResponse.json({ error: '无效的资源 ID' }, { status: 400 });

    const rows = toRows<Record<string, unknown> & { file_key: string }>(await db.execute(`
      SELECT id, version_name, version_code, file_name, file_size_bytes, file_sha256,
             content_type, changelog, force_update, download_count, status, file_key,
             TO_CHAR(created_at, 'YYYY-MM-DD HH24:MI') AS created_at
      FROM sw_resource_versions WHERE resource_id = ${resourceId}
      ORDER BY version_code DESC
    `));
    // 每个文件附短时效预览直链（正式发放走 App download 接口）
    const files = [];
    for (const row of rows) {
      let previewUrl = '';
      try {
        previewUrl = await presignDownloadUrl(row.file_key, PREVIEW_URL_TTL_SECONDS);
      } catch {
        previewUrl = '';
      }
      files.push({ ...row, file_key: undefined, preview_url: previewUrl });
    }
    return NextResponse.json({ success: true, data: { versions: files } });
  } catch (error) {
    console.error('获取文件列表失败:', error);
    return NextResponse.json({ error: '获取文件列表失败' }, { status: 500 });
  }
}

interface FileJob {
  fileName: string;
  contentType: string;
  buffer: Buffer;
}

interface FileResult {
  file: string;
  action: 'added' | 'replaced' | 'failed';
  version_code: number;
  version_id: number;
  size_bytes: number;
  error: string | null;
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin(await getDb(), request.headers.get('authorization'));
  if (auth.error || !auth.user) {
    return NextResponse.json({ error: auth.error || '需要管理员权限' }, { status: 403 });
  }

  let jobs: FileJob[] = [];
  let resourceId = 0;
  let changelog = '';

  try {
    await ensureSwResourceTables();
    const db = await getDb();
    const storage = getSwStorage();

    const ct = request.headers.get('content-type') || '';
    if (ct.includes('multipart/form-data')) {
      const form = await request.formData();
      resourceId = Validator.parsePositiveInt(form.get('resource_id'), 0);
      changelog = Validator.sanitizeString(String(form.get('changelog') || '')).slice(0, 4000);
      const picked = form.getAll('files').filter((f): f is File => f instanceof File);
      if (picked.length === 0) {
        const single = form.get('file');
        if (single instanceof File) picked.push(single);
      }
      if (picked.length === 0) {
        return NextResponse.json({ error: '请选择要上传的文件' }, { status: 400 });
      }
      if (picked.length > 50) {
        return NextResponse.json({ error: '单次最多上传 50 个文件（批量导入请用批量接口）' }, { status: 400 });
      }
      for (const file of picked) {
        if (file.size > FORM_MAX_BYTES) {
          return NextResponse.json({ error: `「${file.name}」超过 100MB，更大文件请使用 URL 转存` }, { status: 400 });
        }
        jobs.push({
          fileName: sanitizeFileName(file.name),
          contentType: file.type || 'application/octet-stream',
          buffer: Buffer.from(await file.arrayBuffer()),
        });
      }
    } else {
      const body = await request.json().catch(() => ({}));
      resourceId = Validator.parsePositiveInt(body.resource_id, 0);
      changelog = Validator.sanitizeString(String(body.changelog || '')).slice(0, 4000);
      const sourceUrl = typeof body.source_url === 'string' ? body.source_url.trim() : '';
      if (!sourceUrl || !/^https?:\/\//i.test(sourceUrl)) {
        return NextResponse.json({ error: '无效的 source_url（需 http/https）' }, { status: 400 });
      }
      try {
        const remote = await fetchRemoteToBuffer(sourceUrl);
        jobs = [{ fileName: sanitizeFileName(remote.fileName), contentType: remote.contentType, buffer: remote.buffer }];
      } catch (e) {
        const msg = e instanceof Error ? e.message : '未知错误';
        return NextResponse.json({ error: `远端文件拉取失败: ${msg}` }, { status: 400 });
      }
    }

    if (!resourceId) return NextResponse.json({ error: '无效的资源 ID' }, { status: 400 });

    const resRows = toRows<{ slug: string }>(
      await db.execute(`SELECT slug FROM sw_resources WHERE id = ${resourceId}`)
    );
    if (resRows.length === 0) return NextResponse.json({ error: '资源不存在' }, { status: 404 });
    const slug = resRows[0].slug;

    const maxRows = toRows<{ m: string }>(
      await db.execute(
        `SELECT COALESCE(MAX(version_code), 0)::text AS m FROM sw_resource_versions WHERE resource_id = ${resourceId}`
      )
    );
    let nextCode = parseInt(maxRows[0]?.m || '0', 10) + 1; // 本地递增序号

    const results: FileResult[] = [];
    for (const job of jobs) {
      const item: FileResult = { file: job.fileName, action: 'added', version_code: 0, version_id: 0, size_bytes: 0, error: null };
      try {
        if (!job.buffer || job.buffer.length === 0) throw new Error('文件内容为空');
        if (!isAllowedFileExt(job.fileName)) {
          const dot = job.fileName.lastIndexOf('.');
          throw new Error(`不支持的文件类型: ${dot >= 0 ? job.fileName.slice(dot) : '(无扩展名)'}`);
        }

        const sha256 = sha256OfBuffer(job.buffer);
        const contentType = contentTypeFromFileNameSafe(job.fileName, job.contentType);
        const nameSafe = job.fileName.replace(/'/g, "''");
        const clSafe = changelog.replace(/'/g, "''");

        // 同名文件 → 替换（保留序号与下载量）；否则追加新文件
        const dupRows = toRows<{ id: number; version_code: number }>(
          await db.execute(
            `SELECT id, version_code FROM sw_resource_versions WHERE resource_id = ${resourceId} AND file_name = '${nameSafe}' LIMIT 1`
          )
        );

        if (dupRows.length > 0) {
          const seq = dupRows[0].version_code;
          const objectKey = `sw-resources/${slug}/f${seq}/${asciiSafeName(job.fileName)}`;
          const fileKey = await storage.uploadFile({ fileContent: job.buffer, fileName: objectKey, contentType });
          if (!fileKey) throw new Error('对象存储上传失败');
          const fkSafe = fileKey.replace(/'/g, "''");
          const ctSafe = contentType.replace(/'/g, "''").slice(0, 128);
          const updated = toRows<{ id: number }>(await db.execute(`
            UPDATE sw_resource_versions
            SET file_key = '${fkSafe}', file_size_bytes = ${job.buffer.length}, file_sha256 = '${sha256}',
                content_type = '${ctSafe}', status = 'published', changelog = '${clSafe}'
            WHERE id = ${dupRows[0].id}
            RETURNING id
          `));
          if (!updated[0]?.id) throw new Error('文件替换失败');
          item.action = 'replaced';
          item.version_code = seq;
          item.version_id = updated[0].id;
          item.size_bytes = job.buffer.length;
        } else {
          const versionCode = nextCode++;
          const objectKey = `sw-resources/${slug}/f${versionCode}/${asciiSafeName(job.fileName)}`;
          const fileKey = await storage.uploadFile({ fileContent: job.buffer, fileName: objectKey, contentType });
          if (!fileKey) throw new Error('对象存储上传失败');
          const fkSafe = fileKey.replace(/'/g, "''");
          const ctSafe = contentType.replace(/'/g, "''").slice(0, 128);
          const vnSafe = `v${versionCode}`.replace(/'/g, "''");
          const inserted = toRows<{ id: number }>(await db.execute(`
            INSERT INTO sw_resource_versions
              (resource_id, version_name, version_code, file_key, file_name, file_size_bytes, file_sha256, content_type, changelog)
            VALUES
              (${resourceId}, '${vnSafe}', ${versionCode}, '${fkSafe}', '${nameSafe}', ${job.buffer.length}, '${sha256}', '${ctSafe}', '${clSafe}')
            RETURNING id
          `));
          if (!inserted[0]?.id) throw new Error('文件记录写入失败');
          item.version_code = versionCode;
          item.version_id = inserted[0].id;
          item.size_bytes = job.buffer.length;
        }
      } catch (e) {
        item.action = 'failed';
        item.error = e instanceof Error ? e.message : '未知错误';
      }
      results.push(item);
    }

    const added = results.filter((r) => r.action === 'added').length;
    const replaced = results.filter((r) => r.action === 'replaced').length;
    const failed = results.filter((r) => r.action === 'failed').length;

    return NextResponse.json({
      success: true,
      data: { total: results.length, added, replaced, failed, results },
    });
  } catch (error) {
    console.error('上传资源文件失败:', error);
    return NextResponse.json({ error: '上传资源文件失败' }, { status: 500 });
  }
}

function contentTypeFromFileNameSafe(fileName: string, fallback: string): string {
  const dot = fileName.lastIndexOf('.');
  const ext = dot >= 0 ? fileName.slice(dot).toLowerCase() : '';
  const map: Record<string, string> = {
    '.ttf': 'font/ttf', '.otf': 'font/otf', '.woff': 'font/woff', '.woff2': 'font/woff2',
    '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif',
    '.mp4': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm', '.m4v': 'video/x-m4v',
    '.mp3': 'audio/mpeg', '.zip': 'application/zip', '.apk': 'application/vnd.android.package-archive',
  };
  return map[ext] || fallback || 'application/octet-stream';
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAdmin(await getDb(), request.headers.get('authorization'));
  if (auth.error || !auth.user) {
    return NextResponse.json({ error: auth.error || '需要管理员权限' }, { status: 403 });
  }

  try {
    await ensureSwResourceTables();
    const db = await getDb();
    const body = await request.json().catch(() => ({}));
    const id = Validator.parsePositiveInt(body.id, 0);
    const action = typeof body.action === 'string' ? body.action : '';
    if (!id) return NextResponse.json({ error: '无效的文件 ID' }, { status: 400 });

    if (action !== 'archive' && action !== 'publish') {
      return NextResponse.json({ error: '无效的操作' }, { status: 400 });
    }
    const status = action === 'publish' ? 'published' : 'archived';
    const rows = toRows(await db.execute(
      `UPDATE sw_resource_versions SET status = '${status}' WHERE id = ${id} RETURNING id`
    ));
    if (rows.length === 0) return NextResponse.json({ error: '文件不存在' }, { status: 404 });
    return NextResponse.json({ success: true, message: action === 'publish' ? '已发布' : '已下架' });
  } catch (error) {
    console.error('文件操作失败:', error);
    return NextResponse.json({ error: '文件操作失败' }, { status: 500 });
  }
}
