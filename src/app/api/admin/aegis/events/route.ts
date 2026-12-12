/**
 * AEGIS v2 风险事件 API
 * GET   /api/admin/aegis/events - 事件列表（等级/类型筛选）
 * PATCH /api/admin/aegis/events - 处理事件（忽略 / 转人工复核 / 由事件创建处罚）
 */
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureTables, requireAegisAdmin, writeAudit, toRows } from '../_lib';
import { createPunishment, type PunishmentType } from '@/lib/aegis/punish';

export async function GET(request: NextRequest) {
  const auth = await requireAegisAdmin(request);
  if ('response' in auth) return auth.response;

  try {
    await ensureTables();
    const db = await getDb();
    const { searchParams } = new URL(request.url);
    const level = searchParams.get('level') || '';
    const rule = searchParams.get('rule') || '';
    const search = searchParams.get('search') || '';
    const page = Math.max(1, parseInt(searchParams.get('page') || '1') || 1);
    const pageSize = Math.min(50, Math.max(5, parseInt(searchParams.get('pageSize') || '15') || 15));
    const offset = (page - 1) * pageSize;

    const conditions: string[] = [];
    if (level && ['low', 'medium', 'high', 'critical'].includes(level)) {
      conditions.push(`e.risk_level = '${level}'`);
    }
    if (rule) {
      const safeRule = String(rule).replace(/'/g, "''").slice(0, 40);
      conditions.push(`e.rule_code = '${safeRule}'`);
    }
    if (search) {
      const safeSearch = String(search).replace(/'/g, "''").slice(0, 64);
      conditions.push(`(e.title ILIKE '%${safeSearch}%' OR u.username ILIKE '%${safeSearch}%')`);
    }
    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const list = toRows(await db.execute(`
      SELECT e.id, e.user_id, e.event_type, e.title, e.risk_level, e.rule_code,
             e.confidence, e.payload, e.disposition, e.created_at, u.username
      FROM aegis_events e LEFT JOIN users u ON u.id = e.user_id
      ${whereClause}
      ORDER BY e.created_at DESC
      LIMIT ${pageSize} OFFSET ${offset}
    `));

    const countRows = toRows(await db.execute(`
      SELECT COUNT(*)::int AS total FROM aegis_events e LEFT JOIN users u ON u.id = e.user_id ${whereClause}
    `));

    return NextResponse.json({ success: true, data: { list, total: countRows[0]?.total ?? 0, page, pageSize } });
  } catch (error) {
    console.error('[AEGIS] 事件查询失败:', error);
    return NextResponse.json({ error: '查询风险事件失败' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAegisAdmin(request);
  if ('response' in auth) return auth.response;

  try {
    await ensureTables();
    const body = await request.json();
    const id = parseInt(body.id);
    const action = String(body.action || '');
    if (!Number.isFinite(id) || id <= 0) {
      return NextResponse.json({ error: '无效的事件ID' }, { status: 400 });
    }

    const db = await getDb();
    const rows = toRows(await db.execute(`SELECT id, user_id, risk_level, rule_code, disposition FROM aegis_events WHERE id = ${id}`));
    const event = rows[0] as { id: number; user_id: number; risk_level: string; rule_code: string | null; disposition: string } | undefined;
    if (!event) {
      return NextResponse.json({ error: '事件不存在' }, { status: 404 });
    }

    if (action === 'ignore') {
      await db.execute(`UPDATE aegis_events SET disposition = 'ignored' WHERE id = ${id}`);
      await writeAudit(auth.ctx.userId, 'ignore_event', 'event', String(id), { riskLevel: event.risk_level });
      return NextResponse.json({ success: true });
    }

    if (action === 'punish') {
      const type = String(body.type || 'restrict') as PunishmentType;
      if (!['restrict', 'ban', 'warn'].includes(type)) {
        return NextResponse.json({ error: '无效的处罚类型' }, { status: 400 });
      }
      const features: string[] = Array.isArray(body.features) ? body.features.map(String) : [];
      const isPermanent = Boolean(body.isPermanent);
      const durationHours = Number(body.durationHours) || 24;
      const reason = String(body.reason || `基于风险事件 #${id} 的管理员处罚`).slice(0, 500);

      const result = await createPunishment({
        userId: event.user_id,
        type,
        featureKeys: type === 'ban' ? ['*'] : features,
        reason,
        durationHours: isPermanent ? undefined : durationHours,
        permanent: isPermanent,
        source: 'manual',
        createdBy: auth.ctx.userId,
        notify: true,
        ruleCode: event.rule_code || undefined,
      });
      await db.execute(`UPDATE aegis_events SET disposition = 'review' WHERE id = ${id} AND disposition = 'auto_punish'`);
      await writeAudit(auth.ctx.userId, 'punish_from_event', 'event', String(id), { punishmentIds: result.ids, type });
      return NextResponse.json({ success: true, data: result });
    }

    return NextResponse.json({ error: '无效的操作' }, { status: 400 });
  } catch (error) {
    console.error('[AEGIS] 事件处理失败:', error);
    return NextResponse.json({ error: '处理风险事件失败' }, { status: 500 });
  }
}
