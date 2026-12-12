/**
 * AEGIS v2 黑白名单 API
 * GET    /api/admin/aegis/blacklist - 列表（list_type 筛选）
 * POST   /api/admin/aegis/blacklist - 添加条目
 * PATCH  /api/admin/aegis/blacklist - 编辑条目
 * DELETE /api/admin/aegis/blacklist?id= - 移除条目
 */
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureTables, requireAegisAdmin, writeAudit, toRows } from '../_lib';

const LIST_TYPES = ['blacklist', 'whitelist'];
const TARGET_TYPES = ['user', 'ip', 'device'];

function scopeArray(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((v) => String(v).replace(/'/g, "''").slice(0, 40)).slice(0, 20);
  const raw = String(value || '').trim();
  if (!raw || raw === '*') return ['*'];
  return raw.split(',').map((s) => s.replace(/'/g, "''").trim().slice(0, 40)).filter(Boolean).slice(0, 20);
}

export async function GET(request: NextRequest) {
  const auth = await requireAegisAdmin(request);
  if ('response' in auth) return auth.response;

  try {
    await ensureTables();
    const db = await getDb();
    const { searchParams } = new URL(request.url);
    const listType = searchParams.get('listType') || 'blacklist';
    const page = Math.max(1, parseInt(searchParams.get('page') || '1') || 1);
    const pageSize = Math.min(50, Math.max(5, parseInt(searchParams.get('pageSize') || '15') || 15));
    const offset = (page - 1) * pageSize;
    const safeType = LIST_TYPES.includes(listType) ? listType : 'blacklist';

    const list = toRows(await db.execute(`
      SELECT b.*, u.username FROM aegis_blacklist b
      LEFT JOIN users u ON u.id = b.created_by
      WHERE b.list_type = '${safeType}'
      ORDER BY b.created_at DESC
      LIMIT ${pageSize} OFFSET ${offset}
    `));
    const countRows = toRows(await db.execute(`
      SELECT COUNT(*)::int AS total FROM aegis_blacklist WHERE list_type = '${safeType}'
    `));

    return NextResponse.json({ success: true, data: { list, total: countRows[0]?.total ?? 0, page, pageSize } });
  } catch (error) {
    console.error('[AEGIS] 黑白名单查询失败:', error);
    return NextResponse.json({ error: '查询黑白名单失败' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAegisAdmin(request);
  if ('response' in auth) return auth.response;

  try {
    await ensureTables();
    const body = await request.json();
    const listType = String(body.listType || 'blacklist');
    const targetType = String(body.targetType || 'user');
    const targetValue = String(body.targetValue || '').trim().slice(0, 200);
    const reason = String(body.reason || '').slice(0, 500);
    const scope = scopeArray(body.scope);
    const isPermanent = Boolean(body.isPermanent);
    const durationHours = Number(body.durationHours) || 720;

    if (!LIST_TYPES.includes(listType) || !TARGET_TYPES.includes(targetType)) {
      return NextResponse.json({ error: '无效的名单或目标类型' }, { status: 400 });
    }
    if (!targetValue) {
      return NextResponse.json({ error: '目标值不能为空' }, { status: 400 });
    }
    const safeTargetValue = targetValue.replace(/'/g, "''");
    const safeReason = reason.replace(/'/g, "''");

    const db = await getDb();
    const dup = toRows(await db.execute(`
      SELECT id FROM aegis_blacklist WHERE list_type = '${listType}' AND target_type = '${targetType}' AND target_value = '${safeTargetValue}' LIMIT 1
    `));
    if (dup.length > 0) {
      return NextResponse.json({ error: '该条目已存在' }, { status: 409 });
    }

    const scopeArr = `ARRAY[${scope.map((s) => `'${s}'`).join(',') || "'*'"}]::text[]`;
    const result = toRows(await db.execute(`
      INSERT INTO aegis_blacklist (list_type, target_type, target_value, scope, reason, expires_at, is_permanent, created_by)
      VALUES ('${listType}', '${targetType}', '${safeTargetValue}', ${scopeArr}, '${safeReason || (listType === 'blacklist' ? '管理员添加' : '白名单信任')}',
        ${isPermanent ? 'NULL' : `NOW() + INTERVAL '${Math.max(1, Math.floor(durationHours))} hours'`}, ${isPermanent}, ${auth.ctx.userId})
      RETURNING id
    `));

    await writeAudit(auth.ctx.userId, `add_${listType}`, listType, String(result[0]?.id ?? ''), { targetValue, targetType, scope });
    return NextResponse.json({ success: true, data: { id: result[0]?.id } });
  } catch (error) {
    console.error('[AEGIS] 添加名单失败:', error);
    return NextResponse.json({ error: '添加名单条目失败' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAegisAdmin(request);
  if ('response' in auth) return auth.response;

  try {
    await ensureTables();
    const body = await request.json();
    const id = parseInt(body.id);
    if (!Number.isFinite(id) || id <= 0) {
      return NextResponse.json({ error: '无效的条目ID' }, { status: 400 });
    }
    const db = await getDb();
    const updates: string[] = [];
    if (body.reason !== undefined) updates.push(`reason = '${String(body.reason).replace(/'/g, "''").slice(0, 500)}'`);
    if (body.scope !== undefined) {
      const scope = scopeArray(body.scope);
      updates.push(`scope = ARRAY[${scope.map((s) => `'${s}'`).join(',') || "'*'"}]::text[]`);
    }
    if (body.isPermanent !== undefined) {
      const perm = Boolean(body.isPermanent);
      updates.push(`is_permanent = ${perm}`);
      if (perm) updates.push('expires_at = NULL');
      else updates.push(`expires_at = NOW() + INTERVAL '${Math.max(1, Math.floor(Number(body.durationHours) || 720))} hours'`);
    }
    if (updates.length === 0) {
      return NextResponse.json({ error: '没有可更新的字段' }, { status: 400 });
    }
    await db.execute(`UPDATE aegis_blacklist SET ${updates.join(', ')} WHERE id = ${id}`);
    await writeAudit(auth.ctx.userId, 'edit_list_entry', 'blacklist', String(id), body);
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[AEGIS] 编辑名单失败:', error);
    return NextResponse.json({ error: '编辑名单条目失败' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await requireAegisAdmin(request);
  if ('response' in auth) return auth.response;

  try {
    await ensureTables();
    const id = parseInt(new URL(request.url).searchParams.get('id') || '');
    if (!Number.isFinite(id) || id <= 0) {
      return NextResponse.json({ error: '无效的条目ID' }, { status: 400 });
    }
    const db = await getDb();
    await db.execute(`DELETE FROM aegis_blacklist WHERE id = ${id}`);
    await writeAudit(auth.ctx.userId, 'remove_list_entry', 'blacklist', String(id), {});
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[AEGIS] 移除名单失败:', error);
    return NextResponse.json({ error: '移除名单条目失败' }, { status: 500 });
  }
}
