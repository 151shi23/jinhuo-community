'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import { getAuthToken, clearAuthAndRedirect } from '@/lib/auth-fetch';
import { GAME_CATEGORIES, categoryLabel, gameStatusLabel } from '@/lib/games/constants';
import GameCover from '@/components/games/GameCover';

interface WorkshopGame {
  id: number;
  slug: string;
  name: string;
  description: string;
  category: string;
  cover_url: string;
  version: string;
  status: string;
  review_note: string;
  price_coins: number;
  play_count: number;
  like_count: number;
  file_size: number;
  created_at: string;
  updated_at: string;
}

const STATUS_BADGE: Record<string, string> = {
  draft: 'bg-[#23272f] text-[#9ca3af]',
  pending: 'bg-blue-500/15 text-blue-400',
  online: 'bg-emerald-500/15 text-emerald-400',
  rejected: 'bg-red-500/15 text-red-400',
  offline: 'bg-[#23272f] text-[#6b7280]',
};

const STEPS = [
  { icon: 'M11 4H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-7a2 2 0 0 0-2-2h-9a2 2 0 0 1-2-2V4z', title: '下载 GDevelop', desc: '访问 gdevelop.io 免费下载桌面版（或使用网页版 App），零代码、GPLv3 开源，导出的游戏完全属于你。' },
  { icon: 'M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z', title: '拖拽做游戏', desc: '用事件系统（"当...时做..."）拖拽搭建玩法，不用写一行代码；也可以从官方模板库选一个换皮起步。' },
  { icon: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3', title: '导出 zip 上架', desc: '「发布 → 导出 HTML5」下载 zip 包，回到本页上传，通过安检与审核后即可上架游戏中心。' },
];

function formatSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  if (bytes >= 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${bytes} B`;
}

interface ScanIssue {
  rule: string;
  file: string;
  detail: string;
  line?: number;
  level?: string;
}

interface VersionRow {
  id: number;
  version: string;
  file_size: number;
  scan_verdict: string;
  scan_report: { passed: boolean; verdict?: string; issues: ScanIssue[]; stats?: { entryFile?: string | null; fileCount?: number; scannedTextFiles?: number } } | null;
  status: string;
  review_note: string;
  created_at: string;
}

export default function WorkshopPage() {
  const router = useRouter();
  const [games, setGames] = useState<WorkshopGame[]>([]);
  const [loading, setLoading] = useState(true);
  const [notLogin, setNotLogin] = useState(false);
  const [statusFilter, setStatusFilter] = useState('');
  const [acting, setActing] = useState(0);
  const [toast, setToast] = useState('');
  const [versionGame, setVersionGame] = useState<WorkshopGame | null>(null);
  const [versions, setVersions] = useState<VersionRow[]>([]);
  const [versionsLoading, setVersionsLoading] = useState(false);

  const openVersions = async (g: WorkshopGame) => {
    setVersionGame(g);
    setVersions([]);
    setVersionsLoading(true);
    try {
      const res = await fetch(`/api/workshop/games/${g.id}/versions`, {
        headers: { Authorization: `Bearer ${getAuthToken() || ''}` },
      });
      const json = await res.json();
      if (json.success) setVersions(json.data?.list || []);
      else showToast(json.error || '加载版本失败');
    } catch {
      showToast('网络错误');
    } finally {
      setVersionsLoading(false);
    }
  };

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2500);
  };

  const load = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setNotLogin(true);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/workshop/games', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        setNotLogin(true);
        return;
      }
      const json = await res.json();
      if (json.success) setGames(json.data?.list || []);
    } catch (e) {
      console.error('加载我的作品失败', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (id: number, action: 'submit' | 'unpublish') => {
    setActing(id);
    try {
      const res = await fetch(`/api/workshop/games/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${getAuthToken() || ''}` },
        body: JSON.stringify({ action }),
      });
      const json = await res.json();
      if (json.success) {
        showToast(json.data?.message || '操作成功');
        load();
      } else {
        showToast(json.error || '操作失败');
      }
    } catch {
      showToast('网络错误');
    } finally {
      setActing(0);
    }
  };

  const remove = async (id: number) => {
    if (!confirm('确定删除该作品吗？删除后不可恢复。')) return;
    setActing(id);
    try {
      const res = await fetch(`/api/workshop/games/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${getAuthToken() || ''}` },
      });
      const json = await res.json();
      if (json.success) {
        showToast('作品已删除');
        load();
      } else {
        showToast(json.error || '删除失败');
      }
    } catch {
      showToast('网络错误');
    } finally {
      setActing(0);
    }
  };

  const filtered = statusFilter ? games.filter((g) => g.status === statusFilter) : games;

  return (
    <ResponsiveLayout title="创作工坊">
      <div className="min-h-screen bg-[#0f1117] text-[#e5e7eb] pb-20 lg:pb-0">
        {/* Header */}
        <div className="border-b border-[#23272f]">
          <div className="max-w-5xl mx-auto px-4 py-6">
            <h1 className="text-2xl font-bold text-[#f9fafb] mb-1">创作工坊</h1>
            <p className="text-sm text-[#6b7280]">零代码创作你的游戏，上架分享给全社区</p>
          </div>
        </div>

        <div className="max-w-5xl mx-auto px-4 py-5 space-y-5">
          {/* GDevelop 三步指引 */}
          <div className="rounded-xl bg-gradient-to-r from-[#f59e0b]/12 via-[#181b22] to-[#181b22] border border-[#f59e0b]/20 p-5">
            <h2 className="text-base font-bold text-[#f9fafb] mb-4">三步上架你的游戏</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {STEPS.map((s, i) => (
                <div key={i} className="flex gap-3">
                  <div className="shrink-0 w-9 h-9 rounded-lg bg-[#f59e0b]/15 flex items-center justify-center text-[#f59e0b] font-bold text-sm relative">
                    {i + 1}
                    <svg className="w-4 h-4 absolute" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={s.icon} /></svg>
                    <span className="sr-only">{s.title}</span>
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#e5e7eb]">{s.title}</p>
                    <p className="mt-1 text-xs text-[#9ca3af] leading-relaxed">{s.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 上架 CTA */}
          <button
            onClick={() => {
              if (!getAuthToken()) {
                clearAuthAndRedirect('请先登录后提交作品');
                return;
              }
              router.push('/workshop/upload');
            }}
            className="w-full py-3.5 rounded-xl bg-[#f59e0b] text-[#0f1117] text-sm font-semibold hover:bg-[#fbbf24] active:scale-[0.99] transition-all flex items-center justify-center gap-2"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" /></svg>
            上传 zip 提交上架
          </button>

          {/* 我的作品 */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold text-[#f9fafb]">我的作品</h2>
              {!notLogin && (
                <div className="flex gap-1 p-1 bg-[#181b22] border border-[#23272f] rounded-lg overflow-x-auto max-w-[70%]">
                  {[
                    ['', '全部'],
                    ['pending', '审核中'],
                    ['online', '已上架'],
                    ['rejected', '未通过'],
                    ['draft', '草稿'],
                  ].map(([key, label]) => (
                    <button
                      key={key}
                      onClick={() => setStatusFilter(key)}
                      className={`px-2.5 py-1 rounded-md text-xs whitespace-nowrap transition-colors ${statusFilter === key ? 'bg-[#f59e0b]/15 text-[#f59e0b]' : 'text-[#9ca3af] hover:text-[#e5e7eb]'}`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {loading ? (
              <div className="text-center py-14 text-[#6b7280]">加载中...</div>
            ) : notLogin ? (
              <div className="text-center py-14">
                <p className="text-[#6b7280] mb-4">登录后查看和管理你的作品</p>
                <button
                  onClick={() => clearAuthAndRedirect()}
                  className="px-4 py-2 rounded-lg bg-[#f59e0b] text-[#0f1117] text-sm font-medium hover:bg-[#fbbf24] transition-colors"
                >
                  去登录
                </button>
              </div>
            ) : filtered.length === 0 ? (
              <div className="text-center py-14 text-[#6b7280] text-sm">
                {statusFilter ? '该状态下暂无作品' : '还没有作品，从上方三步指引开始创作吧'}
              </div>
            ) : (
              <div className="space-y-3">
                {filtered.map((g) => (
                  <div key={g.id} className="bg-[#181b22] border border-[#23272f] rounded-xl p-4">
                    <div className="flex gap-4">
                      <div className="w-24 h-16 rounded-lg overflow-hidden shrink-0 bg-[#1a1f2b]">
                        <GameCover src={g.cover_url} name={g.name} className="!text-lg" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className="text-sm font-semibold text-[#f9fafb] truncate cursor-pointer hover:text-[#f59e0b] transition-colors"
                            onClick={() => g.status === 'online' && router.push(`/games/${g.slug}`)}
                          >
                            {g.name}
                          </span>
                          <span className={`px-2 py-0.5 rounded text-xs font-medium ${STATUS_BADGE[g.status] || STATUS_BADGE.draft}`}>
                            {gameStatusLabel(g.status)}
                          </span>
                          <span className="text-xs text-[#6b7280]">v{g.version}</span>
                        </div>
                        <p className="mt-1 text-xs text-[#6b7280] truncate">
                          {categoryLabel(g.category)} · {formatSize(g.file_size)} · {g.play_count} 游玩 · {g.like_count} 点赞
                        </p>
                        {g.status === 'rejected' && g.review_note && (
                          <p className="mt-1.5 text-xs text-red-400/90 bg-red-500/10 border border-red-500/20 rounded-md px-2 py-1">
                            未通过原因：{g.review_note}
                          </p>
                        )}
                      </div>
                      {/* 操作 */}
                      <div className="shrink-0 flex flex-col sm:flex-row gap-1.5">
                        {(g.status === 'draft' || g.status === 'rejected') && (
                          <button
                            onClick={() => act(g.id, 'submit')}
                            disabled={acting === g.id}
                            className="px-3 py-1.5 rounded-md bg-[#f59e0b] text-[#0f1117] text-xs font-medium hover:bg-[#fbbf24] disabled:opacity-50 transition-all"
                          >
                            重新提交
                          </button>
                        )}
                        {g.status === 'online' && (
                          <button
                            onClick={() => act(g.id, 'unpublish')}
                            disabled={acting === g.id}
                            className="px-3 py-1.5 rounded-md bg-[#23272f] text-[#9ca3af] text-xs hover:text-[#e5e7eb] disabled:opacity-50 transition-colors"
                          >
                            下架
                          </button>
                        )}
                        {(g.status === 'draft' || g.status === 'rejected') && (
                          <button
                            onClick={() => remove(g.id)}
                            disabled={acting === g.id}
                            className="px-3 py-1.5 rounded-md bg-[#23272f] text-red-400/80 text-xs hover:text-red-400 disabled:opacity-50 transition-colors"
                          >
                            删除
                          </button>
                        )}
                        <button
                          onClick={() => openVersions(g)}
                          className="px-3 py-1.5 rounded-md bg-[#23272f] text-[#9ca3af] text-xs hover:text-[#e5e7eb] transition-colors whitespace-nowrap"
                        >
                          版本记录
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* 版本记录抽屉（含安检报告四要素 / 拒绝原因） */}
        {versionGame && (
          <div className="fixed inset-0 z-[9998] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4" onClick={() => setVersionGame(null)}>
            <div className="bg-[#181b22] border border-[#23272f] rounded-xl w-full max-w-xl max-h-[85vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
              <div className="sticky top-0 bg-[#181b22] border-b border-[#23272f] px-5 py-3.5 flex items-center justify-between">
                <h3 className="text-base font-bold text-[#f9fafb]">版本记录 · {versionGame.name}</h3>
                <button onClick={() => setVersionGame(null)} className="text-[#6b7280] hover:text-[#e5e7eb]">
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
                </button>
              </div>
              <div className="p-5 space-y-3">
                {versionsLoading && <div className="text-center py-8 text-sm text-[#6b7280]">加载中...</div>}
                {!versionsLoading && versions.length === 0 && (
                  <div className="text-center py-8 text-sm text-[#6b7280]">暂无版本记录</div>
                )}
                {versions.map((v) => (
                  <div key={v.id} className="bg-[#0f1117] border border-[#23272f] rounded-lg p-3.5 space-y-2">
                    <div className="flex items-center justify-between flex-wrap gap-1.5">
                      <p className="text-sm font-semibold text-[#f9fafb]">
                        v{v.version}
                        <span className={`ml-2 px-1.5 py-0.5 rounded text-[10px] font-normal ${
                          v.status === 'live' ? 'bg-emerald-500/15 text-emerald-400'
                          : v.status === 'pending_review' ? 'bg-amber-500/15 text-amber-400'
                          : v.status === 'archived' ? 'bg-[#23272f] text-[#9ca3af]'
                          : 'bg-red-500/15 text-red-400'
                        }`}>
                          {v.status === 'live' ? '线上版本' : v.status === 'pending_review' ? '等待审核' : v.status === 'archived' ? '历史归档' : v.status === 'rejected' ? '未通过' : v.status}
                        </span>
                      </p>
                      <p className="text-[10px] text-[#6b7280]">{String(v.created_at).slice(0, 19).replace('T', ' ')}</p>
                    </div>
                    {v.scan_report && (
                      <p className="text-xs text-[#6b7280]">
                        安检结论：
                        <span className={v.scan_report.passed ? (v.scan_report.verdict === 'warning' ? 'text-amber-400' : 'text-emerald-400') : 'text-red-400'}>
                          {v.scan_report.passed ? (v.scan_report.verdict === 'warning' ? '警告通过' : '通过') : '拒绝'}
                        </span>
                        （{v.scan_report.stats?.fileCount || 0} 文件）
                      </p>
                    )}
                    {v.status === 'rejected' && v.review_note && (
                      <p className="text-xs text-red-400/90 bg-red-500/10 border border-red-500/20 rounded-md px-2 py-1">
                        拒绝原因：{v.review_note}
                      </p>
                    )}
                    {v.scan_report && v.scan_report.issues.length > 0 && (
                      <div className="max-h-44 overflow-y-auto">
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
                            {v.scan_report.issues.map((it, i) => (
                              <tr key={i} className="border-t border-[#23272f] align-top">
                                <td className="py-1.5 pr-2 font-mono text-[#e5e7eb] whitespace-nowrap">{it.rule}</td>
                                <td className="py-1.5 pr-2">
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
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {toast && (
          <div className="fixed top-16 left-1/2 -translate-x-1/2 bg-[#181b22] border border-[#f59e0b]/40 text-[#e5e7eb] px-4 py-2 rounded-lg shadow-lg z-[9999] text-sm">
            {toast}
          </div>
        )}
      </div>
      <BottomNavigation />
    </ResponsiveLayout>
  );
}
