'use client';

import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import AegisShell from '../_components/Shell';
import { aegisFetch } from '../_components/api';
import { Card, Spinner, EmptyState, ErrorState } from '../_components/ui';

interface BlacklistEntry {
  id: number;
  list_type: string;
  target_type: string;
  target_value: string;
  reason: string | null;
  scope: string | null;
  expires_at: string | null;
  created_at: string | null;
  created_by: number | null;
}

const TYPE_NAMES: Record<string, string> = { user: '用户', ip: 'IP', device: '设备' };

export default function AegisBlacklistPage() {
  const [tab, setTab] = useState<'blacklist' | 'whitelist'>('blacklist');
  const [entries, setEntries] = useState<BlacklistEntry[] | null>(null);
  const [error, setError] = useState('');
  const [showAdd, setShowAdd] = useState(false);
  const [form, setForm] = useState({ target_type: 'user', target_value: '', reason: '', scope: 'all', duration: 'permanent' });

  const load = useCallback(async () => {
    try {
      const data = await aegisFetch<{ list: BlacklistEntry[] }>(`/api/admin/aegis/blacklist?listType=${tab}`);
      setEntries(data.list || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : '加载失败');
      setEntries([]);
    }
  }, [tab]);

  useEffect(() => {
    load();
  }, [load]);

  const add = async () => {
    if (!form.target_value.trim()) return alert('请填写目标值');
    try {
      await aegisFetch('/api/admin/aegis/blacklist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          listType: tab,
          targetType: form.target_type,
          targetValue: form.target_value.trim(),
          reason: form.reason || `管理员手动加入${tab === 'whitelist' ? '白名单' : '黑名单'}`,
          scope: form.scope === 'all' ? '*' : form.scope,
          isPermanent: form.duration === 'permanent',
          durationHours: form.duration === 'permanent' ? 0 : 720,
        }),
      });
      setShowAdd(false);
      setForm({ target_type: 'user', target_value: '', reason: '', scope: 'all', duration: 'permanent' });
      load();
    } catch (e) {
      alert(e instanceof Error ? e.message : '添加失败');
    }
  };

  const remove = async (id: number) => {
    if (!confirm('确认移除该条目？')) return;
    try {
      await aegisFetch(`/api/admin/aegis/blacklist?id=${id}`, { method: 'DELETE' });
      load();
    } catch (e) {
      alert(e instanceof Error ? e.message : '移除失败');
    }
  };

  return (
    <AegisShell>
      <div className="flex flex-wrap items-end justify-between gap-3 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-on-surface">黑白名单</h1>
          <p className="text-sm text-on-surface-variant mt-1">黑名单条目在进入引擎时直接拦截，白名单条目跳过全部风控检测</p>
        </div>
        <button onClick={() => setShowAdd(true)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-on-primary text-sm font-medium hover:bg-primary-hover transition-colors">
          <Plus size={15} /> 添加条目
        </button>
      </div>

      <div className="inline-flex p-1 rounded-full bg-surface-container mb-4">
        {(['blacklist', 'whitelist'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={`px-5 py-1.5 rounded-full text-sm transition-colors ${tab === t ? 'bg-primary text-on-primary font-medium' : 'text-on-surface-variant hover:text-on-surface'}`}>
            {t === 'blacklist' ? '黑名单' : '白名单'}
          </button>
        ))}
      </div>

      {entries === null ? (
        <Spinner />
      ) : error ? (
        <ErrorState text={error} />
      ) : entries.length === 0 ? (
        <EmptyState text={tab === 'blacklist' ? '黑名单为空' : '白名单为空'} />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-xs text-on-surface-variant border-b border-outline">
                <th className="px-4 py-3 font-medium">类型</th>
                <th className="px-4 py-3 font-medium">目标值</th>
                <th className="px-4 py-3 font-medium">原因</th>
                <th className="px-4 py-3 font-medium">范围</th>
                <th className="px-4 py-3 font-medium">添加时间</th>
                <th className="px-4 py-3 font-medium">状态</th>
                <th className="px-4 py-3 font-medium text-right">操作</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((en) => {
                const permanent = !en.expires_at;
                return (
                  <tr key={en.id} className="border-b border-outline/60 hover:bg-surface-container/50 transition-colors">
                    <td className="px-4 py-3">
                      <span className="px-2 py-0.5 rounded-full text-xs bg-surface-container-highest text-on-surface-variant">{TYPE_NAMES[en.target_type] || en.target_type}</span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-on-surface max-w-[200px] truncate">{en.target_value}</td>
                    <td className="px-4 py-3 text-on-surface-variant text-xs max-w-[220px] truncate">{en.reason || '—'}</td>
                    <td className="px-4 py-3 text-xs text-on-surface-variant">{en.scope === 'all' ? '全站' : en.scope || '全站'}</td>
                    <td className="px-4 py-3 text-xs text-on-surface-variant">{en.created_at ? new Date(en.created_at).toLocaleDateString('zh-CN') : '—'}</td>
                    <td className="px-4 py-3">
                      {permanent ? <span className="px-2 py-0.5 rounded-full text-xs bg-red-500/10 text-red-400">永久</span> : <span className="px-2 py-0.5 rounded-full text-xs bg-amber-500/10 text-amber-400">至 {en.expires_at?.slice(0, 10)}</span>}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => remove(en.id)} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs text-red-400 hover:bg-red-500/10 transition-colors">
                        <Trash2 size={12} /> 移除
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Card>
      )}

      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={() => setShowAdd(false)}>
          <Card className="w-full max-w-md p-6 bg-surface-container-high" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-on-surface">添加{tab === 'blacklist' ? '黑名单' : '白名单'}条目</h3>
              <button onClick={() => setShowAdd(false)} className="text-on-surface-variant hover:text-on-surface"><X size={18} /></button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="text-xs text-on-surface-variant mb-1.5 block">类型</label>
                <div className="flex gap-2">
                  {(['user', 'ip', 'device'] as const).map((t) => (
                    <button key={t} onClick={() => setForm({ ...form, target_type: t })} className={`flex-1 py-2 rounded-lg text-sm transition-colors ${form.target_type === t ? 'bg-primary text-on-primary font-medium' : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-highest'}`}>
                      {TYPE_NAMES[t]}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="text-xs text-on-surface-variant mb-1.5 block">目标值（用户ID / IP地址 / 设备指纹）</label>
                <input value={form.target_value} onChange={(e) => setForm({ ...form, target_value: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-surface-container border-none text-sm text-on-surface focus:outline-none focus:ring-2 focus:ring-primary/30" />
              </div>
              <div>
                <label className="text-xs text-on-surface-variant mb-1.5 block">生效范围</label>
                <select value={form.scope} onChange={(e) => setForm({ ...form, scope: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-surface-container border-none text-sm text-on-surface focus:outline-none">
                  <option value="all">全站</option>
                  <option value="post">仅发帖</option>
                  <option value="login">仅登录</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-on-surface-variant mb-1.5 block">时长</label>
                <div className="flex gap-2 flex-wrap">
                  {['1d', '7d', '30d', 'permanent'].map((d) => (
                    <button key={d} onClick={() => setForm({ ...form, duration: d })} className={`px-3 py-1.5 rounded-full text-xs transition-colors ${form.duration === d ? 'bg-primary text-on-primary font-medium' : 'bg-surface-container text-on-surface-variant hover:bg-surface-container-highest'}`}>
                      {{ '1d': '1天', '7d': '7天', '30d': '30天', permanent: '永久' }[d]}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="text-xs text-on-surface-variant mb-1.5 block">原因</label>
                <input value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="如：脚本刷帖封禁" className="w-full px-3 py-2 rounded-lg bg-surface-container border-none text-sm text-on-surface placeholder:text-on-surface-variant/50 focus:outline-none focus:ring-2 focus:ring-primary/30" />
              </div>
              <div className="flex gap-2 pt-2">
                <button onClick={add} className="flex-1 py-2.5 rounded-lg bg-primary text-on-primary text-sm font-medium hover:bg-primary-hover transition-colors">确认添加</button>
                <button onClick={() => setShowAdd(false)} className="px-4 py-2.5 rounded-lg border border-outline text-on-surface-variant text-sm hover:bg-surface-container transition-colors">取消</button>
              </div>
            </div>
          </Card>
        </div>
      )}
    </AegisShell>
  );
}
