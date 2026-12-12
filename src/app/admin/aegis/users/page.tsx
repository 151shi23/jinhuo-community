'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Users, Gavel, ShieldOff, Search } from 'lucide-react';
import AegisShell from '../_components/Shell';
import { aegisFetch } from '../_components/api';
import { Card, RiskLevelBadge, RiskScoreRing, riskLevelKey, riskLevelText, Spinner, EmptyState, ErrorState } from '../_components/ui';

interface RiskUser {
  user_id: number;
  username: string;
  risk_score: number;
  reputation_score: number | null;
  stats: Record<string, unknown> | null;
  registered_at: string | null;
  punishment_count: number;
  event_count: number;
}

const DIMS = [
  ['post_rate', '发帖频率'],
  ['comment_rate', '评论频率'],
  ['link_ratio', '链接比例'],
  ['duplicate', '重复内容'],
  ['active_anomaly', '时段异常'],
] as const;

function dimValue(stats: Record<string, unknown> | null, key: string): number {
  const v = stats?.[key];
  return typeof v === 'number' ? Math.max(0, Math.min(100, Math.round(v))) : 8;
}

export default function AegisUsersPage() {
  const [users, setUsers] = useState<RiskUser[] | null>(null);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [level, setLevel] = useState('');

  const load = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (q.trim()) params.set('search', q.trim());
      if (level) params.set('level', level);
      const data = await aegisFetch<{ list: RiskUser[] }>(`/api/admin/aegis/users?${params.toString()}`);
      setUsers(data.list || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败');
      setUsers([]);
    }
  }, [q, level]);

  // 搜索输入 300ms 防抖，避免每敲一个字母就请求一次
  useEffect(() => {
    const t = setTimeout(load, 300);
    return () => clearTimeout(t);
  }, [load]);

  const banToBlacklist = async (userId: number, username: string) => {
    if (!confirm(`将用户 ${username} 加入黑名单？将拦截其全部风控覆盖操作`)) return;
    try {
      await aegisFetch('/api/admin/aegis/blacklist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ listType: 'blacklist', targetType: 'user', targetValue: String(userId), reason: '管理员手动加入黑名单', scope: '*', isPermanent: true }),
      });
      alert('已加入黑名单');
    } catch (e) {
      alert(e instanceof Error ? e.message : '操作失败');
    }
  };

  return (
    <AegisShell>
      <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-on-surface">风险用户</h1>
          <p className="text-sm text-on-surface-variant mt-1">按风险分排序的用户画像，风险分 0-100，每天 -2 衰减，贡献行为可加分</p>
        </div>
        <div className="flex gap-2">
          <div className="relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜索用户名/ID" className="w-44 pl-9 pr-3 py-2 text-sm rounded-lg bg-surface-container border-none text-on-surface placeholder:text-on-surface-variant/50 focus:outline-none focus:ring-2 focus:ring-primary/30" />
          </div>
          <select value={level} onChange={(e) => setLevel(e.target.value)} className="px-3 py-2 text-sm rounded-lg bg-surface-container border-none text-on-surface focus:outline-none">
            <option value="">全部等级</option>
            <option value="high">高危（≥60）</option>
            <option value="medium">中危（30-59）</option>
            <option value="low">低危（10-29）</option>
          </select>
        </div>
      </div>

      {users === null ? (
        <Spinner text="加载风险用户中" />
      ) : error ? (
        <ErrorState text={error} />
      ) : users.length === 0 ? (
        <EmptyState text="暂无风险用户，社区一切正常" />
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {users.map((u) => {
            const key = riskLevelKey(u.risk_score);
            const stats = u.stats || {};
            const posts = Number(stats.posts_count ?? 0);
            return (
              <Card key={u.user_id} className="p-5">
                <div className="flex items-center gap-4">
                  <RiskScoreRing score={u.risk_score} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-on-surface truncate">{u.username || `用户 #${u.user_id}`}</span>
                      <RiskLevelBadge level={key} />
                      {u.punishment_count > 0 && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs bg-primary/10 text-primary">
                          <Gavel size={11} /> {u.punishment_count} 个生效处罚
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-on-surface-variant mt-1">
                      ID #{u.user_id} · 信誉分 {u.reputation_score ?? '—'} · 累计事件 {u.event_count} 次 · 发帖 {posts}
                      {u.registered_at ? ` · 注册于 ${String(u.registered_at).slice(0, 10)}` : ''}
                    </p>
                  </div>
                </div>

                <div className="mt-4 grid grid-cols-5 gap-3">
                  {DIMS.map(([k, label]) => {
                    const v = dimValue(stats, k);
                    return (
                      <div key={k}>
                        <div className="h-1.5 rounded-full bg-surface-container-highest overflow-hidden">
                          <div className={`h-full rounded-full ${v >= 60 ? 'bg-red-400' : v >= 35 ? 'bg-amber-400' : 'bg-emerald-400'}`} style={{ width: `${v}%` }} />
                        </div>
                        <p className="text-[10px] text-on-surface-variant mt-1 text-center">{label}</p>
                      </div>
                    );
                  })}
                </div>

                <div className="mt-4 flex gap-2">
                  <Link href={`/admin/aegis/punishments?user_id=${u.user_id}&username=${encodeURIComponent(u.username || `用户${u.user_id}`)}`} className="flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-lg bg-primary text-on-primary text-sm font-medium hover:bg-primary-hover transition-colors">
                    <Gavel size={14} /> 快捷处罚
                  </Link>
                  <button onClick={() => banToBlacklist(u.user_id, u.username || `用户${u.user_id}`)} className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-outline text-on-surface-variant text-sm hover:bg-surface-container hover:text-on-surface transition-colors">
                    <ShieldOff size={14} /> 黑名单
                  </button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Card className="mt-6 p-4 flex items-center gap-3 text-xs text-on-surface-variant">
        <Users size={16} className="text-primary shrink-0" />
        风险分恢复规则：每天自动衰减 2 分；正常发帖/评论等贡献行为每次 +1 分；处罚到期自动解除（惰性过期），历史处罚不影响账号权重。
      </Card>
    </AegisShell>
  );
}
