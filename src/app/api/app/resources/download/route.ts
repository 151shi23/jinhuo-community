export const dynamic = 'force-dynamic';

/**
 * App 端 - 获取资源下载链接（文件包模型，HMAC 签名保护）
 *
 * POST /api/app/resources/download
 * Body: { "slug": "font-pack", "version_code": 3, "user_id": 10086, "app_version_code": 45 }
 *   - version_code 缺省 = 一次返回该标识下【全部】已发布文件（每个文件独立直链）
 *   - version_code 指定 = 只返回该序号的单个文件
 *
 * data.files 每项含独立 24h 签名直链（对象存储原生支持 Range 断点续传）
 * 每个文件的 download_count 独立累加
 */

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { toRows } from '@/lib/db/rows';
import { ensureSwResourceTables } from '@/app/api/lib/ensure-sw-resource-tables';
import {
  AppDatabase,
  checkAppRateLimit,
  getRequestIp,
  logAppAction,
  verifyAppSignature,
} from '@/lib/activation/core';
import { DOWNLOAD_URL_TTL_SECONDS, presignDownloadUrl } from '@/lib/sw-resources';

function fail(code: string, message: string, status = 200) {
  return NextResponse.json({ success: false, code, message }, { status });
}

function parsePositive(v: unknown): number {
  const n = typeof v === 'number' ? v : parseInt(String(v ?? ''), 10);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

interface SwFileRow {
  id: number;
  version_name: string;
  version_code: number;
  file_key: string;
  file_name: string;
  file_size_bytes: string | number;
  file_sha256: string;
}

interface SwFilePayload {
  file_id: number;
  seq: number;
  version_name: string;
  file_name: string;
  file_size_bytes: number;
  file_sha256: string;
  download_url: string;
}

export async function POST(request: NextRequest) {
  const ip = getRequestIp(request);
  let db: AppDatabase | null = null;
  try {
    await ensureSwResourceTables();
    db = await getDb();

    const rawBody = await request.text();
    const auth = await verifyAppSignature(db, request, rawBody);
    if (!auth.ok) {
      return NextResponse.json({ success: false, code: auth.code, message: auth.error }, { status: auth.status });
    }

    if (!checkAppRateLimit(request, auth.appId, 'res_dl', 20, 60)) {
      return fail('RATE_LIMITED', '请求过于频繁', 429);
    }

    let body: Record<string, unknown> = {};
    if (rawBody) {
      try { body = JSON.parse(rawBody); } catch { body = {}; }
    }

    const slug = typeof body.slug === 'string' ? body.slug.trim().toLowerCase() : '';
    if (!/^[a-z0-9][a-z0-9_-]{1,63}$/.test(slug)) {
      return fail('INVALID_SLUG', '无效的资源标识');
    }
    const wantCode = parsePositive(body.version_code);

    const resRows = toRows<{ id: number; name: string; status: string; require_feature: string | null }>(
      await db.execute(`SELECT id, name, status, require_feature FROM sw_resources WHERE slug = '${slug}'`)
    );
    const resource = resRows[0];
    if (!resource) return fail('NOT_FOUND', '资源不存在', 404);
    if (resource.status !== 'active') return fail('RESOURCE_DISABLED', '资源已下架');

    const codeFilter = wantCode ? ` AND version_code = ${wantCode}` : '';
    const rows = toRows<SwFileRow>(await db.execute(`
      SELECT id, version_name, version_code, file_key, file_name, file_size_bytes, file_sha256
      FROM sw_resource_versions
      WHERE resource_id = ${resource.id} AND status = 'published'${codeFilter}
      ORDER BY version_code ASC
    `));

    if (rows.length === 0) {
      return fail(
        wantCode ? 'VERSION_NOT_FOUND' : 'EMPTY_RESOURCE',
        wantCode ? '指定的文件序号不存在或已归档' : '该标识下暂无可下载文件',
        404
      );
    }

    // 逐文件生成 24h 签名直链
    const files: SwFilePayload[] = [];
    let totalSize = 0;
    for (const row of rows) {
      const url = await presignDownloadUrl(row.file_key);
      const size = Number(row.file_size_bytes || 0);
      totalSize += size;
      files.push({
        file_id: row.id,
        seq: row.version_code,
        version_name: row.version_name || '',
        file_name: row.file_name,
        file_size_bytes: size,
        file_sha256: row.file_sha256,
        download_url: url,
      });
    }

    // 统计：逐文件计数 + 一条行为日志（user_id 仅当为正整数时记录）
    const userId = parsePositive(body.user_id);
    const appVersionCode = parsePositive(body.app_version_code);
    try {
      const ids = rows.map((r) => r.id).join(', ');
      await db.execute(`UPDATE sw_resource_versions SET download_count = download_count + 1 WHERE id IN (${ids})`);
      await db.execute(`
        INSERT INTO sw_download_logs (resource_id, version_id, app_id, user_id, version_code, ip)
        VALUES (${resource.id}, ${rows[0].id}, '${auth.appId.replace(/'/g, "''")}',
                ${userId || 'NULL'}, ${appVersionCode || rows[0].version_code}, '${ip.replace(/'/g, "''")}')
      `);
    } catch (e) {
      console.error('下载统计写入失败(不影响发放):', e);
    }

    await logAppAction(db, {
      action: 'swresdl',
      success: true,
      appId: auth.appId,
      ip,
      detail: `slug=${slug} files=${rows.length}`,
    });

    return NextResponse.json({
      success: true,
      data: {
        slug,
        name: resource.name,
        require_feature: resource.require_feature,
        total_files: files.length,
        total_size_bytes: totalSize,
        expires_in: DOWNLOAD_URL_TTL_SECONDS,
        files,
      },
    });
  } catch (error) {
    console.error('App 获取下载链接失败:', error);
    return fail('SERVER_ERROR', '服务暂时不可用', 500);
  }
}
