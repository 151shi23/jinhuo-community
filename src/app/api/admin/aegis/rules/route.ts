/**
 * AEGIS v2 规则配置 API
 * GET /api/admin/aegis/rules  - 读取配置
 * PUT /api/admin/aegis/rules  - 保存配置（可部分更新）
 */
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureTables, requireAegisAdmin, writeAudit, toRows } from '../_lib';
import { DEFAULT_RULES, getConfig, setConfig } from '@/lib/aegis/punish';

export async function GET(request: NextRequest) {
  const auth = await requireAegisAdmin(request);
  if ('response' in auth) return auth.response;

  try {
    await ensureTables();
    const rules = await getConfig('rules', DEFAULT_RULES);
    const autoPunishEnabled = await getConfig('auto_punish_enabled', true);
    const autoEngineEnabled = await getConfig('auto_engine_enabled', true);
    return NextResponse.json({ success: true, data: { rules, autoPunishEnabled, autoEngineEnabled } });
  } catch (error) {
    console.error('[AEGIS] 读取规则失败:', error);
    return NextResponse.json({ error: '读取规则配置失败' }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  const auth = await requireAegisAdmin(request);
  if ('response' in auth) return auth.response;

  try {
    await ensureTables();
    const body = await request.json();
    const current = { ...(await getConfig('rules', DEFAULT_RULES)) };

    if (body.reset === true) {
      await setConfig('rules', DEFAULT_RULES);
      await writeAudit(auth.ctx.userId, 'reset_rules', 'config', 'rules', {});
      return NextResponse.json({ success: true, data: { rules: DEFAULT_RULES } });
    }

    if (body.rules && typeof body.rules === 'object') {
      const incoming = body.rules as Record<string, unknown>;
      if (incoming.confidence_threshold !== undefined) {
        current.confidence_threshold = Math.min(99, Math.max(0, Number(incoming.confidence_threshold)));
      }
      if (incoming.newbie_grace_days !== undefined) {
        current.newbie_grace_days = Math.min(30, Math.max(0, Number(incoming.newbie_grace_days)));
      }
      if (incoming.content && typeof incoming.content === 'object') {
        const c = incoming.content as Record<string, unknown>;
        current.content = {
          ai_detection: Boolean(c.ai_detection ?? current.content.ai_detection),
          banned_words_level: ['off', 'standard', 'strict'].includes(String(c.banned_words_level))
            ? String(c.banned_words_level)
            : current.content.banned_words_level,
        };
      }
      if (incoming.rate_limits && typeof incoming.rate_limits === 'object') {
        const r = incoming.rate_limits as Record<string, unknown>;
        const norm = (v: unknown, def: { count: number; windowMinutes: number }) => ({
          count: Math.max(1, Math.min(1000, Number((v as { count?: number })?.count ?? def.count))),
          windowMinutes: Math.max(1, Math.min(1440, Number((v as { windowMinutes?: number })?.windowMinutes ?? def.windowMinutes))),
        });
        current.rate_limits = {
          post: norm(r.post, current.rate_limits.post),
          comment: norm(r.comment, current.rate_limits.comment),
          like: norm(r.like, current.rate_limits.like),
        };
      }
      if (incoming.decay && typeof incoming.decay === 'object') {
        const dec = incoming.decay as Record<string, unknown>;
        current.decay = {
          daily: Math.min(20, Math.max(0, Number(dec.daily ?? current.decay.daily))),
          contribution_enabled: Boolean(dec.contribution_enabled ?? current.decay.contribution_enabled),
          contribution_points: Math.min(10, Math.max(0, Number(dec.contribution_points ?? current.decay.contribution_points))),
        };
      }
    }

    await setConfig('rules', current);
    if (body.autoPunishEnabled !== undefined || body.auto_punish_enabled !== undefined) {
      await setConfig('auto_punish_enabled', Boolean(body.autoPunishEnabled ?? body.auto_punish_enabled));
    }
    if (body.autoEngineEnabled !== undefined || body.auto_engine_enabled !== undefined) {
      await setConfig('auto_engine_enabled', Boolean(body.autoEngineEnabled ?? body.auto_engine_enabled));
    }
    await writeAudit(auth.ctx.userId, 'update_rules', 'config', 'rules', { keys: Object.keys(body) });
    return NextResponse.json({ success: true, data: { rules: current } });
  } catch (error) {
    console.error('[AEGIS] 保存规则失败:', error);
    return NextResponse.json({ error: '保存规则配置失败' }, { status: 500 });
  }
}
