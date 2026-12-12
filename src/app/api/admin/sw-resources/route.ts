export const dynamic = 'force-dynamic';

/**
 * 管理端 - 软件资源管理（资源 CRUD）
 *
 * GET   /api/admin/sw-resources?page=1&pageSize=20&q=xx&category=font&status=active
 * POST  /api/admin/sw-resources            { slug, name, category, description?, require_feature?, sort_order? }
 * PATCH /api/admin/sw-resources            { id, action: 'enable'|'disable' } 或字段更新 { id, name?, ... }
 *
 * 鉴权：requireAdmin（ADMIN_EMAILS 白名单）
 */

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { toRows } from '@/lib/db/rows';
import { requireAdmin, Validator } from '@/lib/security';
import { ensureSwResourceTables } from '@/app/api/lib/ensure-sw-resource-tables';
import { isValidSwCategory, normalizeSlug } from '@/lib/sw-resources';

export async function GET(request: NextRequest) {
  const auth = await requireAdmin(await getDb(), request.headers.get('authorization'));
  if (auth.error || !auth.user) {
    return NextResponse.json({ error: auth.error || '需要管理员权限' }, { status: 403 });
  }

  try {
    await ensureSwResourceTables();
    const db = await getDb();

    const sp = request.nextUrl.searchParams;
    const page = Math.max(1, Validator.parsePositiveInt(sp.get('page'), 1));
    const pageSize = Math.min(100, Math.max(1, Validator.parsePositiveInt(sp.get('pageSize'), 20)));
    const q = typeof sp.get('q') === 'string' ? sp.get('q')!.trim().slice(0, 64) : '';
    const category = sp.get('category');
    const status = sp.get('status');

    const conditions: string[] = [];
    if (q) {
      const kw = q.replace(/'/g, "''");
      conditions.push(`(r.name LIKE '%${kw}%' OR r.slug LIKE '%${kw}%')`);
    }
    if (category && isValidSwCategory(category)) {
      conditions.push(`r.category = '${category}'`);
    }
    if (status === 'active' || status === 'disabled') {
      conditions.push(`r.status = '${status}'`);
    }
    const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countRows = toRows<{ n: string }>(
      await db.execute(`SELECT COUNT(*)::text AS n FROM sw_resources r ${whereSql}`)
    );
    const total = parseInt(countRows[0]?.n || '0', 10);

    // 全局统计（总数 / 启用 / 停用 / 总下载量 / 分类分布）
    const statRow = toRows<{ total: string; active: string; disabled: string; downloads: string }>(
      await db.execute(`
        SELECT COUNT(*)::text AS total,
               COUNT(*) FILTER (WHERE status = 'active')::text AS active,
               COUNT(*) FILTER (WHERE status = 'disabled')::text AS disabled,
               COALESCE(SUM(dl.n), 0)::text AS downloads
        FROM sw_resources r
        LEFT JOIN (
          SELECT resource_id, SUM(download_count) AS n
          FROM sw_resource_versions GROUP BY resource_id
        ) dl ON dl.resource_id = r.id
      `)
    );
    const catRows = toRows<{ category: string; n: string }>(
      await db.execute(`SELECT category, COUNT(*)::text AS n FROM sw_resources GROUP BY category`)
    );
    const byCategory: Record<string, number> = {};
    for (const c of catRows) byCategory[c.category] = parseInt(c.n, 10);
    const stats = {
      total: parseInt(statRow[0]?.total || '0', 10),
      active: parseInt(statRow[0]?.active || '0', 10),
      disabled: parseInt(statRow[0]?.disabled || '0', 10),
      downloads: parseInt(statRow[0]?.downloads || '0', 10),
      by_category: byCategory,
    };

    const rows = toRows(await db.execute(`
      SELECT r.id, r.slug, r.name, r.category, r.description, r.icon_file_key, r.require_feature,
             r.status, r.sort_order,
             TO_CHAR(r.created_at, 'YYYY-MM-DD HH24:MI') AS created_at,
             (SELECT COUNT(*)::int FROM sw_resource_versions vv WHERE vv.resource_id = r.id AND vv.status = 'published') AS file_count,
             (SELECT COALESCE(SUM(vv.file_size_bytes), 0)::bigint FROM sw_resource_versions vv WHERE vv.resource_id = r.id AND vv.status = 'published') AS files_total_size,
             (SELECT COUNT(*)::int FROM sw_resource_versions vv WHERE vv.resource_id = r.id) AS version_count,
             (SELECT COALESCE(SUM(vv.download_count), 0)::int FROM sw_resource_versions vv WHERE vv.resource_id = r.id) AS total_downloads
      FROM sw_resources r
      ${whereSql}
      ORDER BY r.sort_order ASC, r.id ASC
      LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}
    `));

    return NextResponse.json({ success: true, data: { total, page, pageSize, stats, resources: rows } });
  } catch (error) {
    console.error('获取资源列表失败:', error);
    return NextResponse.json({ error: '获取资源列表失败' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAdmin(await getDb(), request.headers.get('authorization'));
  if (auth.error || !auth.user) {
    return NextResponse.json({ error: auth.error || '需要管理员权限' }, { status: 403 });
  }

  try {
    await ensureSwResourceTables();
    const db = await getDb();
    const body = await request.json().catch(() => ({}));

    const slug = normalizeSlug(body.slug);
    if (!slug) {
      return NextResponse.json({ error: '资源标识 slug 无效（小写字母/数字/_/-，2-64 位）' }, { status: 400 });
    }
    const name = Validator.sanitizeString(String(body.name || '')).trim();
    if (!name || name.length > 128) {
      return NextResponse.json({ error: '资源名称不能为空且不超过 128 字符' }, { status: 400 });
    }
    const category = isValidSwCategory(body.category) ? body.category : 'other';
    const description = Validator.sanitizeString(String(body.description || '')).slice(0, 2000);
    const requireFeature = body.require_feature
      ? Validator.sanitizeString(String(body.require_feature)).slice(0, 64)
      : null;
    const sortOrder = Validator.parsePositiveInt(body.sort_order, 0);

    const dup = toRows(await db.execute(`SELECT id FROM sw_resources WHERE slug = '${slug}'`));
    if (dup.length > 0) {
      return NextResponse.json({ error: `资源标识 ${slug} 已存在` }, { status: 400 });
    }

    const nameSafe = name.replace(/'/g, "''");
    const descSafe = description.replace(/'/g, "''");
    const rfSafe = requireFeature ? requireFeature.replace(/'/g, "''") : '';

    const inserted = toRows<{ id: number }>(await db.execute(`
      INSERT INTO sw_resources (slug, name, category, description, require_feature, sort_order)
      VALUES ('${slug}', '${nameSafe}', '${category}', '${descSafe}',
              ${requireFeature ? `'${rfSafe}'` : 'NULL'}, ${sortOrder})
      RETURNING id
    `));

    return NextResponse.json({ success: true, data: { id: inserted[0]?.id, slug } });
  } catch (error) {
    console.error('创建资源失败:', error);
    return NextResponse.json({ error: '创建资源失败' }, { status: 500 });
  }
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
    if (!id) return NextResponse.json({ error: '无效的资源 ID' }, { status: 400 });

    const action = typeof body.action === 'string' ? body.action : '';
    if (action === 'enable' || action === 'disable') {
      const status = action === 'enable' ? 'active' : 'disabled';
      const rows = toRows(await db.execute(
        `UPDATE sw_resources SET status = '${status}', updated_at = NOW() WHERE id = ${id} RETURNING id`
      ));
      if (rows.length === 0) return NextResponse.json({ error: '资源不存在' }, { status: 404 });
      return NextResponse.json({ success: true, message: action === 'enable' ? '已启用' : '已停用' });
    }

    // 字段更新
    const sets: string[] = [];
    if (typeof body.name === 'string' && body.name.trim()) {
      sets.push(`name = '${Validator.sanitizeString(body.name.trim()).slice(0, 128).replace(/'/g, "''")}'`);
    }
    if (typeof body.description === 'string') {
      sets.push(`description = '${Validator.sanitizeString(body.description).slice(0, 2000).replace(/'/g, "''")}'`);
    }
    if (isValidSwCategory(body.category)) {
      sets.push(`category = '${body.category}'`);
    }
    if (typeof body.require_feature === 'string' || body.require_feature === null) {
      const rf = body.require_feature
        ? `'${Validator.sanitizeString(String(body.require_feature)).slice(0, 64).replace(/'/g, "''")}'`
        : 'NULL';
      sets.push(`require_feature = ${rf}`);
    }
    if (body.sort_order !== undefined) {
      sets.push(`sort_order = ${Validator.parsePositiveInt(body.sort_order, 0)}`);
    }
    if (sets.length === 0) return NextResponse.json({ error: '没有可更新的字段' }, { status: 400 });
    sets.push('updated_at = NOW()');

    const rows = toRows(await db.execute(
      `UPDATE sw_resources SET ${sets.join(', ')} WHERE id = ${id} RETURNING id`
    ));
    if (rows.length === 0) return NextResponse.json({ error: '资源不存在' }, { status: 404 });
    return NextResponse.json({ success: true, message: '已更新' });
  } catch (error) {
    console.error('更新资源失败:', error);
    return NextResponse.json({ error: '更新资源失败' }, { status: 500 });
  }
}
