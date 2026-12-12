'use client';

/**
 * AEGIS 安全中心（用户端）
 * 数据源：/api/aegis/my-punishments（处罚记录 v2）+ /api/aegis/check（功能限制 v2）
 */
import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ShieldAlert, ShieldCheck, Clock, Gavel, RefreshCw, Lock, LockOpen, Info,
} from 'lucide-react';
import { AEGIS_FEATURES } from '@/lib/aegis/feature-registry';

interface RestrictionInfo {
  isRestricted: boolean;
  reason?: string;
  riskLevel?: string;
  source?: string;
  remainingTime?: number | null;
  expiresAt?: string | null;
}

interface PunishmentItem {
  id: number | string;
  type: string;
  typeText: string;
  source: string;
  reason: string;
  featureNames: string[];
  isPermanent: boolean;
  remainingText: string;
  expiresAtText: string;
  createdAt: string;
  statusText?: string;
}

interface MyPunishmentsData {
  isLoggedIn: boolean;
  active: PunishmentItem[];
  history: PunishmentItem[];
}

const CATEGORY_NAMES: Record<string, string> = {
  content: '内容创作',
  social: '社交互动',
  ai: 'AI 功能',
  finance: '金融交易',
  admin: '管理操作',
  media: '媒体娱乐',
};

function typeBadge(type: string): string {
  if (type === 'ban') return 'bg-red-500/15 text-red-300 border-red-500/30';
  if (type === 'restrict') return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
  return 'bg-[#23272f] text-[#9ca3af] border-[#2d323c]';
}

function remainShort(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) return '永久';
  if (ms <= 0) return '已结束';
  const mins = Math.floor(ms / 60000);
  if (mins < 1) return '即将结束';
  if (mins < 60) return `剩 ${mins} 分钟`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `剩 ${hours} 小时 ${mins % 60} 分`;
  return `剩 ${Math.floor(hours / 24)} 天 ${hours % 24} 小时`;
}

function getAegisToken(): string {
  if (typeof window === 'undefined') return '';
  try {
    const user = JSON.parse(localStorage.getItem('user') || 'null');
    if (user && user.token) return user.token as string;
  } catch {
    /* ignore */
  }
  return localStorage.getItem('token') || '';
}

function hasLocalUser(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const u = JSON.parse(localStorage.getItem('user') || 'null');
    return !!(u && u.id);
  } catch {
    return false;
  }
}

export default function AegisPage() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [punishData, setPunishData] = useState<MyPunishmentsData | null>(null);
  const [restrictions, setRestrictions] = useState<Record<string, RestrictionInfo>>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const load = async (silent: boolean) => {
    if (silent) setRefreshing(true);
    try {
      const token = getAegisToken();
      const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {};
      const [punishRes, checkRes] = await Promise.all([
        fetch('/api/aegis/my-punishments', { headers }),
        fetch('/api/aegis/check', { headers }),
      ]);
      const punishJson = await punishRes.json();
      const checkJson = await checkRes.json();
      if (punishJson?.success) setPunishData(punishJson);
      else setPunishData({ isLoggedIn: false, active: [], history: [] });
      if (checkJson?.success && checkJson.restrictions) setRestrictions(checkJson.restrictions);
      else setRestrictions({});
      setErrorMsg(null);
    } catch {
      setErrorMsg('加载失败，请稍后重试');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    load(false);
    const t = setInterval(() => load(false), 60 * 1000);
    return () => clearInterval(t);
  }, []);

  const isLoggedIn = !!punishData?.isLoggedIn;
  const active = punishData?.active ?? [];
  const history = punishData?.history ?? [];
  const restrictedCount = AEGIS_FEATURES.filter((f) => restrictions[f.key]?.isRestricted).length;

  const categories = Array.from(new Set(AEGIS_FEATURES.map((f) => f.category)));

  return (
    <div className="min-h-screen bg-[#0f1117] text-[#e5e7eb]">
      <header className="sticky top-0 z-40 bg-[#0f1117]/90 backdrop-blur-md border-b border-[#23272f]">
        <div className="max-w-4xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link href="/profile" className="flex items-center gap-2 text-[#9ca3af] hover:text-[#f9fafb] transition-colors">
            <ShieldCheck className="w-5 h-5 text-amber-400" />
            <span className="font-semibold text-sm">烬火社区 · 安全中心</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link href="/my-punishments" className="text-xs text-[#9ca3af] hover:text-white transition-colors">处罚记录</Link>
            <button
              onClick={() => load(true)}
              disabled={refreshing}
              className="text-xs text-[#9ca3af] hover:text-white transition-colors flex items-center gap-1 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              刷新
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        <div>
          <h1 className="text-xl font-bold text-[#f9fafb]">AEGIS 安全中心</h1>
          <p className="text-sm text-[#9ca3af] mt-1">账号风险状态与功能限制一览</p>
        </div>

        {loading ? (
          <div className="bg-[#181b22] rounded-xl border border-[#23272f] p-8 text-center text-[#9ca3af] text-sm">加载中...</div>
        ) : errorMsg ? (
          <div className="bg-[#181b22] rounded-xl border border-[#23272f] p-8 text-center">
            <ShieldAlert className="w-10 h-10 text-[#ef4444] mx-auto mb-3" />
            <p className="text-sm text-[#9ca3af]">{errorMsg}</p>
          </div>
        ) : !isLoggedIn ? (
          <div className="bg-[#181b22] rounded-xl border border-[#23272f] p-8 text-center">
            <ShieldAlert className="w-10 h-10 text-[#6b7280] mx-auto mb-3" />
            <p className="text-sm text-[#9ca3af]">
              {hasLocalUser() ? '登录凭证已过期，请重新登录' : '登录后可查看账号安全状态'}
            </p>
            <Link href="/login" className="inline-block mt-4 px-5 py-2 bg-amber-500 text-[#0f1117] rounded-lg text-sm font-medium hover:bg-amber-600 transition-colors">去登录</Link>
          </div>
        ) : (
          <>
            {/* 状态总览 */}
            <div className={`rounded-xl border p-5 ${restrictedCount > 0 ? 'bg-amber-500/5 border-amber-500/30' : 'bg-emerald-500/5 border-emerald-500/30'}`}>
              <div className="flex items-center gap-3">
                {restrictedCount > 0 ? (
                  <ShieldAlert className="w-8 h-8 text-amber-400 shrink-0" />
                ) : (
                  <ShieldCheck className="w-8 h-8 text-emerald-500 shrink-0" />
                )}
                <div>
                  <p className="font-semibold text-[#f9fafb]">
                    {restrictedCount > 0 ? `${restrictedCount} 项功能受到限制` : '账号状态良好，全部功能可用'}
                  </p>
                  <p className="text-xs text-[#9ca3af] mt-0.5">
                    生效中处罚 {active.length} 条 · 历史处罚 {history.length} 条
                  </p>
                </div>
              </div>
            </div>

            {/* 生效中的处罚 */}
            <section className="space-y-3">
              <h2 className="text-sm font-semibold text-[#f9fafb] flex items-center gap-2">
                <Gavel className="w-4 h-4 text-amber-400" />
                生效中的处罚
                <span className="text-[#6b7280] font-normal">({active.length})</span>
              </h2>
              {active.length === 0 ? (
                <div className="bg-[#181b22] rounded-xl border border-[#23272f] p-6 text-center">
                  <p className="text-sm text-[#9ca3af]">当前没有任何生效中的处罚</p>
                </div>
              ) : (
                active.map((item) => (
                  <div key={item.id} className="bg-[#181b22] rounded-xl border border-[#23272f] shadow-lg shadow-black/20 p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium border ${typeBadge(item.type)}`}>{item.typeText}</span>
                        <span className="text-xs text-[#6b7280]">{item.source}</span>
                      </div>
                      <span className="text-xs text-[#9ca3af] whitespace-nowrap">{item.remainingText}</span>
                    </div>
                    <p className="text-sm text-[#e5e7eb]">{item.reason}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {item.featureNames.map((name) => (
                        <span key={name} className="px-2 py-0.5 rounded-full text-xs bg-amber-500/10 text-amber-300">{name}</span>
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-[#6b7280]">
                      <Clock className="w-3 h-3" />
                      <span>{item.isPermanent ? '永久限制' : `${item.expiresAtText} 自动恢复`}</span>
                    </div>
                  </div>
                ))
              )}
            </section>

            {/* 功能权限 */}
            <section className="space-y-3">
              <h2 className="text-sm font-semibold text-[#f9fafb] flex items-center gap-2">
                <Info className="w-4 h-4 text-amber-400" />
                功能权限
              </h2>
              {categories.map((cat) => (
                <div key={cat}>
                  <p className="text-xs text-[#6b7280] mb-2">{CATEGORY_NAMES[cat] ?? cat}</p>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                    {AEGIS_FEATURES.filter((f) => f.category === cat).map((f) => {
                      const info = restrictions[f.key];
                      const restricted = !!info?.isRestricted;
                      return (
                        <div
                          key={f.key}
                          className={`rounded-lg border px-3 py-2.5 ${restricted ? 'bg-red-500/5 border-red-500/25' : 'bg-[#181b22] border-[#23272f]'}`}
                        >
                          <div className="flex items-center gap-1.5">
                            {restricted ? (
                              <Lock className="w-3.5 h-3.5 text-red-400 shrink-0" />
                            ) : (
                              <LockOpen className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                            )}
                            <span className="text-sm text-[#e5e7eb] font-medium truncate">{f.name}</span>
                          </div>
                          <p className={`text-xs mt-1 ${restricted ? 'text-red-300' : 'text-[#6b7280]'} truncate`}>
                            {restricted ? `${info?.reason ?? '受到限制'} · ${remainShort(info?.remainingTime)}` : '正常使用'}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </section>

            {/* 历史处罚 */}
            <section className="space-y-3">
              <h2 className="text-sm font-semibold text-[#f9fafb]">历史处罚</h2>
              <div className="bg-[#181b22] rounded-xl border border-[#23272f] overflow-hidden">
                {history.length === 0 ? (
                  <p className="p-6 text-center text-sm text-[#9ca3af]">暂无历史处罚记录</p>
                ) : (
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-xs text-[#6b7280] border-b border-[#23272f]">
                        <th className="text-left px-4 py-2.5 font-medium">时间</th>
                        <th className="text-left px-4 py-2.5 font-medium">类型</th>
                        <th className="text-left px-4 py-2.5 font-medium">功能</th>
                        <th className="text-left px-4 py-2.5 font-medium">原因</th>
                        <th className="text-right px-4 py-2.5 font-medium">状态</th>
                      </tr>
                    </thead>
                    <tbody>
                      {history.slice(0, 10).map((item) => (
                        <tr key={item.id} className="border-b border-[#23272f]/60 last:border-0">
                          <td className="px-4 py-2.5 text-xs text-[#9ca3af] whitespace-nowrap">{item.createdAt?.slice(0, 16).replace('T', ' ')}</td>
                          <td className="px-4 py-2.5"><span className={`px-1.5 py-0.5 rounded text-xs border ${typeBadge(item.type)}`}>{item.typeText}</span></td>
                          <td className="px-4 py-2.5 text-xs text-[#9ca3af] max-w-28 truncate">{item.featureNames.join('、') || '—'}</td>
                          <td className="px-4 py-2.5 text-xs text-[#e5e7eb] max-w-40 truncate">{item.reason}</td>
                          <td className="px-4 py-2.5 text-right text-xs text-green-400">{item.statusText}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
