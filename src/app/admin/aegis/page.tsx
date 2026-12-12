'use client';

/**
 * AEGIS 工作台 - 仪表盘
 */
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertTriangle, Gavel, Users, ShieldOff, ArrowRight } from 'lucide-react';
import { authHeaders } from './_components/api';
import { StatCard, RiskLevelBadge, riskLevelText } from './_components/ui';

interface DashData {
  kpi: {
    eventsToday: number;
    activePunishments: number;
    autoPunishments: number;
    highRiskUsers: number;
    blockedToday: number;
    blockedRate: number;
  };
  levelDistribution: { risk_level: string; c: number }[];
  trend: { day: string; events: number; blocked: number }[];
  recentEvents: { id: number; title: string; risk_level: string; username: string | null; created_at: string }[];
  expiringPunishments: { id: number; user_id: number; username: string | null; features: string[]; expires_at: string; starts_at: string }[];
  autoPunishEnabled: boolean;
  autoEngineEnabled: boolean;
}

const LEVEL_COLORS: Record<string, string> = {
  low: 'bg-emerald-500',
  medium: 'bg-amber-500',
  high: 'bg-orange-500',
  critical: 'bg-red-500',
};

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const m = Math.floor(diff / 60000);
  if (m < 1) return '刚刚';
  if (m < 60) return `${m} 分钟前`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} 小时前`;
  return `${Math.floor(h / 24)} 天前`;
}

function remainText(iso: string): string {
  const diff = new Date(iso).getTime() - Date.now();
  if (diff <= 0) return '即将到期';
  const m = Math.floor(diff / 60000);
  if (m < 60) return `剩 ${m} 分钟`;
  const h = Math.floor(m / 60);
  if (h < 24) return `剩 ${h} 小时`;
  return `剩 ${Math.floor(h / 24)} 天 ${h % 24} 小时`;
}

export default function AegisDashboardPage() {
  const [data, setData] = useState<DashData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch('/api/admin/aegis/dashboard', { headers: authHeaders() });
        const json = await res.json();
        if (res.ok && json.success) setData(json.data);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-on-surface-variant text-sm">
        <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin mr-2" />
        加载中…
      </div>
    );
  }

  const kpi = data?.kpi ?? { eventsToday: 0, activePunishments: 0, autoPunishments: 0, highRiskUsers: 0, blockedToday: 0, blockedRate: 0 };
  const dist = data?.levelDistribution ?? [];
  const distMap = Object.fromEntries(dist.map((d) => [d.risk_level, d.c]));
  const trend = data?.trend ?? [];
  const maxTrend = Math.max(1, ...trend.map((t) => t.events));
  const engineOn = (data?.autoEngineEnabled ?? false) && (data?.autoPunishEnabled ?? false);
  const yEvents = trend.length >= 2 ? trend[trend.length - 2].events : null;
  const eventDiff = yEvents === null ? null : kpi.eventsToday - yEvents;

  return (
    <div className="space-y-6 max-w-6xl">
      {/* 页头 */}
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-on-surface">安全总览</h1>
          <p className="text-sm text-on-surface-variant mt-1">风控引擎运行状态与今日安全态势</p>
        </div>
        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs bg-surface border border-outline-variant text-on-surface-variant">
          <span className={`w-2 h-2 rounded-full ${engineOn ? 'bg-emerald-500 animate-pulse' : 'bg-zinc-500'}`} />
          {engineOn ? '引擎运行中' : '引擎已停用'}
        </span>
      </div>

      {/* KPI */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard icon={AlertTriangle} iconClass="bg-red-500/15 text-red-400" label="今日风险事件" value={kpi.eventsToday} hint={eventDiff === null ? '较昨日 —' : `较昨日 ${eventDiff >= 0 ? '↑' : '↓'}${Math.abs(eventDiff)}`} />
        <StatCard icon={Gavel} iconClass="bg-amber-500/15 text-amber-400" label="活跃处罚" value={kpi.activePunishments} hint={`自动判罚 ${kpi.autoPunishments} 个`} />
        <StatCard icon={Users} iconClass="bg-orange-500/15 text-orange-400" label="高风险用户" value={kpi.highRiskUsers} hint="风险分 ≥ 60" />
        <StatCard icon={ShieldOff} iconClass="bg-emerald-500/15 text-emerald-400" label="今日拦截操作" value={kpi.blockedToday} hint={`拦截率 ${kpi.blockedRate}%`} />
      </div>

      {/* 中部：趋势 + 等级分布 */}
      <div className="grid lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-surface rounded-xl border border-outline-variant p-5">
          <h2 className="text-sm font-semibold text-on-surface mb-4">近 7 日风险趋势</h2>
          {trend.length === 0 ? (
            <p className="text-xs text-on-surface-variant py-8 text-center">暂无趋势数据</p>
          ) : (
            <div>
              <div className="flex items-end gap-3 h-40">
                {trend.map((t) => (
                  <div key={t.day} className="flex-1 flex flex-col items-center gap-1">
                    <div className="w-full flex items-end justify-center gap-1 h-32">
                      <div className="w-1/3 bg-amber-500/70 rounded-t" style={{ height: `${(t.events / maxTrend) * 100}%` }} title={`事件 ${t.events}`} />
                      <div className="w-1/3 bg-red-500/70 rounded-t" style={{ height: `${(t.blocked / maxTrend) * 100}%` }} title={`拦截 ${t.blocked}`} />
                    </div>
                    <span className="text-[10px] text-on-surface-variant">{t.day}</span>
                  </div>
                ))}
              </div>
              <div className="flex items-center gap-4 mt-3 text-xs text-on-surface-variant">
                <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded bg-amber-500/70" />风险事件</span>
                <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded bg-red-500/70" />自动拦截</span>
              </div>
            </div>
          )}
        </div>

        <div className="bg-surface rounded-xl border border-outline-variant p-5">
          <h2 className="text-sm font-semibold text-on-surface mb-4">风险等级分布（7 日）</h2>
          <div className="space-y-4">
            {['low', 'medium', 'high', 'critical'].map((lv) => {
              const c = Number(distMap[lv] ?? 0);
              const total = Math.max(1, dist.reduce((s, d) => s + Number(d.c), 0));
              return (
                <div key={lv}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-on-surface-variant">{riskLevelText(lv)}</span>
                    <span className="text-on-surface font-semibold">{c}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-surface-container overflow-hidden">
                    <div className={`h-full rounded-full ${LEVEL_COLORS[lv]}`} style={{ width: `${(c / total) * 100}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 下部：最新事件 + 即将到期 */}
      <div className="grid lg:grid-cols-2 gap-4">
        <div className="bg-surface rounded-xl border border-outline-variant p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-on-surface">最新风险事件</h2>
            <Link href="/admin/aegis/events" className="text-xs text-primary hover:underline inline-flex items-center gap-0.5">
              查看全部 <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          {(data?.recentEvents ?? []).length === 0 ? (
            <p className="text-xs text-on-surface-variant py-6 text-center">暂无事件</p>
          ) : (
            <ul className="space-y-3">
              {data?.recentEvents.map((e) => (
                <li key={e.id} className="flex items-start gap-2.5">
                  <span className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${LEVEL_COLORS[e.risk_level] ?? 'bg-gray-500'}`} />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-on-surface truncate">{e.title}</p>
                    <p className="text-[11px] text-on-surface-variant mt-0.5">
                      {e.username ? `用户 ${e.username} · ` : ''}{timeAgo(e.created_at)}
                    </p>
                  </div>
                  <RiskLevelBadge level={e.risk_level} />
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-surface rounded-xl border border-outline-variant p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-on-surface">即将到期的处罚</h2>
            <Link href="/admin/aegis/punishments" className="text-xs text-primary hover:underline inline-flex items-center gap-0.5">
              处罚中心 <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
          {(data?.expiringPunishments ?? []).length === 0 ? (
            <p className="text-xs text-on-surface-variant py-6 text-center">暂无即将到期的处罚</p>
          ) : (
            <ul className="space-y-3.5">
              {data?.expiringPunishments.map((p) => (
                <li key={p.id}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-on-surface">
                      {p.username ?? `用户 #${p.user_id}`}
                      <span className="ml-2 inline-flex gap-1">
                        {(p.features ?? []).slice(0, 3).map((f) => (
                          <span key={f} className="px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-400 text-[10px]">{f}</span>
                        ))}
                      </span>
                    </span>
                    <span className="text-on-surface-variant">{remainText(p.expires_at)}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-surface-container overflow-hidden">
                    <div
                      className="h-full rounded-full bg-primary"
                      style={{
                        width: `${(() => {
                          const s = new Date(p.starts_at).getTime();
                          const e = new Date(p.expires_at).getTime();
                          if (!Number.isFinite(s) || !Number.isFinite(e) || e <= s) return 100;
                          return Math.min(100, Math.max(2, Math.round(((Date.now() - s) / (e - s)) * 100)));
                        })()}%`,
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* 系统健康条 */}
      <div className="bg-surface rounded-xl border border-outline-variant p-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-on-surface-variant">
        <span className="font-semibold text-on-surface">系统健康</span>
        <span className="inline-flex items-center gap-1.5"><span className="w-2 h-2 rounded-full bg-emerald-500" />API 正常</span>
        <span className="inline-flex items-center gap-1.5">
          <span className={`w-2 h-2 rounded-full ${data?.autoPunishEnabled ? 'bg-emerald-500' : 'bg-zinc-500'}`} />
          自动判罚 {data?.autoPunishEnabled ? '已开启' : '已关闭'}
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className={`w-2 h-2 rounded-full ${engineOn ? 'bg-emerald-500' : 'bg-zinc-500'}`} />
          处罚引擎 {engineOn ? '运行中' : '已停用'}
        </span>
        <Link href="/admin/aegis/system" className="ml-auto text-primary hover:underline">详情 →</Link>
      </div>
    </div>
  );
}
