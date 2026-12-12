'use client';

import { useCallback, useEffect, useState } from 'react';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import { getAuthToken, getAuthUser } from '@/lib/auth-fetch';
import { categoryLabel, gameStatusLabel } from '@/lib/games/constants';
import GameCover from '@/components/games/GameCover';

interface AdminGame {
  id: number;
  slug: string;
  name: string;
  description: string;
  category: string;
  cover_url: string;
  version: string;
  status: string;
  developer_id: number;
  developer_name: string;
  file_size: number;
  price_coins: number;
  play_count: number;
  created_at: string;
  review_note: string;
}

interface ScanIssue {
  rule: string;
  file: string;
  detail: string;
  line?: number;
  level?: string;
}

interface ScanReport {
  passed: boolean;
  verdict?: string;
  issues: ScanIssue[];
  stats: {
    fileCount: number;
    totalUncompressedSize: number;
    entryFile: string | null;
    scannedTextFiles: number;
  };
}

interface GameVersionRow {
  id: number;
  version: string;
  file_size: number;
  scan_verdict: string;
  scan_report: ScanReport | null;
  status: string;
  review_note: string;
  created_at: string;
}

interface AcFlag {
  id: number;
  userId: number;
  username: string;
  gameName: string;
  gameSlug: string;
  ruleCode: string;
  severity: string;
  action: string;
  detail: Record<string, unknown>;
  createdAt: string;
}

interface AdminGameDetail extends AdminGame {
  scan_report: ScanReport | null;
  file_key: string;
}

const REJECT_PRESETS = [
  '包内检测到危险代码，请移除外域请求/eval 等代码后重新导出',
  '缺少入口文件 index.html，请检查 GDevelop 导出设置',
  '游戏内容不符合社区规范',
  '游戏无法正常运行（黑屏/卡死/加载失败）',
  '涉嫌搬运他人作品，请提交自制游戏',
];

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${bytes} B`;
}

export default function AdminGamesPage() {
  const [games, setGames] = useState<AdminGame[]>([]);
  const [stats, setStats] = useState<Record<string, number>>({});
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [noPerm, setNoPerm] = useState(false);
  const [statusFilter, setStatusFilter] = useState('pending');
  const [search, setSearch] = useState('');
  const [detail, setDetail] = useState<AdminGameDetail | null>(null);
  const [rejectTarget, setRejectTarget] = useState<AdminGame | null>(null);
  const [rejectNote, setRejectNote] = useState('');
  const [acting, setActing] = useState(false);
  const [toast, setToast] = useState('');
  const [versions, setVersions] = useState<GameVersionRow[]>([]);
  const [acShadow, setAcShadow] = useState<boolean | null>(null);
  const [acStats, setAcStats] = useState<Record<string, number>>({});
  const [acFlags, setAcFlags] = useState<AcFlag[]>([]);
  const [acOpen, setAcOpen] = useState(false);
  const [acBusy, setAcBusy] = useState(false);
  const [acPhysics, setAcPhysics] = useState<Record<string, number> | null>(null);
  const [acOverrides, setAcOverrides] = useState<Array<{ slug: string; physics: Record<string, number> }>>([]);
  const [phForm, setPhForm] = useState({ slug: '', maxScorePerSec: '1000', maxScorePerGame: '10000000', maxDurationSec: '86400' });
  const [phBusy, setPhBusy] = useState(false);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2500);
  };

  const loadAnticheat = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/games/anticheat', {
        headers: { Authorization: `Bearer ${getAuthToken() || ''}` },
      });
      if (!res.ok) return;
      const json = await res.json();
      if (json.success) {
        setAcShadow(Boolean(json.data?.shadowMode));
        setAcStats(json.data?.stats || {});
        setAcFlags(json.data?.flags || []);
        setAcPhysics(json.data?.physics || null);
        setAcOverrides(json.data?.physicsOverrides || []);
      }
    } catch {
      // 反作弊面板加载失败不打断主列表
    }
  }, []);

  const toggleShadow = async () => {
    if (acShadow === null || acBusy) return;
    setAcBusy(true);
    try {
      const res = await fetch('/api/admin/games/anticheat', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getAuthToken() || ''}` },
        body: JSON.stringify({ shadowMode: !acShadow }),
      });
      const json = await res.json();
      if (json.success) {
        setAcShadow(Boolean(json.data?.shadowMode));
        showToast(json.data?.message || '已切换');
      } else {
        showToast(json.error || '切换失败');
      }
    } catch {
      showToast('网络错误');
    } finally {
      setAcBusy(false);
    }
  };

  useEffect(() => {
    loadAnticheat();
  }, [loadAnticheat]);

  /** 保存/更新某游戏的物理参数覆盖 */
  const savePhysics = async () => {
    if (phBusy) return;
    const maxScorePerSec = parseInt(phForm.maxScorePerSec, 10);
    const maxScorePerGame = parseInt(phForm.maxScorePerGame, 10);
    const maxDurationSec = parseInt(phForm.maxDurationSec, 10);
    if ([maxScorePerSec, maxScorePerGame, maxDurationSec].some((n) => !Number.isInteger(n) || n <= 0)) {
      showToast('物理参数必须为正整数');
      return;
    }
    setPhBusy(true);
    try {
      const res = await fetch('/api/admin/games/anticheat', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getAuthToken() || ''}` },
        body: JSON.stringify({ physics: { slug: phForm.slug.trim(), maxScorePerSec, maxScorePerGame, maxDurationSec } }),
      });
      const json = await res.json();
      if (json.success) {
        showToast(json.data?.message || '物理参数已更新');
        await loadAnticheat();
      } else {
        showToast(json.error || '保存失败');
      }
    } catch {
      showToast('网络错误');
    } finally {
      setPhBusy(false);
    }
  };

  /** 删除某游戏的物理参数覆盖，恢复默认 */
  const removePhysics = async (slug: string) => {
    if (phBusy) return;
    setPhBusy(true);
    try {
      const res = await fetch('/api/admin/games/anticheat', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getAuthToken() || ''}` },
        body: JSON.stringify({ physicsRemove: slug }),
      });
      const json = await res.json();
      if (json.success) {
        showToast(json.data?.message || '已恢复默认');
        await loadAnticheat();
      } else {
        showToast(json.error || '删除失败');
      }
    } catch {
      showToast('网络错误');
    } finally {
      setPhBusy(false);
    }
  };

  const load = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setNoPerm(true);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const params = new URLSearchParams({ pageSize: '50' });
      if (statusFilter) params.set('status', statusFilter);
      if (search.trim()) params.set('search', search.trim());
      const res = await fetch(`/api/admin/games?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401 || res.status === 403) {
        setNoPerm(true);
        return;
      }
      const json = await res.json();
      if (json.success) {
        setGames(json.data?.list || []);
        setStats(json.data?.stats || {});
        setTotal(json.data?.total || 0);
      }
    } catch (e) {
      console.error('加载审核列表失败', e);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, search]);

  useEffect(() => {
    load();
  }, [load]);

  const openDetail = async (id: number) => {
    try {
      const res = await fetch(`/api/admin/games/${id}`, {
        headers: { Authorization: `Bearer ${getAuthToken() || ''}` },
      });
      const json = await res.json();
      if (json.success) {
        setDetail(json.data.game);
        loadVersions(id);
      } else {
        showToast(json.error || '加载详情失败');
      }
    } catch {
      showToast('网络错误');
    }
  };

  const review = async (id: number, action: 'approve' | 'reject', note = '') => {
    setActing(true);
    try {
      const res = await fetch(`/api/admin/games/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getAuthToken() || ''}` },
        body: JSON.stringify({ action, note }),
      });
      const json = await res.json();
      if (json.success) {
        showToast(json.data?.message || '操作成功');
        setRejectTarget(null);
        setRejectNote('');
        setDetail(null);
        load();
      } else {
        showToast(json.error || '操作失败');
      }
    } catch {
      showToast('网络错误');
    } finally {
      setActing(false);
    }
  };

  const loadVersions = async (id: number) => {
    try {
      const res = await fetch(`/api/admin/games/${id}/versions`, {
        headers: { Authorization: `Bearer ${getAuthToken() || ''}` },
      });
      const json = await res.json();
      if (json.success) {
        setVersions(json.data?.list || []);
      } else {
        showToast(json.error || '加载版本失败');
      }
    } catch {
      showToast('网络错误');
    }
  };

  const rollback = async (id: number, versionId: number) => {
    setActing(true);
    try {
      const res = await fetch(`/api/admin/games/${id}/versions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getAuthToken() || ''}` },
        body: JSON.stringify({ action: 'rollback', versionId }),
      });
      const json = await res.json();
      if (json.success) {
        showToast(json.data?.message || '回滚成功');
        await loadVersions(id);
        load();
      } else {
        showToast(json.error || '回滚失败');
      }
    } catch {
      showToast('网络错误');
    } finally {
      setActing(false);
    }
  };

  const verdictBadge = (v: string) => {
    if (v === 'passed') return <span className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-500/15 text-emerald-400">通过</span>;
    if (v === 'warning') return <span className="px-1.5 py-0.5 rounded text-[10px] bg-amber-500/15 text-amber-400">警告</span>;
    return <span className="px-1.5 py-0.5 rounded text-[10px] bg-red-500/15 text-red-400">拒绝</span>;
  };

  const statCards = [
    { key: 'pending', label: '待审核', value: stats.pending || 0, accent: 'text-[#f59e0b]' },
    { key: 'online', label: '已上架', value: stats.online || 0, accent: 'text-emerald-400' },
    { key: 'rejected', label: '未通过', value: stats.rejected || 0, accent: 'text-red-400' },
    { key: 'total', label: '全部提交', value: Object.values(stats).reduce((a, b) => a + b, 0), accent: 'text-[#e5e7eb]' },
  ];

  if (noPerm) {
    return (
      <ResponsiveLayout title="游戏审核">
        <div className="min-h-screen bg-[#0f1117] text-[#e5e7eb] flex flex-col items-center justify-center gap-3">
          <p className="text-[#6b7280]">仅管理员可以访问游戏审核后台</p>
          <button
            onClick={() => { if (!getAuthUser()) window.location.href = '/login'; }}
            className="px-4 py-2 rounded-lg bg-[#181b22] border border-[#23272f] text-sm hover:border-[#f59e0b]/40 transition-colors"
          >
            {getAuthUser() ? '返回首页' : '去登录'}
          </button>
        </div>
      </ResponsiveLayout>
    );
  }

  return (
    <ResponsiveLayout title="游戏审核">
      <div className="min-h-screen bg-[#0f1117] text-[#e5e7eb] pb-20 lg:pb-0">
        {/* Header */}
        <div className="border-b border-[#23272f]">
          <div className="max-w-5xl mx-auto px-4 py-6">
            <h1 className="text-2xl font-bold text-[#f9fafb] mb-1">游戏审核</h1>
            <p className="text-sm text-[#6b7280]">工坊提交作品的安检报告与人工审核</p>
          </div>
        </div>

        <div className="max-w-5xl mx-auto px-4 py-5">
          {/* 统计卡 */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
            {statCards.map((s) => (
              <div key={s.key} className="bg-[#181b22] border border-[#23272f] rounded-xl p-4">
                <p className={`text-2xl font-bold ${s.accent}`}>{s.value}</p>
                <p className="mt-0.5 text-xs text-[#6b7280]">{s.label}</p>
              </div>
            ))}
          </div>

          {/* 反作弊工作台：影子模式开关 + 命中标记观察 */}
          <div className="bg-[#181b22] border border-[#23272f] rounded-xl p-4 mb-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className={`w-2 h-2 rounded-full ${acShadow ? 'bg-amber-400' : 'bg-red-400'}`} />
                <div>
                  <p className="text-sm font-semibold text-[#f9fafb]">
                    反作弊：{acShadow === null ? '加载中' : acShadow ? '影子模式（只标记不拒收）' : '硬模式（命中即拒收）'}
                  </p>
                  <p className="text-xs text-[#6b7280]">
                    累计标记 {acStats.total || 0} 次 · 今日 {acStats.today || 0} · 拦截 {acStats.blocked || 0} · 标记 {acStats.marked || 0}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button onClick={toggleShadow} disabled={acShadow === null || acBusy} className="px-3 py-1.5 rounded-lg text-xs border border-[#23272f] bg-[#0f1117] text-[#e5e7eb] hover:border-[#f59e0b]/40 transition-colors disabled:opacity-50">
                  {acShadow ? '切换为硬模式' : '切换为影子模式'}
                </button>
                <button onClick={() => setAcOpen(!acOpen)} className="px-3 py-1.5 rounded-lg text-xs text-[#f59e0b] hover:underline">
                  {acOpen ? '收起标记' : `查看标记 (${acFlags.length})`}
                </button>
              </div>
            </div>
            {acOpen && (
              <div className="mt-3 overflow-x-auto">
                {acFlags.length === 0 ? (
                  <p className="text-xs text-[#6b7280] py-2">暂无命中标记</p>
                ) : (
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-[#9ca3af] border-b border-[#23272f]">
                        <th className="text-left py-1.5 pr-3 font-medium">时间</th>
                        <th className="text-left py-1.5 pr-3 font-medium">玩家</th>
                        <th className="text-left py-1.5 pr-3 font-medium">游戏</th>
                        <th className="text-left py-1.5 pr-3 font-medium">规则</th>
                        <th className="text-left py-1.5 pr-3 font-medium">动作</th>
                        <th className="text-left py-1.5 font-medium">证据</th>
                      </tr>
                    </thead>
                    <tbody>
                      {acFlags.map((f) => (
                        <tr key={f.id} className="border-b border-[#23272f]/50 align-top">
                          <td className="py-1.5 pr-3 text-[#6b7280] whitespace-nowrap">{String(f.createdAt || '').slice(0, 16)}</td>
                          <td className="py-1.5 pr-3 text-[#e5e7eb] whitespace-nowrap">{f.username}</td>
                          <td className="py-1.5 pr-3 text-[#9ca3af] whitespace-nowrap">{f.gameName}</td>
                          <td className="py-1.5 pr-3 font-mono text-[#f59e0b] whitespace-nowrap">{f.ruleCode}</td>
                          <td className="py-1.5 pr-3 whitespace-nowrap">
                            <span className={f.action === 'block' ? 'text-red-400' : 'text-amber-400'}>{f.action === 'block' ? '拦截' : '标记'}</span>
                          </td>
                          <td className="py-1.5 text-[#6b7280] max-w-[280px] truncate" title={JSON.stringify(f.detail)}>
                            {f.detail && typeof f.detail === 'object' && 'message' in f.detail ? String((f.detail as Record<string, unknown>).message) : JSON.stringify(f.detail).slice(0, 80)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            {/* 物理参数：平台默认 + 按游戏覆盖 */}
            <div className="mt-4 pt-4 border-t border-[#23272f]">
              <p className="text-xs text-[#9ca3af] mb-2">
                裁判物理参数（平台默认：每秒 ≤{acPhysics?.maxScorePerSec ?? '-'} 分 · 每局 ≤{acPhysics?.maxScorePerGame ?? '-'} 分 · 单局时长 ≤{acPhysics?.maxDurationSec ?? '-'} 秒）
              </p>
              {acOverrides.length > 0 && (
                <div className="flex flex-wrap gap-2 mb-2">
                  {acOverrides.map((o) => (
                    <span key={o.slug} className="inline-flex items-center gap-2 px-2 py-1 rounded-lg bg-[#0f1117] border border-[#23272f] text-[11px] text-[#e5e7eb]">
                      <span className="font-mono text-[#f59e0b]">{o.slug}</span>
                      <span className="text-[#6b7280]">{o.physics.maxScorePerSec}/秒 · {o.physics.maxScorePerGame}/局 · {o.physics.maxDurationSec}s</span>
                      <button onClick={() => removePhysics(o.slug)} disabled={phBusy} className="text-red-400 hover:underline disabled:opacity-50">删除</button>
                    </span>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap items-center gap-2">
                <input value={phForm.slug} onChange={(e) => setPhForm({ ...phForm, slug: e.target.value })} placeholder="游戏标识（如 ember-run）" className="w-44 px-2 py-1 rounded-lg bg-[#0f1117] border border-[#23272f] text-xs text-[#e5e7eb] focus:outline-none focus:border-[#f59e0b]/50" />
                <input value={phForm.maxScorePerSec} onChange={(e) => setPhForm({ ...phForm, maxScorePerSec: e.target.value })} placeholder="每秒分数上限" className="w-28 px-2 py-1 rounded-lg bg-[#0f1117] border border-[#23272f] text-xs text-[#e5e7eb] focus:outline-none focus:border-[#f59e0b]/50" />
                <input value={phForm.maxScorePerGame} onChange={(e) => setPhForm({ ...phForm, maxScorePerGame: e.target.value })} placeholder="每局分数上限" className="w-32 px-2 py-1 rounded-lg bg-[#0f1117] border border-[#23272f] text-xs text-[#e5e7eb] focus:outline-none focus:border-[#f59e0b]/50" />
                <input value={phForm.maxDurationSec} onChange={(e) => setPhForm({ ...phForm, maxDurationSec: e.target.value })} placeholder="单局时长上限(秒)" className="w-32 px-2 py-1 rounded-lg bg-[#0f1117] border border-[#23272f] text-xs text-[#e5e7eb] focus:outline-none focus:border-[#f59e0b]/50" />
                <button onClick={savePhysics} disabled={phBusy || !phForm.slug.trim()} className="px-3 py-1 rounded-lg text-xs bg-[#f59e0b] text-[#111] font-semibold hover:bg-[#fbbf24] transition-colors disabled:opacity-50">
                  保存覆盖
                </button>
              </div>
            </div>
          </div>

          {/* 筛选行 */}
          <div className="flex flex-wrap items-center gap-3 mb-4">
            <div className="flex gap-1 p-1 bg-[#181b22] border border-[#23272f] rounded-lg overflow-x-auto">
              {[
                ['pending', '待审核'],
                ['online', '已上架'],
                ['rejected', '未通过'],
                ['draft', '草稿'],
                ['', '全部'],
              ].map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => setStatusFilter(key)}
                  className={`px-3 py-1.5 rounded-md text-xs whitespace-nowrap transition-colors ${statusFilter === key ? 'bg-[#f59e0b]/15 text-[#f59e0b]' : 'text-[#9ca3af] hover:text-[#e5e7eb]'}`}
                >
                  {label}{key === 'pending' && (stats.pending || 0) > 0 ? ` (${stats.pending})` : ''}
                </button>
              ))}
            </div>
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索游戏名 / 作者"
              className="ml-auto w-44 sm:w-56 px-3 py-2 bg-[#181b22] border border-[#23272f] rounded-md text-sm text-[#e5e7eb] placeholder:text-[#6b7280]/60 focus:outline-none focus:border-[#f59e0b]/40 transition-colors"
            />
          </div>

          {/* 列表 */}
          {loading ? (
            <div className="text-center py-16 text-[#6b7280]">加载中...</div>
          ) : games.length === 0 ? (
            <div className="text-center py-16 text-[#6b7280] text-sm">暂无{statusFilter ? gameStatusLabel(statusFilter) : ''}作品</div>
          ) : (
            <div className="space-y-3">
              {games.map((g) => (
                <div key={g.id} className="bg-[#181b22] border border-[#23272f] rounded-xl p-4">
                  <div className="flex gap-4">
                    <div className="w-24 h-16 rounded-lg overflow-hidden shrink-0 bg-[#1a1f2b]">
                      <GameCover src={g.cover_url} name={g.name} className="!text-lg" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-[#f9fafb]">{g.name}</span>
                        <span className={`px-2 py-0.5 rounded text-xs font-medium ${g.status === 'pending' ? 'bg-blue-500/15 text-blue-400' : g.status === 'online' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-[#23272f] text-[#9ca3af]'}`}>
                          {gameStatusLabel(g.status)}
                        </span>
                        <span className="text-xs text-[#6b7280]">#{g.id}</span>
                      </div>
                      <p className="mt-1 text-xs text-[#6b7280]">
                        {g.developer_name || `用户#${g.developer_id}`} · {categoryLabel(g.category)} · v{g.version} · {formatSize(g.file_size)} · {new Date(g.created_at).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}
                      </p>
                      {g.review_note && (
                        <p className="mt-1 text-xs text-[#9ca3af]">审核备注：{g.review_note}</p>
                      )}
                    </div>
                    <div className="shrink-0 flex flex-col sm:flex-row gap-1.5">
                      <button
                        onClick={() => openDetail(g.id)}
                        className="px-3 py-1.5 rounded-md bg-[#23272f] text-[#9ca3af] text-xs hover:text-[#e5e7eb] transition-colors"
                      >
                        详情
                      </button>
                      {g.status === 'pending' && (
                        <>
                          <button
                            onClick={() => review(g.id, 'approve')}
                            disabled={acting}
                            className="px-3 py-1.5 rounded-md bg-emerald-500/20 text-emerald-400 text-xs font-medium hover:bg-emerald-500/30 disabled:opacity-50 transition-colors"
                          >
                            通过
                          </button>
                          <button
                            onClick={() => { setRejectTarget(g); setRejectNote(''); }}
                            disabled={acting}
                            className="px-3 py-1.5 rounded-md bg-red-500/15 text-red-400 text-xs font-medium hover:bg-red-500/25 disabled:opacity-50 transition-colors"
                          >
                            拒绝
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 详情弹窗 */}
        {detail && (
          <div className="fixed inset-0 z-[9998] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setDetail(null)}>
            <div className="bg-[#181b22] border border-[#23272f] rounded-xl w-full max-w-2xl max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
              <div className="sticky top-0 bg-[#181b22] border-b border-[#23272f] px-5 py-3.5 flex items-center justify-between">
                <h3 className="text-base font-bold text-[#f9fafb]">审核详情 · {detail.name}</h3>
                <button onClick={() => setDetail(null)} className="text-[#6b7280] hover:text-[#e5e7eb]">
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
                </button>
              </div>
              <div className="p-5 space-y-4">
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div><span className="text-[#6b7280]">作者：</span><span className="text-[#e5e7eb]">{detail.developer_name || `用户#${detail.developer_id}`}</span></div>
                  <div><span className="text-[#6b7280]">分类：</span><span className="text-[#e5e7eb]">{categoryLabel(detail.category)}</span></div>
                  <div><span className="text-[#6b7280]">版本：</span><span className="text-[#e5e7eb]">v{detail.version}</span></div>
                  <div><span className="text-[#6b7280]">包大小：</span><span className="text-[#e5e7eb]">{formatSize(detail.file_size)}</span></div>
                  <div><span className="text-[#6b7280]">游戏地址：</span><span className="text-[#e5e7eb]">/games/{detail.slug}</span></div>
                  <div><span className="text-[#6b7280]">状态：</span><span className="text-[#e5e7eb]">{gameStatusLabel(detail.status)}</span></div>
                </div>
                <div>
                  <p className="text-xs text-[#6b7280] mb-1.5">游戏简介</p>
                  <p className="text-sm text-[#9ca3af] whitespace-pre-wrap bg-[#0f1117] border border-[#23272f] rounded-lg p-3">
                    {detail.description || '（无）'}
                  </p>
                </div>
                {/* 安检报告（四要素：规则编号 / 级别 / 文件:行号 / 原因） */}
                <div>
                  <p className="text-xs text-[#6b7280] mb-1.5">
                    安检报告
                    {detail.scan_report && (
                      <span className="ml-2">
                        {detail.scan_report.passed ? (
                          <span className="text-emerald-400">✓ {detail.scan_report.verdict === 'warning' ? '警告通过' : '通过'}（{detail.scan_report.stats?.fileCount || 0} 文件，扫描 {detail.scan_report.stats?.scannedTextFiles || 0} 个文本）</span>
                        ) : (
                          <span className="text-red-400">✗ {detail.scan_report.issues?.length || 0} 项问题</span>
                        )}
                      </span>
                    )}
                  </p>
                  <div className="bg-[#0f1117] border border-[#23272f] rounded-lg p-3 space-y-2 max-h-72 overflow-y-auto">
                    {detail.scan_report && detail.scan_report.issues.length === 0 && (
                      <p className="text-xs text-emerald-400">安检全部通过，入口：{detail.scan_report.stats?.entryFile || '-'}</p>
                    )}
                    {detail.scan_report && detail.scan_report.issues.length > 0 && (
                      <table className="w-full text-xs border-collapse">
                        <thead>
                          <tr className="text-[#6b7280] text-left">
                            <th className="py-1 pr-2 font-normal">规则编号</th>
                            <th className="py-1 pr-2 font-normal">级别</th>
                            <th className="py-1 pr-2 font-normal">文件:行号</th>
                            <th className="py-1 font-normal">原因说明</th>
                          </tr>
                        </thead>
                        <tbody>
                          {detail.scan_report.issues.map((it, i) => (
                            <tr key={i} className="border-t border-[#23272f] align-top">
                              <td className="py-1.5 pr-2 font-mono text-[#e5e7eb] whitespace-nowrap">{it.rule}</td>
                              <td className="py-1.5 pr-2 whitespace-nowrap">
                                <span className={it.level === 'block' || !it.level ? 'text-red-400' : it.level === 'warn' ? 'text-amber-400' : 'text-[#6b7280]'}>
                                  {it.level === 'block' ? 'block' : it.level === 'warn' ? 'warn' : (it.level || 'info')}
                                </span>
                              </td>
                              <td className="py-1.5 pr-2 font-mono text-[#9ca3af] break-all">{it.file}{typeof it.line === 'number' ? (it.line > 0 ? `:${it.line}` : ':包级') : ''}</td>
                              <td className="py-1.5 text-[#9ca3af]">{it.detail}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                    {!detail.scan_report && <p className="text-xs text-[#6b7280]">无报告数据</p>}
                  </div>
                </div>
                {/* 审核操作 */}
                {detail.status === 'pending' && (
                  <div className="flex gap-2 justify-end pt-1">
                    <button
                      onClick={() => review(detail.id, 'approve')}
                      disabled={acting}
                      className="px-4 py-2 rounded-lg bg-emerald-500/20 text-emerald-400 text-sm font-medium hover:bg-emerald-500/30 disabled:opacity-50 transition-colors"
                    >
                      通过并上架
                    </button>
                    <button
                      onClick={() => { setRejectTarget(detail); setRejectNote(''); }}
                      disabled={acting}
                      className="px-4 py-2 rounded-lg bg-red-500/15 text-red-400 text-sm font-medium hover:bg-red-500/25 disabled:opacity-50 transition-colors"
                    >
                      拒绝
                    </button>
                  </div>
                )}
                {/* 新版本审核（online 游戏存在 pending_review 版本） */}
                {detail.status === 'online' && versions.some((v) => v.status === 'pending_review') && (
                  <div className="flex gap-2 justify-end pt-1">
                    <button
                      onClick={() => review(detail.id, 'approve')}
                      disabled={acting}
                      className="px-4 py-2 rounded-lg bg-emerald-500/20 text-emerald-400 text-sm font-medium hover:bg-emerald-500/30 disabled:opacity-50 transition-colors"
                    >
                      通过新版本（原子替换线上）
                    </button>
                    <button
                      onClick={() => { setRejectTarget(detail); setRejectNote(''); }}
                      disabled={acting}
                      className="px-4 py-2 rounded-lg bg-red-500/15 text-red-400 text-sm font-medium hover:bg-red-500/25 disabled:opacity-50 transition-colors"
                    >
                      拒绝新版本
                    </button>
                  </div>
                )}
                {/* 版本历史与回滚 */}
                <div>
                  <p className="text-xs text-[#6b7280] mb-1.5">版本历史（回滚 = 将历史归档版本重新置为线上）</p>
                  <div className="bg-[#0f1117] border border-[#23272f] rounded-lg divide-y divide-[#23272f] max-h-60 overflow-y-auto">
                    {versions.length === 0 && <p className="text-xs text-[#6b7280] p-3">暂无版本记录</p>}
                    {versions.map((v) => (
                      <div key={v.id} className="p-3 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs text-[#e5e7eb] font-medium">
                            v{v.version}
                            <span className="ml-2">{verdictBadge(v.scan_verdict)}</span>
                            <span className={`ml-1.5 px-1.5 py-0.5 rounded text-[10px] ${
                              v.status === 'live' ? 'bg-emerald-500/15 text-emerald-400'
                              : v.status === 'pending_review' ? 'bg-amber-500/15 text-amber-400'
                              : v.status === 'archived' ? 'bg-[#23272f] text-[#9ca3af]'
                              : 'bg-red-500/15 text-red-400'
                            }`}>
                              {v.status === 'live' ? '线上' : v.status === 'pending_review' ? '待审' : v.status === 'archived' ? '归档' : '已拒'}
                            </span>
                          </p>
                          <p className="mt-0.5 text-[10px] text-[#6b7280]">
                            {formatSize(Number(v.file_size) || 0)} · {String(v.created_at).slice(0, 19).replace('T', ' ')}
                            {v.review_note ? ` · ${v.review_note.slice(0, 60)}` : ''}
                          </p>
                        </div>
                        {v.status === 'archived' && (
                          <button
                            onClick={() => rollback(detail.id, v.id)}
                            disabled={acting}
                            className="px-2.5 py-1 rounded-md bg-[#181b22] border border-[#23272f] text-xs text-[#f59e0b] hover:border-[#f59e0b]/40 disabled:opacity-50 transition-colors whitespace-nowrap"
                          >
                            回滚到该版本
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 拒绝弹窗 */}
        {rejectTarget && (
          <div className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setRejectTarget(null)}>
            <div className="bg-[#181b22] border border-[#23272f] rounded-xl w-full max-w-md p-5" onClick={(e) => e.stopPropagation()}>
              <h3 className="text-base font-bold text-[#f9fafb] mb-1">拒绝「{rejectTarget.name}」</h3>
              <p className="text-xs text-[#6b7280] mb-3">拒绝理由将通过站内通知告知作者</p>
              <div className="flex flex-wrap gap-1.5 mb-3">
                {REJECT_PRESETS.map((p) => (
                  <button
                    key={p}
                    onClick={() => setRejectNote(p)}
                    className="px-2.5 py-1 rounded-md bg-[#0f1117] border border-[#23272f] text-xs text-[#9ca3af] hover:border-red-500/40 hover:text-red-400 transition-colors text-left"
                  >
                    {p.length > 18 ? `${p.slice(0, 18)}...` : p}
                  </button>
                ))}
              </div>
              <textarea
                value={rejectNote}
                onChange={(e) => setRejectNote(e.target.value.slice(0, 500))}
                rows={3}
                placeholder="填写拒绝理由（必填，≤ 500 字）"
                className="w-full px-3 py-2 bg-[#0f1117] border border-[#23272f] rounded-lg text-sm text-[#e5e7eb] placeholder:text-[#6b7280]/60 focus:outline-none focus:border-red-500/40 resize-none transition-colors"
              />
              <div className="mt-3 flex justify-end gap-2">
                <button onClick={() => setRejectTarget(null)} className="px-4 py-2 rounded-lg bg-[#23272f] text-[#9ca3af] text-sm hover:text-[#e5e7eb] transition-colors">
                  取消
                </button>
                <button
                  onClick={() => {
                    if (!rejectNote.trim()) {
                      showToast('请填写拒绝理由');
                      return;
                    }
                    review(rejectTarget.id, 'reject', rejectNote.trim());
                  }}
                  disabled={acting}
                  className="px-4 py-2 rounded-lg bg-red-500 text-white text-sm font-medium hover:bg-red-600 disabled:opacity-50 transition-colors"
                >
                  确认拒绝
                </button>
              </div>
            </div>
          </div>
        )}

        {toast && (
          <div className="fixed top-16 left-1/2 -translate-x-1/2 bg-[#181b22] border border-[#f59e0b]/40 text-[#e5e7eb] px-4 py-2 rounded-lg shadow-lg z-[10000] text-sm">
            {toast}
          </div>
        )}
      </div>
    </ResponsiveLayout>
  );
}
