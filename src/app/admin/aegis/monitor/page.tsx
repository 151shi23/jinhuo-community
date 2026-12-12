'use client';

import { useCallback, useEffect, useState } from 'react';
import { Activity, BrainCircuit, Gauge, Gavel, Check, X } from 'lucide-react';
import AegisShell from '../_components/Shell';
import { aegisFetch } from '../_components/api';
import { Card, StatCard, Spinner, EmptyState, ErrorState, StatusBadge } from '../_components/ui';

interface PunishLog {
  id: number;
  user_id: number;
  username: string | null;
  punishment_type: string;
  feature_key: string;
  reason: string;
  source: string;
  created_at: string;
  expires_at: string | null;
  status: string;
}

interface ReviewItem {
  id: number;
  user_id: number | null;
  username: string | null;
  title: string;
  risk_level: string;
  confidence: number | null;
  created_at: string;
}

interface EngineComponent {
  status: string;
  collected?: number;
  punished?: number;
  warned?: number;
}

interface MonitorData {
  autoPunishEnabled: boolean;
  autoEngineEnabled: boolean;
  engine: {
    signal: EngineComponent;
    content: EngineComponent;
    behavior: EngineComponent;
    executor: EngineComponent;
  };
  logs: PunishLog[];
  reviewQueue: ReviewItem[];
  stats: { aiContent: number; rateLimit: number; behavior: number; blacklist: number };
}

const PIPELINE = ['信号采集', '风险评分', '置信度门槛', '自动处罚', '站内通知', '人工复核'];
const TYPE_LABEL: Record<string, string> = { ban: '封号', restrict: '限制', warn: '警告' };

function typeText(t: string | undefined | null): string {
  if (!t) return '—';
  return TYPE_LABEL[t] || t;
}

function actionText(feature: string | undefined | null, expires: string | null | undefined): string {
  const feats = !feature || feature === '*' ? '所有功能' : feature;
  if (expires) {
    try {
      return `限制 ${feats} · 至 ${new Date(expires).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}`;
    } catch {
      return `限制 ${feats} · 至 ${expires}`;
    }
  }
  return `限制 ${feats} · 永久`;
}

export default function AegisMonitorPage() {
  const [data, setData] = useState<MonitorData | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      setData(await aegisFetch<MonitorData>('/api/admin/aegis/monitor'));
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败');
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const toggleEnabled = async () => {
    if (!data) return;
    try {
      await aegisFetch('/api/admin/aegis/monitor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'toggle_auto_punish', enabled: !data.autoPunishEnabled }),
      });
      load();
    } catch (e) {
      alert(e instanceof Error ? e.message : '操作失败');
    }
  };

  const handleEvent = async (eventId: number, resolution: 'confirm' | 'ignore') => {
    try {
      await aegisFetch('/api/admin/aegis/monitor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'resolve_review', eventId, resolution }),
      });
      load();
    } catch (e) {
      alert(e instanceof Error ? e.message : '操作失败');
    }
  };

  const revokeLog = async (id: number) => {
    if (!confirm('撤销该自动判罚？处罚将立即解除')) return;
    try {
      await aegisFetch('/api/admin/aegis/monitor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'revoke', punishmentId: id, reason: '监控后台撤销' }),
      });
      load();
    } catch (e) {
      alert(e instanceof Error ? e.message : '操作失败');
    }
  };

  const running = (s?: EngineComponent) => (s?.status === 'running' ? '运行中' : '已暂停');

  const statCards = data
    ? [
        { icon: Activity, label: '信号采集', value: running(data.engine.signal), sub: `今日采集 ${data.engine.signal.collected?.toLocaleString() ?? 0} 次`, dot: data.engine.signal.status === 'running', danger: data.engine.signal.status !== 'running' },
        { icon: BrainCircuit, label: '内容检测', value: running(data.engine.content), sub: 'AI/文本 违规检测器', dot: data.engine.content.status === 'running', danger: data.engine.content.status !== 'running' },
        { icon: Gauge, label: '行为分析', value: running(data.engine.behavior), sub: '异常行为/速率分析', dot: data.engine.behavior.status === 'running', danger: data.engine.behavior.status !== 'running' },
        { icon: Gavel, label: '自动执行', value: data.autoPunishEnabled ? '已启用' : '已停用', sub: `今日自动判罚 ${data.engine.executor.punished?.toLocaleString() ?? 0} 人`, dot: data.autoPunishEnabled, danger: !data.autoPunishEnabled },
      ]
    : [];

  const statMax = data ? Math.max(1, ...Object.values(data.stats)) : 1;

  return (
    <AegisShell>
      <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-on-surface">自动监控</h1>
          <p className="text-sm text-on-surface-variant mt-1">自动判罚引擎运行状态与判罚日志</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-on-surface-variant">自动判罚总开关</span>
          <button onClick={toggleEnabled} disabled={!data} className={`relative w-12 h-7 rounded-full transition-colors disabled:opacity-50 ${data?.autoPunishEnabled ? 'bg-primary' : 'bg-surface-container-highest'}`} aria-label="自动判罚总开关">
            <span className={`absolute top-1 w-5 h-5 rounded-full bg-white transition-all ${data?.autoPunishEnabled ? 'left-6' : 'left-1'}`} />
          </button>
        </div>
      </div>

      {error && <ErrorState text={error} />}
      {!data ? (
        !error ? <Spinner text="加载监控数据中" /> : null
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
            {statCards.map((c) => (
              <StatCard key={c.label} icon={c.icon} label={c.label} value={c.value} sub={c.sub} dot={c.dot} danger={c.danger} />
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <Card className="lg:col-span-2 overflow-x-auto">
              <h3 className="font-semibold text-on-surface px-5 pt-5 pb-3">自动判罚日志</h3>
              {data.logs.length === 0 ? (
                <div className="px-5 pb-5"><EmptyState text="暂无自动判罚记录" /></div>
              ) : (
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-on-surface-variant border-b border-outline">
                      <th className="px-5 py-2.5 font-medium">用户</th>
                      <th className="px-4 py-2.5 font-medium">类型</th>
                      <th className="px-4 py-2.5 font-medium">来源</th>
                      <th className="px-4 py-2.5 font-medium">动作</th>
                      <th className="px-4 py-2.5 font-medium">状态</th>
                      <th className="px-4 py-2.5 font-medium text-right">操作</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.logs.map((log) => (
                      <tr key={log.id} className="border-b border-outline/60 hover:bg-surface-container/50 transition-colors">
                        <td className="px-5 py-3 text-on-surface">{log.username || `#${log.user_id}`}</td>
                        <td className="px-4 py-3"><span className="px-1.5 py-0.5 rounded text-[10px] font-mono bg-surface-container-highest text-on-surface-variant">{typeText(log.punishment_type)}</span></td>
                        <td className="px-4 py-3 text-xs text-on-surface-variant">{log.source === 'auto' ? '自动判罚' : log.source || '—'}</td>
                        <td className="px-4 py-3 text-xs text-on-surface-variant">{actionText(log.feature_key, log.expires_at)}</td>
                        <td className="px-4 py-3"><StatusBadge status={log.status} /></td>
                        <td className="px-4 py-3 text-right">
                          {log.status === 'active' && (
                            <button onClick={() => revokeLog(log.id)} className="px-2.5 py-1.5 rounded-lg text-xs text-red-400 hover:bg-red-500/10 transition-colors">撤销</button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </Card>

            <div className="space-y-4">
              <Card className="p-5">
                <h3 className="font-semibold text-on-surface mb-3">人工复核队列（critical 触发）</h3>
                {data.reviewQueue.length === 0 ? (
                  <p className="text-xs text-on-surface-variant py-4 text-center">队列为空</p>
                ) : (
                  <div className="space-y-3">
                    {data.reviewQueue.map((rv) => (
                      <div key={rv.id} className="p-3 rounded-lg bg-surface-container/60 border border-red-500/20">
                        <p className="text-sm text-on-surface font-medium">{rv.username || `#${rv.user_id}`}</p>
                        <p className="text-xs text-on-surface-variant mt-1 line-clamp-2">{rv.title}</p>
                        <p className="text-[10px] text-red-400 mt-1">
                          {rv.confidence != null ? `置信度 ${Math.round(rv.confidence * 100)}% · ` : ''}
                          {(() => { try { return `触发于 ${new Date(rv.created_at).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}`; } catch { return '—'; } })()}
                        </p>
                        <div className="flex gap-2 mt-2">
                          <button onClick={() => handleEvent(rv.id, 'confirm')} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-primary text-on-primary text-xs hover:bg-primary-hover transition-colors">
                            <Check size={11} /> 立即处理
                          </button>
                          <button onClick={() => handleEvent(rv.id, 'ignore')} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-outline text-on-surface-variant text-xs hover:bg-surface-container transition-colors">
                            <X size={11} /> 忽略
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card className="p-5">
                <h3 className="font-semibold text-on-surface mb-3">今日拦截统计</h3>
                <div className="space-y-3">
                  {([['aiContent', '内容违规'], ['rateLimit', '速率超限'], ['behavior', '行为异常'], ['blacklist', '黑名单命中']] as const).map(([k, label]) => (
                    <div key={k}>
                      <div className="flex justify-between text-xs text-on-surface-variant mb-1">
                        <span>{label}</span>
                        <span className="text-on-surface font-medium">{data.stats[k]} 次</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-surface-container-highest overflow-hidden">
                        <div className="h-full rounded-full bg-primary" style={{ width: `${Math.round((data.stats[k] / statMax) * 100)}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          </div>

          <Card className="p-4">
            <div className="flex items-center justify-center gap-2 flex-wrap text-xs text-on-surface-variant">
              {PIPELINE.map((step, i) => (
                <span key={step} className="inline-flex items-center gap-2">
                  <span className="px-2.5 py-1 rounded-full bg-surface-container text-on-surface">{step}</span>
                  {i < PIPELINE.length - 1 && <span className="text-primary">→</span>}
                </span>
              ))}
            </div>
          </Card>
        </div>
      )}
    </AegisShell>
  );
}