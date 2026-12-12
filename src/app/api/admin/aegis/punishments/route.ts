/**
 * AEGIS v2 处罚中心 API
 * GET    /api/admin/aegis/punishments  - 处罚列表（筛选/分页）
 * POST   /api/admin/aegis/punishments  - 创建处罚（任意功能 × 任意时长，顺延叠加）
 * PATCH  /api/admin/aegis/punishments  - 解除处罚
 */
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureTables, requireAegisAdmin, writeAudit, toRows } from '../_lib';
import { createPunishment, revokePunishment, maintainExpiry, type PunishmentType } from '@/lib/aegis/punish';
import { AEGIS_FEATURE_KEYS } from '@/lib/aegis/feature-registry';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';

export async function GET(request: NextRequest) {
  const auth = await requireAegisAdmin(request);
  if ('response' in auth) return auth.response;

  try {
    await ensureTables();
    await maintainExpiry();
    const db = await getDb();
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') || '';
    const type = searchParams.get('type') || '';
    const search = searchParams.get('search') || '';
    const page = Math.max(1, parseInt(searchParams.get('page') || '1') || 1);
    const pageSize = Math.min(50, Math.max(5, parseInt(searchParams.get('pageSize') || '20') || 20));

    const conditions: string[] = [];
    if (status && ['active', 'expired', 'revoked'].includes(status)) {
      conditions.push(`p.status = '${status}'`);
    }
    if (type && ['restrict', 'ban', 'warn'].includes(type)) {
      conditions.push(`p.punishment_type = '${type}'`);
    }
    if (search) {
      const safeSearch = String(search).replace(/'/g, "''").slice(0, 64);
      conditions.push(`(u.username ILIKE '%${safeSearch}%' OR u.email ILIKE '%${safeSearch}%' OR u.id::text = '${parseInt(search) || 0}')`);
    }
    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countRows = toRows(await db.execute(`SELECT COUNT(*)::int AS total FROM aegis_punishments p LEFT JOIN users u ON u.id = p.user_id ${whereClause}`));
    const total = countRows[0]?.total ?? 0;
    const offset = (page - 1) * pageSize;

    const list = toRows(await db.execute(`
      SELECT p.id, p.user_id, p.punishment_type, p.feature_key, p.reason, p.risk_level,
             p.source, p.status, p.created_at, p.expires_at, p.revoked_at,
             u.username, u.email
      FROM aegis_punishments p
      LEFT JOIN users u ON u.id = p.user_id
      ${whereClause}
      ORDER BY p.created_at DESC
      LIMIT ${pageSize} OFFSET ${offset}
    `));

    return NextResponse.json({ success: true, data: { list, total, page, pageSize } });
  } catch (error) {
    console.error('[AEGIS] 处罚列表查询失败:', error);
    return NextResponse.json({ error: '查询处罚列表失败' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAegisAdmin(request);
  if ('response' in auth) return auth.response;

  try {
    await ensureTables();
    const body = await request.json();
    const userId = parseInt(body.userId);
    const type = String(body.type || body.punishmentType || '') as PunishmentType;
    const features: string[] = Array.isArray(body.features) ? body.features.map(String) : [];
    const durationHours = body.durationHours === null || body.durationHours === undefined || body.durationHours === 'permanent'
      ? null
      : Number(body.durationHours);
    const isPermanent = Boolean(body.isPermanent) || durationHours === null;
    const reason = String(body.reason || '').trim().slice(0, 500);
    const notify = body.notify !== false;
    const eventId = body.eventId ? parseInt(body.eventId) : null;

    if (!Number.isFinite(userId) || userId <= 0) {
      return NextResponse.json({ error: '无效的用户ID' }, { status: 400 });
    }
    if (!['restrict', 'ban', 'warn'].includes(type)) {
      return NextResponse.json({ error: '无效的处罚类型' }, { status: 400 });
    }
    if (!reason) {
      return NextResponse.json({ error: '请填写处罚原因' }, { status: 400 });
    }
    if (features.some((f) => !AEGIS_FEATURE_KEYS.includes(f as never))) {
      return NextResponse.json({ error: '包含无效的功能键' }, { status: 400 });
    }
    if (type === 'restrict' && !isPermanent && (!Number.isFinite(durationHours) || durationHours! <= 0)) {
      return NextResponse.json({ error: '无效的处罚时长' }, { status: 400 });
    }

    const db = await getDb();
    const targetRows = toRows(await db.execute(`SELECT id, username, email FROM users WHERE id = ${userId}`));
    const target = targetRows[0] as { id: number; username: string; email: string } | undefined;
    if (!target) {
      return NextResponse.json({ error: '目标用户不存在' }, { status: 404 });
    }
    if (ADMIN_EMAILS.includes(target.email)) {
      return NextResponse.json({ error: '禁止对管理员账号执行处罚' }, { status: 403 });
    }

    const result = await createPunishment({
      userId,
      type,
      featureKeys: type === 'ban' ? ['*'] : type === 'warn' ? [] : features,
      reason,
      durationHours: isPermanent ? undefined : durationHours,
      permanent: isPermanent,
      source: 'manual',
      createdBy: auth.ctx.userId,
      notify,
    });

    await writeAudit(auth.ctx.userId, 'create_punishment', 'user', String(userId), {
      punishmentIds: result.ids, type, permanent: isPermanent, durationHours, reason,
    });

    return NextResponse.json({ success: true, data: result, target: { id: target.id, username: target.username } });
  } catch (error) {
    console.error('[AEGIS] 创建处罚失败:', error);
    return NextResponse.json({ error: '创建处罚失败' }, { status: 500 });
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
      return NextResponse.json({ error: '无效的处罚ID' }, { status: 400 });
    }

    const db = await getDb();
    const rows = toRows(await db.execute(`SELECT id, user_id, punishment_type, feature_key, status FROM aegis_punishments WHERE id = ${id}`));
    const punishment = rows[0] as { id: number; user_id: number; punishment_type: string; feature_key: string; status: string } | undefined;
    if (!punishment) {
      return NextResponse.json({ error: '处罚记录不存在' }, { status: 404 });
    }
    if (punishment.status !== 'active') {
      return NextResponse.json({ error: '该处罚已结束' }, { status: 400 });
    }

    await revokePunishment(id, auth.ctx.userId, { reason: String(body.note || '') });

    await writeAudit(auth.ctx.userId, 'revoke_punishment', 'punishment', String(id), {
      targetUserId: punishment.user_id, type: punishment.punishment_type, featureKey: punishment.feature_key,
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[AEGIS] 解除处罚失败:', error);
    return NextResponse.json({ error: '解除处罚失败' }, { status: 500 });
  }
}
