export const dynamic = 'force-dynamic';

/**
 * App 端 - 拉取资源清单（文件包模型，HMAC 签名保护）
 *
 * POST /api/app/resources/list
 * Body: { "category": "font", "slugs": ["font-pack"] }   // 均可选
 *
 * 只返回 active 且包含已发布文件的资源，附文件数/总大小聚合（不含下载链接）
 * 下载链接需再调 /api/app/resources/download（一次拿全部文件直链）
 */

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { toRows } from '@/lib/db/rows';
import { ensureSwResourceTables } from '@/app/api/lib/ensure-sw-resource-tables';
import { AppDatabase, checkAppRateLimit, getRequestIp, verifyAppSignature } from '@/lib/activation/core';
import { isValidSwCategory } from '@/lib/sw-resources';

function fail(code: string, message: string, status = 200) {
  return NextResponse.json({ success: false, code, message }, { status });
}

export async function POST(request: NextRequest) {
  let db: AppDatabase | null = null;
  try {
    await ensureSwResourceTables();
    db = await getDb();

    const rawBody = await request.text();
    const auth = await verifyAppSignature(db, request, rawBody);
    if (!auth.ok) {
      return NextResponse.json({ success: false, code: auth.code, message: auth.error }, { status: auth.status });
    }

    if (!checkAppRateLimit(request, auth.appId, 'res_list', 30, 60)) {
      return fail('RATE_LIMITED', '请求过于频繁', 429);
    }

    let body: Record<string, unknown> = {};
    if (rawBody) {
      try { body = JSON.parse(rawBody); } catch { body = {}; }
    }

    const conditions: string[] = ["r.status = 'active'"];
    if (typeof body.category === 'string' && isValidSwCategory(body.category)) {
      conditions.push(`r.category = '${body.category}'`);
    }
    if (Array.isArray(body.slugs)) {
      const validSlugs = (body.slugs as unknown[])
        .filter((s): s is string => typeof s === 'string' && /^[a-z0-9][a-z0-9_-]{1,63}$/.test(s))
        .slice(0, 50);
      if (validSlugs.length > 0) {
        const inList = validSlugs.map((s) => `'${s}'`).join(', ');
        conditions.push(`r.slug IN (${inList})`);
      }
    }
    const whereSql = `WHERE ${conditions.join(' AND ')}`;

    const rows = toRows(await db.execute(`
      SELECT r.slug, r.name, r.category, r.description, r.require_feature,
             COALESCE(f.file_count, 0)::int AS file_count,
             COALESCE(f.total_size, 0)::bigint AS total_size_bytes,
             TO_CHAR(f.last_published, 'YYYY-MM-DD HH24:MI') AS files_updated_at
      FROM sw_resources r
      LEFT JOIN LATERAL (
        SELECT COUNT(*)::int AS file_count,
               SUM(vv.file_size_bytes) AS total_size,
               MAX(vv.created_at) AS last_published
        FROM sw_resource_versions vv
        WHERE vv.resource_id = r.id AND vv.status = 'published'
      ) f ON TRUE
      ${whereSql}
      ORDER BY r.sort_order ASC, r.id ASC
      LIMIT 200
    `));

    const resources = rows
      .filter((row) => Number(row.file_count || 0) > 0)
      .map((row) => ({
        slug: row.slug,
        name: row.name,
        category: row.category,
        description: row.description || '',
        require_feature: row.require_feature || null,
        file_count: Number(row.file_count || 0),
        total_size_bytes: Number(row.total_size_bytes || 0),
        files_updated_at: row.files_updated_at,
      }));

    return NextResponse.json({ success: true, data: { resources } });
  } catch (error) {
    console.error('App 获取资源清单失败:', error);
    return fail('SERVER_ERROR', '服务暂时不可用', 500);
  }
}
