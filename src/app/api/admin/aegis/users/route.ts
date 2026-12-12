/**
 * AEGIS v2 风险用户 API
 * GET /api/admin/aegis/users
 *  - 无 search 参数：风险用户列表（风险分 >= 10，按风险分/事件数排序，level 筛选）
 *  - 有 search 参数：全量用户搜索模式（users 主表，任何用户都可被搜到，含风险分 0 的正常用户）
 */
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureTables, requireAegisAdmin, toRows } from '../_lib';
import { applyRiskDecay, riskLevelOf } from '@/lib/aegis/punish';

function levelOf(score: number): string {
  return riskLevelOf(score);
}

/** 转义 ILIKE 通配符 + 单引号，防注入与误匹配 */
function escapeSearch(raw: string): string {
  return String(raw)
    .slice(0, 64)
    .replace(/\\/g, '\\\\')
    .replace(/%/g, '\\%')
    .replace(/_/g, '\\_')
    .replace(/'/g, "''");
}

const PROFILE_SELECT = `
  COALESCE(p.risk_score, 0) AS risk_score, p.reputation_score, p.stats,
  u.username, u.email, u.created_at AS registered_at,
  COALESCE(e.event_count, 0) AS event_count,
  COALESCE(pn.punishment_count, 0) AS punishment_count`;

const PROFILE_JOINS = `
  LEFT JOIN LATERAL (SELECT COUNT(*)::int AS event_count FROM aegis_events ev WHERE ev.user_id = u.id) e ON true
  LEFT JOIN LATERAL (SELECT COUNT(*)::int AS punishment_count FROM aegis_punishments pn WHERE pn.user_id = u.id AND pn.status = 'active') pn ON true`;

export async function GET(request: NextRequest) {
  const auth = await requireAegisAdmin(request);
  if ('response' in auth) return auth.response;

  try {
    await ensureTables();
    // 先做时间衰减（惰性）
    await applyRiskDecay();

    const db = await getDb();
    const { searchParams } = new URL(request.url);
    const level = searchParams.get('level') || '';
    const sort = searchParams.get('sort') === 'events' ? 'event_count' : 'risk_score';
    const search = (searchParams.get('search') || searchParams.get('q') || '').trim();
    const page = Math.max(1, parseInt(searchParams.get('page') || '1') || 1);
    const pageSize = Math.min(50, Math.max(1, parseInt(searchParams.get('pageSize') || searchParams.get('limit') || '12') || 12));
    const offset = (page - 1) * pageSize;

    // ===== 搜索模式：全量用户（任何用户都能被搜到，包括风险分 0 的正常用户）=====
    if (search) {
      const safe = escapeSearch(search);
      const asId = parseInt(search);
      const idCond = Number.isFinite(asId) && asId > 0 ? ` OR u.id = ${asId}` : '';
      const searchWhere = `(u.username ILIKE '%${safe}%'${idCond})`;

      const list = toRows(await db.execute(`
        SELECT u.id AS user_id, ${PROFILE_SELECT}
        FROM users u
        LEFT JOIN aegis_user_profiles p ON p.user_id = u.id
        ${PROFILE_JOINS}
        WHERE ${searchWhere}
        ORDER BY risk_score DESC, u.id ASC
        LIMIT ${pageSize} OFFSET ${offset}
      `));

      const countRows = toRows(await db.execute(`
        SELECT COUNT(*)::int AS total FROM users u WHERE ${searchWhere}
      `));

      const enriched = list.map((row) => ({ ...row, risk_level: levelOf(Number(row.risk_score) || 0) }));
      return NextResponse.json({ success: true, data: { list: enriched, total: countRows[0]?.total ?? 0, page, pageSize } });
    }

    // ===== 默认模式：风险用户列表 =====
    const conditions = ['p.risk_score >= 10'];
    if (level === 'high') conditions.push('p.risk_score >= 60');
    else if (level === 'medium') conditions.push('p.risk_score >= 30 AND p.risk_score < 60');
    else if (level === 'low') conditions.push('p.risk_score >= 10 AND p.risk_score < 30');
    const whereClause = `WHERE ${conditions.join(' AND ')}`;
    const orderCol = sort === 'event_count' ? 'e.event_count' : 'p.risk_score';

    const list = toRows(await db.execute(`
      SELECT p.user_id, ${PROFILE_SELECT}
      FROM aegis_user_profiles p
      LEFT JOIN users u ON u.id = p.user_id
      ${PROFILE_JOINS}
      ${whereClause}
      ORDER BY ${orderCol} DESC
      LIMIT ${pageSize} OFFSET ${offset}
    `));

    const countRows = toRows(await db.execute(`
      SELECT COUNT(*)::int AS total FROM aegis_user_profiles p LEFT JOIN users u ON u.id = p.user_id ${whereClause}
    `));

    const enriched = list.map((row) => ({ ...row, risk_level: levelOf(Number(row.risk_score) || 0) }));

    return NextResponse.json({ success: true, data: { list: enriched, total: countRows[0]?.total ?? 0, page, pageSize } });
  } catch (error) {
    console.error('[AEGIS] 风险用户查询失败:', error);
    return NextResponse.json({ error: '查询风险用户失败' }, { status: 500 });
  }
}
