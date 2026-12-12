'use client';

import { useCallback, useEffect, useState } from 'react';
import { Check, X, Filter } from 'lucide-react';
import AegisShell from '../_components/Shell';
import { aegisFetch } from '../_components/api';
import { Card, RiskLevelBadge, Spinner, EmptyState, ErrorState } from '../_components/ui';

interface AegisEvent {
  id: number;
  event_type: string | null;
  risk_level: string | null;
  user_id: number | null;
  username: string | null;
  rule_code: string | null;
  confidence: number | null;
  disposition: string | null;
  payload: Record<string, unknown> | null;
  created_at: string | null;
}

const LEVELS = ['low', 'medium', 'high', 'critical'];
const LEVEL_NAMES: Record<string, string> = { low: '低危', medium: '中危', high: '高危', critical: '严重' };
const DISPOSITIONS: Record<string, { name: string; cls: string }> = {
  warn: { name: '已告警', cls: 'bg-surface-container-highest text-on-surface-variant' },
  auto_punish: { name: '自动限制', cls: 'bg-amber-500/10 text-amber-400' },
  review: { name: '待人工复核', cls: 'bg-red-500/10 text-red-400 border border-red-500/30' },
  ignored: { name: '已忽略', cls: 'bg-surface-container-highest text-on-surface-variant/60 line-through' },
};

export default function AegisEventsPage() {
  const [events, setEvents] = useState<AegisEvent[] | null>(null);
  const [error, setError] = useState('');
  const [level, setLevel] = useState('');
  const [q, setQ] = useState('');

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (level) params.set('level', level);
      if (q) params.set('search', q);
      const data = await aegisFetch<{ list: AegisEvent[] }>(`/api/admin/aegis/events?${params.toString()}`);
      setEvents(data.list || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败');
      setEvents([]);
    }
  }, [level, q]);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (id: number, action: 'ignore' | 'punish') => {
    try {
      await aegisFetch('/api/admin/aegis/events', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(action === 'ignore' ? { id, action: 'ignore' } : { id, action: 'punish', type: 'restrict', isPermanent: false, durationHours: 24, reason: '管理员复核触发处罚' }),
      });
      setEvents((prev) => (prev || []).map((ev) => (ev.id === id ? { ...ev, disposition: action === 'ignore' ? 'ignored' : ev.disposition } : ev)));
    } catch (e) {
      alert(e instanceof Error ? e.message : '操作失败');
    }
  };

  const fmtTime = (t: string | null) => (t ? new Date(t).toLocaleString('zh-CN', { hour12: false }) : '—');

  return (
    <AegisShell>
      <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-on-surface">风险事件</h1>
          <p className="text-sm text-on-surface-variant mt-1">风控引擎检测到的全部异常行为记录（含告警与自动判罚）</p>
        </div>
        <div className="flex gap-2 flex-wrap items-center">
          <Filter size={14} className="text-on-surface-variant" />
          {LEVELS.map((lv) => (
            <button key={lv} onClick={() => setLevel(level === lv ? '' : lv)} className={`px-3 py-1.5 rounded-full text-xs transition-colors ${level === lv ? 'bg-primary text-on-primary font-medium' : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-highest'}`}>
              {LEVEL_NAMES[lv]}
            </button>
          ))}
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜索用户/规则" className="w-40 px-3 py-2 text-sm rounded-lg bg-surface-container border-none text-on-surface placeholder:text-on-surface-variant/50 focus:outline-none focus:ring-2 focus:ring-primary/30" />
        </div>
      </div>

      {events === null ? (
        <Spinner text="加载事件流中" />
      ) : error ? (
        <ErrorState text={error} />
      ) : events.length === 0 ? (
        <EmptyState text="暂无风险事件" />
      ) : (
        <div className="relative pl-4">
          <div className="absolute left-[7px] top-2 bottom-2 w-px bg-outline" />
          <div className="space-y-3">
            {events.map((ev) => {
              const disp = DISPOSITIONS[ev.disposition || ''] || DISPOSITIONS.warn;
              const needAction = ev.risk_level === 'high' || ev.risk_level === 'critical';
              return (
                <div key={ev.id} className="relative">
                  <span className={`absolute -left-4 top-5 w-2 h-2 rounded-full ${ev.risk_level === 'critical' ? 'bg-red-500' : ev.risk_level === 'high' ? 'bg-orange-400' : ev.risk_level === 'medium' ? 'bg-amber-400' : 'bg-emerald-400'}`} />
                  <Card className="p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <RiskLevelBadge level={ev.risk_level || 'low'} />
                      <span className="text-sm font-medium text-on-surface">{String(ev.payload?.title || ev.event_type || '风险事件')}</span>
                      {ev.rule_code && <span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-surface-container-highest text-on-surface-variant">{ev.rule_code}</span>}
                      <span className="ml-auto text-xs text-on-surface-variant">{fmtTime(ev.created_at)}</span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-on-surface-variant">
                      {ev.username && <span>用户：<span className="text-primary">{ev.username}</span>（#{ev.user_id}）</span>}
                      {ev.confidence !== null && ev.confidence !== undefined && <span>置信度 <span className="text-on-surface font-medium">{ev.confidence}%</span></span>}
                      <span className={`px-2 py-0.5 rounded-full ${disp.cls}`}>{disp.name}</span>
                    </div>
                    {needAction && ev.disposition !== 'ignored' && (
                      <div className="mt-3 flex gap-2">
                        <button onClick={() => act(ev.id, 'punish')} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-primary/10 text-primary text-xs hover:bg-primary/20 transition-colors">
                          <Check size={12} /> 处罚(24h)
                        </button>
                        <button onClick={() => act(ev.id, 'ignore')} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-outline text-on-surface-variant text-xs hover:bg-surface-container transition-colors">
                          <X size={12} /> 忽略
                        </button>
                      </div>
                    )}
                  </Card>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </AegisShell>
  );
}
