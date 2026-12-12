/**
 * AEGIS v2 仪表盘 API
 * GET /api/admin/aegis/dashboard - 安全总览统计数据
 */
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureTables, requireAegisAdmin, toRows } from '../_lib';
import { maintainExpiry, getConfig } from '@/lib/aegis/punish';

export async function GET(request: NextRequest) {
  const auth = await requireAegisAdmin(request);
  if ('response' in auth) return auth.response;

  try {
    await ensureTables();
    await maintainExpiry();
    const db = await getDb();

    const [eventsToday, activePunishments, highRiskUsers, blockedToday, levelDist, trend, recentEvents, expiring] = await Promise.all([
      db.execute(`SELECT COUNT(*)::int AS c FROM aegis_events WHERE created_at >= CURRENT_DATE`),
      db.execute(`SELECT COUNT(*)::int AS c, COUNT(*) FILTER (WHERE source = 'auto')::int AS auto_c FROM aegis_punishments WHERE status = 'active'`),
      db.execute(`SELECT COUNT(*)::int AS c FROM aegis_user_profiles WHERE risk_score >= 60`),
      db.execute(`
        SELECT COUNT(*)::int AS c FROM aegis_events
        WHERE created_at >= CURRENT_DATE AND disposition IN ('auto_punish','auto_blocked')
      `),
      db.execute(`
        SELECT risk_level, COUNT(*)::int AS c FROM aegis_events
        WHERE created_at >= NOW() - INTERVAL '7 days' GROUP BY risk_level
      `),
      db.execute(`
        SELECT to_char(d::date, 'MM-DD') AS day,
          (SELECT COUNT(*)::int FROM aegis_events e WHERE e.created_at::date = d::date) AS events,
          (SELECT COUNT(*)::int FROM aegis_events e WHERE e.created_at::date = d::date AND e.disposition = 'auto_punish') AS blocked
        FROM generate_series(CURRENT_DATE - INTERVAL '6 days', CURRENT_DATE, INTERVAL '1 day') d
        ORDER BY d
      `),
      db.execute(`
        SELECT e.id, e.title, e.risk_level, e.rule_code, e.confidence, e.created_at, u.username
        FROM aegis_events e LEFT JOIN users u ON u.id = e.user_id
        ORDER BY e.created_at DESC LIMIT 5
      `),
      db.execute(`
        SELECT p.id, p.user_id, p.punishment_type, p.feature_key, p.created_at AS starts_at, p.expires_at, u.username
        FROM aegis_punishments p LEFT JOIN users u ON u.id = p.user_id
        WHERE p.status = 'active' AND p.expires_at IS NOT NULL
        ORDER BY p.expires_at ASC LIMIT 4
      `),
    ]);

    const rateRows = toRows(blockedToday);
    const blockedCount = Number(rateRows[0]?.c ?? 0);
    const totalToday = toRows(eventsToday)[0]?.c ?? 0;
    const blockedRate = totalToday > 0 ? Math.round((blockedCount / totalToday) * 10000) / 100 : 0;

    const [autoPunishEnabled, autoEngineEnabled] = await Promise.all([
      getConfig('auto_punish_enabled', true),
      getConfig('auto_engine_enabled', true),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        kpi: {
          eventsToday: totalToday,
          activePunishments: toRows(activePunishments)[0]?.c ?? 0,
          autoPunishments: toRows(activePunishments)[0]?.auto_c ?? 0,
          highRiskUsers: toRows(highRiskUsers)[0]?.c ?? 0,
          blockedToday: blockedCount,
          blockedRate,
        },
        levelDistribution: toRows(levelDist),
        trend: toRows(trend),
        recentEvents: toRows(recentEvents),
        expiringPunishments: toRows(expiring),
        autoPunishEnabled: Boolean(autoPunishEnabled),
        autoEngineEnabled: Boolean(autoEngineEnabled),
      },
    });
  } catch (error) {
    console.error('[AEGIS] 仪表盘查询失败:', error);
    return NextResponse.json({ error: '查询仪表盘失败' }, { status: 500 });
  }
}
