'use client';

/**
 * AEGIS 工作台 - 处罚中心
 * 创建处罚：任意用户 × 任意功能组合 × 任意时长；解除处罚；生效处罚列表
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, X, Plus, ShieldAlert } from 'lucide-react';
import { authHeaders } from '../_components/api';
import { PunishTypeBadge, StatusBadge, Spinner, EmptyState, riskLevelText } from '../_components/ui';
import { AEGIS_FEATURES } from '@/lib/aegis/feature-registry';

interface FeatureDef { key: string; name: string; description: string }
const FEATURES: FeatureDef[] = AEGIS_FEATURES.map((f) => ({ key: f.key, name: f.name, description: f.description }));

interface UserHit { id: number; username: string; email: string }

interface Punishment {
  id: number;
  user_id: number;
  username: string | null;
  punishment_type: string;
  features: string[];
  reason: string;
  source: string;
  is_permanent: boolean;
  expires_at: string | null;
  status: string;
  created_at: string;
}

const QUICK_DURATIONS = [
  { label: '30 分钟', minutes: 30 },
  { label: '1 小时', minutes: 60 },
  { label: '6 小时', minutes: 360 },
  { label: '24 小时', minutes: 1440 },
  { label: '3 天', minutes: 4320 },
  { label: '7 天', minutes: 10080 },
  { label: '30 天', minutes: 43200 },
  { label: '永久', permanent: true },
];

const REASON_TEMPLATES = ['刷屏灌水', '发布广告', '违规内容', '恶意攻击', '滥用AI', '盗取资源', '恶意刷奖', '违规交易'];

const TYPE_OPTIONS = [
  { value: 'restrict', label: '限制功能', desc: '禁止使用选中的功能' },
  { value: 'ban', label: '封禁账号', desc: '全功能限制并禁止登录' },
  { value: 'warn', label: '警告', desc: '仅发送警告通知' },
];

export default function AegisPunishmentsPage() {
  // 表单状态
  const [userQuery, setUserQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [target, setTarget] = useState<UserHit | null>(null);
  const [punishType, setPunishType] = useState('restrict');
  const [selectedFeatures, setSelectedFeatures] = useState<string[]>([]);
  const [allFeatures, setAllFeatures] = useState(false);
  const [quickDuration, setQuickDuration] = useState<string | null>('24 小时');
  const [customValue, setCustomValue] = useState('');
  const [customUnit, setCustomUnit] = useState('小时');
  const [reason, setReason] = useState('');
  const [notify, setNotify] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formMsg, setFormMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // 列表状态
  const [list, setList] = useState<Punishment[]>([]);
  const [listLoading, setListLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('active');
  const [typeFilter, setTypeFilter] = useState('');
  const [search, setSearch] = useState('');
  const [revoking, setRevoking] = useState<number | null>(null);

  const loadList = useCallback(async () => {
    setListLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter) params.set('status', statusFilter);
      if (typeFilter) params.set('type', typeFilter);
      if (search.trim()) params.set('search', search.trim());
      const res = await fetch(`/api/admin/aegis/punishments?${params}`, { headers: authHeaders() });
      const json = await res.json();
      if (res.ok && json.success) setList(json.data.items ?? []);
    } finally {
      setListLoading(false);
    }
  }, [statusFilter, typeFilter, search]);

  useEffect(() => { loadList(); }, [loadList]);

  const effectiveFeatures = useMemo(() => {
    if (punishType === 'ban' || allFeatures) return ['*'];
    return selectedFeatures;
  }, [punishType, allFeatures, selectedFeatures]);

  async function searchUser() {
    if (!userQuery.trim()) return;
    setSearching(true);
    setTarget(null);
    try {
      const res = await fetch(`/api/admin/aegis/users?search=${encodeURIComponent(userQuery.trim())}&limit=1`, { headers: authHeaders() });
      const json = await res.json();
      const hit = json?.data?.list?.[0];
      if (hit) setTarget({ id: hit.user_id ?? hit.id, username: hit.username, email: hit.email ?? '' });
      else setFormMsg({ ok: false, text: '未找到该用户' });
    } finally {
      setSearching(false);
    }
  }

  const durationMinutes = useMemo<number | null>(() => {
    if (quickDuration === '永久') return null;
    if (customValue.trim() && Number(customValue) > 0) {
      const v = Number(customValue);
      return customUnit === '天' ? v * 1440 : customUnit === '小时' ? v * 60 : v;
    }
    const hit = QUICK_DURATIONS.find((d) => d.label === quickDuration);
    return hit?.minutes ?? 1440;
  }, [quickDuration, customValue, customUnit]);

  async function submitPunishment() {
    setFormMsg(null);
    if (!target) return setFormMsg({ ok: false, text: '请先选择目标用户' });
    if (punishType === 'restrict' && !allFeatures && selectedFeatures.length === 0)
      return setFormMsg({ ok: false, text: '请至少勾选一个要限制的功能' });
    if (!reason.trim()) return setFormMsg({ ok: false, text: '请填写处罚原因' });

    setSubmitting(true);
    try {
      const res = await fetch('/api/admin/aegis/punishments', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({
          userId: target.id,
          type: punishType,
          features: effectiveFeatures,
          reason: reason.trim(),
          durationMinutes,
          notifyUser: notify,
        }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setFormMsg({ ok: true, text: '处罚已创建并生效' });
        setTarget(null); setUserQuery(''); setSelectedFeatures([]); setAllFeatures(false); setReason(''); setQuickDuration('24 小时'); setCustomValue('');
        loadList();
      } else {
        setFormMsg({ ok: false, text: json.error ?? '创建失败' });
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function revoke(id: number) {
    setRevoking(id);
    try {
      await fetch('/api/admin/aegis/punishments', { method: 'PATCH', headers: authHeaders(), body: JSON.stringify({ id, note: '管理员解除' }) });
      loadList();
    } finally {
      setRevoking(null);
    }
  }

  function toggleFeature(key: string) {
    setSelectedFeatures((prev) => (prev.includes(key) ? prev.filter((f) => f !== key) : [...prev, key]));
  }

  const inputCls = 'w-full bg-surface-container border-none rounded-lg px-3 py-2.5 text-sm text-on-surface placeholder:text-on-surface-variant/50 focus:outline-none focus:ring-2 focus:ring-primary/30';

  return (
    <div className="space-y-6 max-w-6xl">
      {/* 页头 */}
      <div>
        <h1 className="text-xl font-bold text-on-surface">处罚中心</h1>
        <p className="text-sm text-on-surface-variant mt-1">对任意用户施加任意功能、任意时长的处罚</p>
      </div>

      {/* 创建处罚表单 */}
      <div className="bg-surface rounded-xl border border-outline-variant p-5 space-y-5">
        <div className="flex items-center gap-2">
          <ShieldAlert className="w-4 h-4 text-primary" />
          <h2 className="text-sm font-semibold text-on-surface">创建处罚</h2>
        </div>

        {/* 目标用户 */}
        <div>
          <label className="text-xs text-on-surface-variant mb-1.5 block">目标用户（输入用户名或 ID 后搜索）</label>
          <div className="flex gap-2">
            <input className={inputCls} placeholder="用户名或用户 ID" value={userQuery} onChange={(e) => setUserQuery(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && searchUser()} />
            <button onClick={searchUser} disabled={searching} className="px-4 py-2 rounded-lg bg-surface-container text-sm text-on-surface hover:bg-surface-container-high disabled:opacity-50 inline-flex items-center gap-1.5 shrink-0">
              <Search className="w-4 h-4" />{searching ? '搜索中' : '搜索'}
            </button>
          </div>
          {target && (
            <div className="mt-2 inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface-container text-xs text-on-surface">
              <span className="w-5 h-5 rounded-full bg-primary text-[#0f1117] flex items-center justify-center text-[10px] font-bold">{target.username.slice(0, 1)}</span>
              {target.username} · #{target.id}
              <button onClick={() => setTarget(null)}><X className="w-3.5 h-3.5 text-on-surface-variant hover:text-on-surface" /></button>
            </div>
          )}
        </div>

        {/* 处罚类型 */}
        <div>
          <label className="text-xs text-on-surface-variant mb-1.5 block">处罚类型</label>
          <div className="flex flex-wrap gap-2">
            {TYPE_OPTIONS.map((t) => (
              <button key={t.value} onClick={() => setPunishType(t.value)}
                className={`px-4 py-2 rounded-lg text-xs border text-left transition-colors ${punishType === t.value ? 'bg-primary/15 border-primary text-on-surface' : 'bg-surface-container border-transparent text-on-surface-variant hover:bg-surface-container-high'}`}>
                <span className="font-semibold">{t.label}</span>
                <span className="ml-2 opacity-70">{t.desc}</span>
              </button>
            ))}
          </div>
        </div>

        {/* 选择功能 */}
        {punishType !== 'ban' && (
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs text-on-surface-variant">选择要限制的功能（可多选）</label>
              <button onClick={() => setAllFeatures((v) => !v)}
                className={`px-2.5 py-1 rounded-full text-[11px] border transition-colors ${allFeatures ? 'bg-red-500/15 border-red-500 text-red-400' : 'border-outline-variant text-on-surface-variant hover:text-on-surface'}`}>
                全功能限制
              </button>
            </div>
            {!allFeatures ? (
              <div className="flex flex-wrap gap-1.5">
                {FEATURES.map((f) => {
                  const on = selectedFeatures.includes(f.key);
                  return (
                    <button key={f.key} title={f.description} onClick={() => toggleFeature(f.key)}
                      className={`px-3 py-1.5 rounded-full text-xs transition-colors ${on ? 'bg-primary/20 text-amber-300 border border-primary/50' : 'bg-surface-container text-on-surface-variant border border-transparent hover:bg-surface-container-high'}`}>
                      {f.name}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-xs text-red-400">已选择全功能限制：除登录外全部功能禁止（等价于勾选全部 20 项）</p>
            )}
          </div>
        )}

        {/* 处罚时长 */}
        <div>
          <label className="text-xs text-on-surface-variant mb-1.5 block">处罚时长</label>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_DURATIONS.map((d) => (
              <button key={d.label} onClick={() => { setQuickDuration(d.label); setCustomValue(''); }}
                className={`px-3 py-1.5 rounded-full text-xs transition-colors ${quickDuration === d.label && !customValue ? 'bg-primary/20 text-amber-300 border border-primary/50' : 'bg-surface-container text-on-surface-variant border border-transparent hover:bg-surface-container-high'}`}>
                {d.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2 mt-2 text-xs text-on-surface-variant">
            <span>自定义：</span>
            <input type="number" min={1} value={customValue} onChange={(e) => setCustomValue(e.target.value)} placeholder="数值" className="w-24 bg-surface-container border-none rounded-lg px-2.5 py-1.5 text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30" />
            <select value={customUnit} onChange={(e) => setCustomUnit(e.target.value)} className="bg-surface-container border-none rounded-lg px-2.5 py-1.5 text-on-surface focus:outline-none">
              <option value="分钟">分钟</option>
              <option value="小时">小时</option>
              <option value="天">天</option>
            </select>
            <span>（填写后优先于快捷档；留空使用快捷档）</span>
          </div>
        </div>

        {/* 处罚原因 */}
        <div>
          <label className="text-xs text-on-surface-variant mb-1.5 block">处罚原因</label>
          <div className="flex flex-wrap gap-1.5 mb-2">
            {REASON_TEMPLATES.map((t) => (
              <button key={t} onClick={() => setReason(t)}
                className="px-2.5 py-1 rounded-full text-[11px] bg-surface-container text-on-surface-variant hover:bg-surface-container-high hover:text-on-surface transition-colors">
                {t}
              </button>
            ))}
          </div>
          <textarea className={inputCls} rows={2} placeholder="填写处罚原因，将随站内通知发送给用户" value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>

        {/* 底部操作 */}
        <div className="flex items-center justify-between pt-1">
          <label className="inline-flex items-center gap-2 text-xs text-on-surface-variant cursor-pointer">
            <input type="checkbox" checked={notify} onChange={(e) => setNotify(e.target.checked)} className="accent-amber-500" />
            同时发送站内通知
          </label>
          <button onClick={submitPunishment} disabled={submitting}
            className="px-5 py-2.5 rounded-lg bg-red-500 hover:bg-red-600 text-white text-sm font-semibold disabled:opacity-50 inline-flex items-center gap-1.5">
            <Plus className="w-4 h-4" />{submitting ? '执行中…' : '确认执行处罚'}
          </button>
        </div>
        {formMsg && <p className={`text-xs ${formMsg.ok ? 'text-emerald-400' : 'text-red-400'}`}>{formMsg.text}</p>}
      </div>

      {/* 生效中的处罚 */}
      <div className="bg-surface rounded-xl border border-outline-variant p-5">
        <div className="flex flex-wrap items-center gap-2 mb-4">
          <h2 className="text-sm font-semibold text-on-surface mr-auto">处罚记录</h2>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="bg-surface-container border-none rounded-lg px-3 py-2 text-xs text-on-surface focus:outline-none">
            <option value="active">生效中</option>
            <option value="expired">已过期</option>
            <option value="revoked">已解除</option>
            <option value="">全部状态</option>
          </select>
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="bg-surface-container border-none rounded-lg px-3 py-2 text-xs text-on-surface focus:outline-none">
            <option value="">全部类型</option>
            <option value="restrict">限制功能</option>
            <option value="ban">封禁账号</option>
            <option value="warn">警告</option>
          </select>
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="搜索用户名" className="bg-surface-container border-none rounded-lg px-3 py-2 text-xs text-on-surface placeholder:text-on-surface-variant/50 focus:outline-none w-40" />
        </div>

        {listLoading ? (
          <Spinner />
        ) : list.length === 0 ? (
          <EmptyState text="暂无处罚记录" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="text-left text-on-surface-variant border-b border-outline-variant">
                  <th className="py-2.5 pr-3 font-medium">用户</th>
                  <th className="py-2.5 pr-3 font-medium">类型</th>
                  <th className="py-2.5 pr-3 font-medium">被限功能</th>
                  <th className="py-2.5 pr-3 font-medium">时长 / 到期</th>
                  <th className="py-2.5 pr-3 font-medium">来源</th>
                  <th className="py-2.5 pr-3 font-medium">状态</th>
                  <th className="py-2.5 font-medium text-right">操作</th>
                </tr>
              </thead>
              <tbody>
                {list.map((p) => (
                  <tr key={p.id} className="border-b border-outline-variant/50 hover:bg-surface-container/50">
                    <td className="py-3 pr-3 text-on-surface">{p.username ?? `#${p.user_id}`}</td>
                    <td className="py-3 pr-3"><PunishTypeBadge type={p.punishment_type} /></td>
                    <td className="py-3 pr-3">
                      <span className="inline-flex flex-wrap gap-1">
                        {p.features.includes('*') ? (
                          <span className="px-2 py-0.5 rounded-full bg-red-500/15 text-red-400 text-[10px]">全功能</span>
                        ) : p.features.slice(0, 4).map((f) => (
                          <span key={f} className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-400 text-[10px]">
                            {FEATURES.find((x) => x.key === f)?.name ?? f}
                          </span>
                        ))}
                        {p.features.length > 4 && !p.features.includes('*') && <span className="text-[10px] text-on-surface-variant">+{p.features.length - 4}</span>}
                      </span>
                    </td>
                    <td className="py-3 pr-3 text-on-surface-variant">
                      {p.is_permanent ? '永久' : p.expires_at ? new Date(p.expires_at).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—'}
                    </td>
                    <td className="py-3 pr-3">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] ${p.source === 'auto' ? 'bg-orange-500/15 text-orange-400' : 'bg-surface-container text-on-surface-variant'}`}>
                        {p.source === 'auto' ? '自动判罚' : '手动'}
                      </span>
                    </td>
                    <td className="py-3 pr-3"><StatusBadge status={p.status} /></td>
                    <td className="py-3 text-right">
                      {p.status === 'active' && (
                        <button onClick={() => revoke(p.id)} disabled={revoking === p.id}
                          className="px-3 py-1.5 rounded-lg bg-surface-container text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high disabled:opacity-50">
                          {revoking === p.id ? '解除中…' : '解除'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
