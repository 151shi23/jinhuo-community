/**
 * AEGIS v2 自动监控 API
 * GET  /api/admin/aegis/monitor - 引擎状态 + 自动判罚日志 + 人工复核队列 + 拦截统计
 * POST /api/admin/aegis/monitor - 撤销自动判罚 / 处理复核事件 / 切换总开关
 */
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureTables, requireAegisAdmin, writeAudit, toRows } from '../_lib';
import { getConfig, revokePunishment, setConfig } from '@/lib/aegis/punish';

export async function GET(request: NextRequest) {
  const auth = await requireAegisAdmin(request);
  if ('response' in auth) return auth.response;

  try {
    await ensureTables();
    const db = await getDb();

    const autoPunishEnabled = await getConfig('auto_punish_enabled', true);
    const autoEngineEnabled = await getConfig('auto_engine_enabled', true);

    const logs = toRows(await db.execute(`
      SELECT p.id, p.user_id, p.punishment_type, p.feature_key, p.reason, p.source, p.created_at, p.expires_at, p.status, u.username
      FROM aegis_punishments p LEFT JOIN users u ON u.id = p.user_id
      WHERE p.source = 'auto'
      ORDER BY p.created_at DESC LIMIT 20
    `));

    const reviewQueue = toRows(await db.execute(`
      SELECT e.id, e.user_id, e.title, e.risk_level, e.confidence, e.created_at, u.username
      FROM aegis_events e LEFT JOIN users u ON u.id = e.user_id
      WHERE e.disposition = 'review' AND e.risk_level = 'critical'
      ORDER BY e.created_at DESC LIMIT 10
    `));

    const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().replace('T', ' ').slice(0, 19);
    const statRows = toRows(await db.execute(`
      SELECT
        COUNT(*) FILTER (WHERE rule_code = 'AI_CONTENT')::int AS ai_content,
        COUNT(*) FILTER (WHERE rule_code = 'RATE_LIMIT')::int AS rate_limit,
        COUNT(*) FILTER (WHERE rule_code IN ('BEHAVIOR', 'BOT_PATTERN'))::int AS behavior,
        COUNT(*) FILTER (WHERE rule_code = 'BLACKLIST')::int AS blacklist
      FROM aegis_events WHERE created_at >= '${since}'
    `));

    const todayStats = toRows(await db.execute(`
      SELECT
        COUNT(*)::int AS signals,
        COUNT(*) FILTER (WHERE disposition = 'auto_punish')::int AS auto_punished,
        COUNT(*) FILTER (WHERE disposition = 'warn')::int AS warned
      FROM aegis_events WHERE created_at >= '${since}'
    `));

    return NextResponse.json({
      success: true,
      data: {
        autoPunishEnabled,
        autoEngineEnabled,
        engine: {
          signal: { status: autoEngineEnabled ? 'running' : 'paused', collected: todayStats[0]?.signals ?? 0 },
          content: { status: autoEngineEnabled ? 'running' : 'paused' },
          behavior: { status: autoEngineEnabled ? 'running' : 'paused' },
          executor: { status: autoPunishEnabled ? 'running' : 'paused', punished: todayStats[0]?.auto_punished ?? 0, warned: todayStats[0]?.warned ?? 0 },
        },
        logs,
        reviewQueue,
        stats: {
          aiContent: statRows[0]?.ai_content ?? 0,
          rateLimit: statRows[0]?.rate_limit ?? 0,
          behavior: statRows[0]?.behavior ?? 0,
          blacklist: statRows[0]?.blacklist ?? 0,
        },
      },
    });
  } catch (error) {
    console.error('[AEGIS] 监控数据查询失败:', error);
    return NextResponse.json({ error: '查询监控数据失败' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  const auth = await requireAegisAdmin(request);
  if ('response' in auth) return auth.response;

  try {
    await ensureTables();
    const body = await request.json();
    const action = String(body.action || '');

    if (action === 'toggle_auto_punish') {
      const enabled = Boolean(body.enabled);
      await setConfig('auto_punish_enabled', enabled);
      await writeAudit(auth.ctx.userId, 'toggle_auto_punish', 'config', 'auto_punish', { enabled });
      return NextResponse.json({ success: true, data: { autoPunishEnabled: enabled } });
    }

    if (action === 'toggle_auto_engine') {
      const enabled = Boolean(body.enabled);
      await setConfig('auto_engine_enabled', enabled);
      await writeAudit(auth.ctx.userId, 'toggle_auto_engine', 'config', 'auto_engine', { enabled });
      return NextResponse.json({ success: true, data: { autoEngineEnabled: enabled } });
    }

    if (action === 'revoke') {
      const punishmentId = parseInt(body.punishmentId);
      if (!Number.isFinite(punishmentId) || punishmentId <= 0) {
        return NextResponse.json({ error: '无效的处罚ID' }, { status: 400 });
      }
      const reason = String(body.reason || '管理员撤销自动判罚（误报）').slice(0, 200);
      const ok = await revokePunishment(punishmentId, auth.ctx.userId, { reason });
      if (!ok) return NextResponse.json({ error: '处罚不存在或已解除' }, { status: 404 });
      await writeAudit(auth.ctx.userId, 'revoke_auto_punishment', 'punishment', String(punishmentId), { reason });
      return NextResponse.json({ success: true });
    }

    if (action === 'resolve_review') {
      const eventId = parseInt(body.eventId);
      if (!Number.isFinite(eventId) || eventId <= 0) {
        return NextResponse.json({ error: '无效的事件ID' }, { status: 400 });
      }
      const db = await getDb();
      const resolution = ['ignore', 'confirm'].includes(String(body.resolution)) ? String(body.resolution) : 'ignore';
      await db.execute(`UPDATE aegis_events SET disposition = '${resolution === 'ignore' ? 'ignored' : 'auto_punish'}' WHERE id = ${eventId}`);
      await writeAudit(auth.ctx.userId, 'resolve_review', 'event', String(eventId), { resolution });
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: '无效的操作' }, { status: 400 });
  } catch (error) {
    console.error('[AEGIS] 监控操作失败:', error);
    return NextResponse.json({ error: '监控操作失败' }, { status: 500 });
  }
}
