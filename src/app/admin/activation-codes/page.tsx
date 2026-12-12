'use client';

/**
 * 管理后台 - 签到激活码管理
 * - 手动批量生成软件功能激活码（入池，用户签到时自动领取）
 * - 全量追踪：哪个账号生成 / 哪个账号领取 / 是否已被使用
 * - 统计摘要 + 多维筛选 + 单码作废/恢复
 * - 生成成功弹窗支持一键复制全部 / 导出 TXT
 */

import { useCallback, useEffect, useState } from 'react';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';
import {
  GiftIcon,
  CopyIcon,
  CheckIcon,
  XIcon,
  SearchIcon,
  PlusIcon,
  LoaderIcon,
  RefreshIcon,
  DownloadIcon,
  ShieldIcon,
  BanIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from '@/components/icons';

// ===================== 类型 =====================
interface AdminUser {
  id: number;
  username?: string;
  email?: string;
  token?: string;
}

interface ActivationCodeRow {
  id: number;
  code: string;
  feature: string;
  status: 'active' | 'locked' | 'redeemed' | 'revoked';
  source: 'checkin' | 'admin_batch';
  batch_id: number | null;
  redeem_count: number;
  holder_id: number | null;
  checkin_date: string;
  created_at: string;
  redeemed_at: string | null;
  lock_remaining_ms: number;
  holder_name: string | null;
  holder_email: string | null;
  generator_name: string | null;
  generator_email: string | null;
  batch_note: string | null;
}

interface CodeStats {
  total: number;
  pool: number;
  unused: number;
  locked: number;
  redeemed: number;
  revoked: number;
}

interface GeneratedResult {
  batchId: number;
  quantity: number;
  feature: string;
  codes: string[];
}

// ===================== 工具 =====================
function getAuthHeaders(): Record<string, string> {
  let token = '';
  try {
    const stored = JSON.parse(localStorage.getItem('user') || 'null');
    if (stored && !stored.token) stored.token = localStorage.getItem('token') || '';
    token = stored?.token || localStorage.getItem('token') || '';
  } catch {
    token = localStorage.getItem('token') || '';
  }
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }
}

/** 导出 TXT（Blob 下载，每行一个激活码） */
function exportTxtFile(filename: string, lines: string[]): void {
  const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
  const blobUrl = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = filename;
  link.click();
  window.URL.revokeObjectURL(blobUrl);
}

// ===================== 样式常量 =====================
const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  pool: { label: '待领取', cls: 'bg-purple-500/15 text-purple-400 border-purple-500/30' },
  active: { label: '未使用', cls: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30' },
  locked: { label: '锁定中', cls: 'bg-amber-500/15 text-amber-400 border-amber-500/30' },
  redeemed: { label: '已使用', cls: 'bg-blue-500/15 text-blue-400 border-blue-500/30' },
  revoked: { label: '已作废', cls: 'bg-red-500/15 text-red-400 border-red-500/30' },
};

// ===================== 主组件 =====================
export default function AdminActivationCodesPage() {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [codes, setCodes] = useState<ActivationCodeRow[]>([]);
  const [stats, setStats] = useState<CodeStats>({ total: 0, pool: 0, unused: 0, locked: 0, redeemed: 0, revoked: 0 });
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);

  // 筛选
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterSource, setFilterSource] = useState('all');
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // 批量生成
  const [showGenModal, setShowGenModal] = useState(false);
  const [genQuantity, setGenQuantity] = useState('10');
  const [genFeature, setGenFeature] = useState('default');
  const [genNote, setGenNote] = useState('');
  const [generating, setGenerating] = useState(false);
  const [genResult, setGenResult] = useState<GeneratedResult | null>(null);

  // 行操作
  const [operatingId, setOperatingId] = useState<number | null>(null);

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('user') || 'null');
      if (stored && !stored.token) stored.token = localStorage.getItem('token') || '';
      if (stored?.email && ADMIN_EMAILS.includes(stored.email)) {
        setUser(stored);
      } else {
        window.location.href = '/';
        return;
      }
    } catch {
      window.location.href = '/login';
      return;
    }
    setAuthChecked(true);
  }, []);

  const loadCodes = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), pageSize: '20' });
      if (filterStatus !== 'all') params.append('status', filterStatus);
      if (filterSource !== 'all') params.append('source', filterSource);
      if (searchQuery.trim()) params.append('q', searchQuery.trim());

      const response = await fetch(`/api/admin/activation-codes?${params}`, {
        headers: getAuthHeaders(),
      });
      const data = await response.json();
      if (data.success) {
        setCodes(data.data.codes);
        setStats(data.data.stats);
        setTotalPages(data.data.pagination.totalPages);
        setTotal(data.data.pagination.total);
      } else {
        console.error('加载失败:', data.error);
      }
    } catch (error) {
      console.error('加载激活码失败:', error);
    } finally {
      setLoading(false);
    }
  }, [page, filterStatus, filterSource, searchQuery]);

  useEffect(() => {
    if (authChecked) loadCodes();
  }, [authChecked, loadCodes]);

  // ===================== 操作 =====================
  const handleGenerate = async () => {
    const qty = parseInt(genQuantity, 10);
    if (!Number.isFinite(qty) || qty < 1 || qty > 500) {
      alert('生成数量需在 1 ~ 500 之间');
      return;
    }
    setGenerating(true);
    try {
      const response = await fetch('/api/admin/activation-codes', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ quantity: qty, feature: genFeature.trim() || 'default', note: genNote.trim() }),
      });
      const data = await response.json();
      if (data.success) {
        setGenResult({
          batchId: data.data.batchId,
          quantity: data.data.quantity,
          feature: genFeature.trim() || 'default',
          codes: data.data.codes,
        });
        setShowGenModal(false);
        setGenNote('');
        setPage(1);
        loadCodes();
      } else {
        alert(data.error || '生成失败');
      }
    } catch {
      alert('生成失败，请重试');
    } finally {
      setGenerating(false);
    }
  };

  /** 导出本次生成的激活码为 TXT（每行一个码，头部附批次信息注释行） */
  const handleExportTxt = () => {
    if (!genResult || genResult.codes.length === 0) return;
    const lines = [
      `# 签到激活码 · 批次#${genResult.batchId} · 功能:${genResult.feature} · 共${genResult.quantity}个`,
      `# 导出时间: ${new Date().toLocaleString()}`,
      ...genResult.codes,
    ];
    exportTxtFile(`activation-codes-batch-${genResult.batchId}.txt`, lines);
  };

  const handleRowAction = async (id: number, action: 'revoke' | 'restore') => {
    if (action === 'revoke' && !confirm('确定作废该激活码？作废后无法被 App 激活（可恢复）。')) return;
    setOperatingId(id);
    try {
      const response = await fetch('/api/admin/activation-codes', {
        method: 'PATCH',
        headers: getAuthHeaders(),
        body: JSON.stringify({ id, action }),
      });
      const data = await response.json();
      if (data.success) {
        loadCodes();
      } else {
        alert(data.error || '操作失败');
      }
    } catch {
      alert('操作失败，请重试');
    } finally {
      setOperatingId(null);
    }
  };

  const copyAllCodes = async () => {
    if (!genResult) return;
    await copyText(genResult.codes.join('\n'));
    alert(`已复制 ${genResult.codes.length} 个激活码`);
  };

  if (!authChecked || !user) return null;

  // 状态展示：待领取 = 未分配 + active
  const displayStatus = (c: ActivationCodeRow): string => (c.holder_id === null && c.status === 'active' ? 'pool' : c.status);

  // 生成者展示：批量生成→管理员；签到生成→用户本人
  const generatorDisplay = (c: ActivationCodeRow): { name: string; tag: string } => {
    if (c.source === 'admin_batch') {
      return { name: c.generator_name || c.generator_email || '管理员', tag: '管理员批量' };
    }
    return { name: c.holder_name || c.holder_email || '用户', tag: '用户签到' };
  };

  const statCards: { key: string; label: string; value: number; filter: string | null; cls: string }[] = [
    { key: 'total', label: '总生成数', value: stats.total, filter: null, cls: 'text-gray-200' },
    { key: 'pool', label: '待领取', value: stats.pool, filter: 'pool', cls: 'text-purple-400' },
    { key: 'unused', label: '未使用', value: stats.unused, filter: 'active', cls: 'text-emerald-400' },
    { key: 'locked', label: '锁定中', value: stats.locked, filter: 'locked', cls: 'text-amber-400' },
    { key: 'redeemed', label: '已使用', value: stats.redeemed, filter: 'redeemed', cls: 'text-blue-400' },
    { key: 'revoked', label: '已作废', value: stats.revoked, filter: 'revoked', cls: 'text-red-400' },
  ];

  return (
    <div className="min-h-screen bg-[#0f1117]">
      {/* 顶部导航 */}
      <header className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-bold text-[#f9fafb] flex items-center gap-2">
                <GiftIcon size={20} className="text-purple-400" />
                签到激活码管理
              </h1>
              <p className="text-sm text-[#9ca3af] mt-1">
                批量生成软件功能激活码 · 追踪生成者 / 领取账号 / 使用状态
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowGenModal(true)}
                className="flex items-center gap-2 px-4 py-2 bg-gray-900 text-white rounded-lg text-sm font-medium hover:bg-gray-800 transition-colors"
              >
                <PlusIcon size={16} />
                批量生成
              </button>
            </div>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 py-6 pb-24">
        {/* 统计卡片 */}
        <div className="grid grid-cols-3 md:grid-cols-6 gap-3 mb-4">
          {statCards.map((card) => (
            <button
              key={card.key}
              onClick={() => {
                if (card.filter === null) {
                  setFilterStatus('all');
                } else {
                  setFilterStatus(filterStatus === card.filter ? 'all' : card.filter);
                }
                setPage(1);
              }}
              className={`lg-card rounded-xl p-3 text-left transition-colors hover:border-[#3d4450] ${
                card.filter && filterStatus === card.filter ? 'ring-1 ring-purple-500/50' : ''
              }`}
            >
              <p className="text-xs text-[#9ca3af] mb-1">{card.label}</p>
              <p className={`text-2xl font-bold ${card.cls}`}>{card.value}</p>
            </button>
          ))}
        </div>

        {/* 筛选栏 */}
        <div className="lg-card rounded-xl p-4 mb-4">
          <div className="flex flex-wrap gap-3">
            <div className="flex-1 min-w-[220px]">
              <div className="relative">
                <SearchIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6b7280]" />
                <input
                  type="text"
                  placeholder="搜索激活码 / 账号 / 批次备注（回车搜索）"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      setSearchQuery(searchInput);
                      setPage(1);
                    }
                  }}
                  className="w-full pl-9 pr-4 py-2 bg-[#181b22] border border-[#2d323c] rounded-lg text-sm text-[#e5e7eb] placeholder-[#6b7280] focus:outline-none focus:ring-2 focus:ring-purple-500/40"
                />
              </div>
            </div>
            <select
              value={filterStatus}
              onChange={(e) => {
                setFilterStatus(e.target.value);
                setPage(1);
              }}
              className="px-4 py-2 bg-[#181b22] border border-[#2d323c] rounded-lg text-sm text-[#e5e7eb] focus:outline-none focus:ring-2 focus:ring-purple-500/40"
            >
              <option value="all">全部状态</option>
              <option value="pool">待领取</option>
              <option value="active">未使用</option>
              <option value="locked">锁定中</option>
              <option value="redeemed">已使用</option>
              <option value="revoked">已作废</option>
            </select>
            <select
              value={filterSource}
              onChange={(e) => {
                setFilterSource(e.target.value);
                setPage(1);
              }}
              className="px-4 py-2 bg-[#181b22] border border-[#2d323c] rounded-lg text-sm text-[#e5e7eb] focus:outline-none focus:ring-2 focus:ring-purple-500/40"
            >
              <option value="all">全部来源</option>
              <option value="admin_batch">管理员批量生成</option>
              <option value="checkin">用户签到生成</option>
            </select>
            <button
              onClick={() => {
                setSearchQuery(searchInput);
                setPage(1);
              }}
              className="px-4 py-2 bg-[#181b22] border border-[#2d323c] rounded-lg text-sm text-[#d1d5db] hover:bg-[#23272f] transition-colors"
            >
              搜索
            </button>
            <button
              onClick={() => {
                setSearchInput('');
                setSearchQuery('');
                setFilterStatus('all');
                setFilterSource('all');
                setPage(1);
              }}
              className="flex items-center gap-1 px-3 py-2 border border-[#2d323c] rounded-lg text-sm text-[#9ca3af] hover:bg-[#181b22] transition-colors"
            >
              <RefreshIcon size={14} />
              重置
            </button>
          </div>
        </div>

        {/* 列表 */}
        <div className="lg-card rounded-xl overflow-hidden">
          {loading ? (
            <div className="p-10 flex justify-center">
              <LoaderIcon className="animate-spin text-[#6b7280]" size={28} />
            </div>
          ) : codes.length === 0 ? (
            <div className="p-10 text-center text-[#9ca3af]">
              <GiftIcon size={44} className="mx-auto mb-4 text-[#4b5563]" />
              <p>暂无激活码，点击右上角"批量生成"创建</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px]">
                <thead className="bg-[#0f1117] border-b border-[#23272f]">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-[#e5e7eb] whitespace-nowrap">激活码</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-[#e5e7eb] whitespace-nowrap">功能</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-[#e5e7eb] whitespace-nowrap">来源</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-[#e5e7eb] whitespace-nowrap">生成者</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-[#e5e7eb] whitespace-nowrap">领取账号</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-[#e5e7eb] whitespace-nowrap">状态</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-[#e5e7eb] whitespace-nowrap">时间线</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-[#e5e7eb] whitespace-nowrap">操作</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#23272f]">
                  {codes.map((c) => {
                    const ds = displayStatus(c);
                    const badge = STATUS_BADGE[ds] || STATUS_BADGE.active;
                    const gen = generatorDisplay(c);
                    const isOperating = operatingId === c.id;
                    return (
                      <tr key={c.id} className="hover:bg-[#141720]">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <code className="font-mono text-sm text-[#f9fafb] tracking-wide">{c.code}</code>
                            <button
                              onClick={() => copyText(c.code)}
                              className="p-1 rounded text-[#6b7280] hover:text-[#e5e7eb] hover:bg-[#23272f] transition-colors"
                              title="复制"
                            >
                              <CopyIcon size={14} />
                            </button>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-0.5 bg-[#23272f] rounded text-xs text-[#d1d5db] font-mono">
                            {c.feature}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="px-2 py-0.5 rounded text-xs border border-[#2d323c] text-[#9ca3af]">
                            {gen.tag}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-sm text-[#e5e7eb] whitespace-nowrap">
                          {gen.name}
                          {c.batch_note ? (
                            <p className="text-xs text-[#6b7280] mt-0.5 max-w-[140px] truncate" title={c.batch_note}>
                              备注：{c.batch_note}
                            </p>
                          ) : null}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {c.holder_id ? (
                            <div>
                              <p className="text-sm text-[#e5e7eb]">{c.holder_name || c.holder_email}</p>
                              {c.holder_email ? (
                                <p className="text-xs text-[#6b7280]">{c.holder_email}</p>
                              ) : null}
                            </div>
                          ) : (
                            <span className="px-2 py-0.5 rounded text-xs bg-purple-500/15 text-purple-400 border border-purple-500/30">
                              待领取
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded text-xs border ${badge.cls}`}>{badge.label}</span>
                        </td>
                        <td className="px-4 py-3 text-xs text-[#9ca3af] whitespace-nowrap">
                          <p>生成：{c.created_at}</p>
                          {c.holder_id ? <p>领取：{c.checkin_date}</p> : null}
                          {c.redeemed_at ? (
                            <p className="text-blue-400">使用：{c.redeemed_at}</p>
                          ) : null}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {ds === 'active' || ds === 'pool' ? (
                            <button
                              disabled={isOperating}
                              onClick={() => handleRowAction(c.id, 'revoke')}
                              className="flex items-center gap-1 px-2 py-1 rounded text-xs text-red-400 border border-red-500/30 hover:bg-red-500/10 transition-colors disabled:opacity-50"
                            >
                              {isOperating ? <LoaderIcon size={12} className="animate-spin" /> : <BanIcon size={12} />}
                              作废
                            </button>
                          ) : ds === 'revoked' ? (
                            <button
                              disabled={isOperating}
                              onClick={() => handleRowAction(c.id, 'restore')}
                              className="flex items-center gap-1 px-2 py-1 rounded text-xs text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/10 transition-colors disabled:opacity-50"
                            >
                              {isOperating ? <LoaderIcon size={12} className="animate-spin" /> : <CheckIcon size={12} />}
                              恢复
                            </button>
                          ) : (
                            <span className="text-xs text-[#4b5563]">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* 分页 */}
          {!loading && codes.length > 0 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-[#23272f]">
              <p className="text-xs text-[#9ca3af]">
                共 {total} 条 · 第 {page} / {totalPages} 页
              </p>
              <div className="flex items-center gap-2">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="p-1.5 rounded border border-[#2d323c] text-[#9ca3af] hover:bg-[#181b22] transition-colors disabled:opacity-40"
                >
                  <ChevronLeftIcon size={16} />
                </button>
                <button
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="p-1.5 rounded border border-[#2d323c] text-[#9ca3af] hover:bg-[#181b22] transition-colors disabled:opacity-40"
                >
                  <ChevronRightIcon size={16} />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 底部说明 */}
        <div className="mt-4 flex items-start gap-2 text-xs text-[#6b7280]">
          <ShieldIcon size={14} className="mt-0.5 shrink-0" />
          <p>
            批量生成的激活码进入待领取池，用户每日签到时自动从池中分配（先进先出）；
            池为空时签到将实时生成新码。已使用的码不可作废，作废的码无法被 App 激活但可恢复。
          </p>
        </div>
      </div>

      {/* 批量生成弹窗 */}
      {showGenModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
          <div className="w-full max-w-md bg-[#181b22] border border-[#2d323c] rounded-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-[#f9fafb]">批量生成激活码</h2>
              <button
                onClick={() => setShowGenModal(false)}
                className="p-1 rounded text-[#9ca3af] hover:text-[#f9fafb] hover:bg-[#23272f]"
              >
                <XIcon size={18} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm text-[#9ca3af] mb-1.5">
                  生成数量 <span className="text-red-400">*</span>
                </label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={genQuantity}
                  onChange={(e) => setGenQuantity(e.target.value)}
                  className="w-full px-3 py-2 bg-[#0f1117] border border-[#2d323c] rounded-lg text-sm text-[#e5e7eb] focus:outline-none focus:ring-2 focus:ring-purple-500/40"
                />
                <p className="text-xs text-[#6b7280] mt-1">单次最多 500 个</p>
              </div>

              <div>
                <label className="block text-sm text-[#9ca3af] mb-1.5">软件功能标识</label>
                <input
                  type="text"
                  value={genFeature}
                  onChange={(e) => setGenFeature(e.target.value.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64))}
                  placeholder="default"
                  className="w-full px-3 py-2 bg-[#0f1117] border border-[#2d323c] rounded-lg text-sm text-[#e5e7eb] font-mono focus:outline-none focus:ring-2 focus:ring-purple-500/40"
                />
                <p className="text-xs text-[#6b7280] mt-1">App 端按此标识解锁对应功能，留空为 default</p>
              </div>

              <div>
                <label className="block text-sm text-[#9ca3af] mb-1.5">批次备注</label>
                <input
                  type="text"
                  value={genNote}
                  onChange={(e) => setGenNote(e.target.value.slice(0, 200))}
                  placeholder="例如：3 月签到活动专用"
                  className="w-full px-3 py-2 bg-[#0f1117] border border-[#2d323c] rounded-lg text-sm text-[#e5e7eb] focus:outline-none focus:ring-2 focus:ring-purple-500/40"
                />
              </div>

              <button
                onClick={handleGenerate}
                disabled={generating}
                className="w-full flex items-center justify-center gap-2 py-2.5 bg-gray-900 text-white rounded-lg text-sm font-medium hover:bg-gray-800 transition-colors disabled:opacity-50"
              >
                {generating ? <LoaderIcon size={16} className="animate-spin" /> : <PlusIcon size={16} />}
                {generating ? '生成中...' : '生成'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 生成结果弹窗 */}
      {genResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
          <div className="w-full max-w-md bg-[#181b22] border border-[#2d323c] rounded-2xl p-6 max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-lg font-bold text-[#f9fafb] flex items-center gap-2">
                <CheckIcon size={18} className="text-emerald-400" />
                生成成功
              </h2>
              <button
                onClick={() => setGenResult(null)}
                className="p-1 rounded text-[#9ca3af] hover:text-[#f9fafb] hover:bg-[#23272f]"
              >
                <XIcon size={18} />
              </button>
            </div>
            <p className="text-sm text-[#9ca3af] mb-3">
              批次 #{genResult.batchId} · 共 {genResult.quantity} 个激活码已进入待领取池
            </p>
            <div className="flex-1 overflow-y-auto bg-[#0f1117] border border-[#2d323c] rounded-lg p-3 mb-4">
              <div className="space-y-1.5">
                {genResult.codes.map((code) => (
                  <div key={code} className="flex items-center justify-between">
                    <code className="font-mono text-sm text-[#f9fafb] tracking-wide">{code}</code>
                    <button
                      onClick={() => copyText(code)}
                      className="p-1 rounded text-[#6b7280] hover:text-[#e5e7eb] hover:bg-[#23272f]"
                    >
                      <CopyIcon size={13} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={copyAllCodes}
                className="flex-1 flex items-center justify-center gap-1.5 py-2.5 border border-[#2d323c] text-[#d1d5db] rounded-lg text-sm font-medium hover:bg-[#23272f] transition-colors"
              >
                <CopyIcon size={14} />
                复制全部
              </button>
              <button
                onClick={handleExportTxt}
                className="flex-1 flex items-center justify-center gap-1.5 py-2.5 border border-[#2d323c] text-[#d1d5db] rounded-lg text-sm font-medium hover:bg-[#23272f] transition-colors"
              >
                <DownloadIcon size={14} />
                导出 TXT
              </button>
              <button
                onClick={() => setGenResult(null)}
                className="flex-1 py-2.5 bg-gray-900 text-white rounded-lg text-sm font-medium hover:bg-gray-800 transition-colors"
              >
                完成
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
