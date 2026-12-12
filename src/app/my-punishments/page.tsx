'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ShieldAlert, Clock, Info, Gavel, ShieldCheck } from 'lucide-react';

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

function typeBadge(type: string) {
  if (type === 'ban') return 'bg-red-500/15 text-red-300 border-red-500/30';
  if (type === 'restrict') return 'bg-amber-500/15 text-amber-300 border-amber-500/30';
  return 'bg-[#23272f] text-[#9ca3af] border-[#2d323c]';
}

function progressOf(item: PunishmentItem): number {
  if (item.isPermanent) return 100;
  const expires = new Date(item.expiresAtText.replace(' ', 'T')).getTime();
  if (!Number.isFinite(expires)) return 0;
  const total = 24 * 60 * 60 * 1000;
  const remaining = Math.max(0, expires - Date.now());
  return Math.min(100, Math.round((remaining / total) * 100));
}

export default function MyPunishmentsPage() {
  const [data, setData] = useState<MyPunishmentsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const load = async () => {
      try {
        const userStr = localStorage.getItem('user');
        const headers: Record<string, string> = {};
        if (userStr) {
          const user = JSON.parse(userStr);
          const token = user.token || localStorage.getItem('token') || '';
          if (token) headers.Authorization = `Bearer ${token}`;
        }
        const res = await fetch('/api/aegis/my-punishments', { headers });
        const json = await res.json();
        setData(json);
      } catch {
        setData({ isLoggedIn: false, active: [], history: [] });
      } finally {
        setLoading(false);
      }
    };
    load();
    const t = setInterval(load, 60 * 1000);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="min-h-screen bg-[#0f1117] text-[#e5e7eb]">
      <header className="sticky top-0 z-40 bg-[#0f1117]/90 backdrop-blur-md border-b border-[#23272f]">
        <div className="max-w-4xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link href="/profile" className="flex items-center gap-2 text-[#9ca3af] hover:text-[#f9fafb] transition-colors">
            <ShieldCheck className="w-5 h-5 text-amber-400" />
            <span className="font-semibold text-sm">烬火社区 · 处罚状态</span>
          </Link>
          <Link href="/profile" className="text-xs text-[#9ca3af] hover:text-white transition-colors">返回个人中心</Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        <div>
          <h1 className="text-xl font-bold text-[#f9fafb]">我的处罚状态</h1>
          <p className="text-sm text-[#9ca3af] mt-1">以下功能当前受到限制，到期后自动恢复</p>
        </div>

        {loading ? (
          <div className="bg-[#181b22] rounded-xl border border-[#23272f] p-8 text-center text-[#9ca3af] text-sm">加载中...</div>
        ) : !data?.isLoggedIn ? (
          <div className="bg-[#181b22] rounded-xl border border-[#23272f] p-8 text-center">
            <ShieldAlert className="w-10 h-10 text-[#6b7280] mx-auto mb-3" />
            <p className="text-sm text-[#9ca3af]">
              {(() => {
                try {
                  const u = JSON.parse(localStorage.getItem('user') || 'null');
                  return u && u.id ? '登录凭证已过期，请重新登录' : '登录后可查看自己的处罚状态';
                } catch {
                  return '登录后可查看自己的处罚状态';
                }
              })()}
            </p>
            <Link href="/login" className="inline-block mt-4 px-5 py-2 bg-amber-500 text-[#0f1117] rounded-lg text-sm font-medium hover:bg-amber-600 transition-colors">去登录</Link>
          </div>
        ) : (
          <>
            {/* 生效中的处罚 */}
            <section className="space-y-3">
              <h2 className="text-sm font-semibold text-[#f9fafb] flex items-center gap-2">
                <Gavel className="w-4 h-4 text-amber-400" />
                生效中的处罚
                <span className="text-[#6b7280] font-normal">({data.active.length})</span>
              </h2>
              {data.active.length === 0 ? (
                <div className="bg-[#181b22] rounded-xl border border-[#23272f] p-8 text-center">
                  <ShieldCheck className="w-10 h-10 text-green-500 mx-auto mb-3" />
                  <p className="text-sm text-[#9ca3af]">一切正常，当前没有任何生效中的处罚</p>
                </div>
              ) : (
                data.active.map((item) => (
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
                    <div className="space-y-1.5">
                      <div className="h-1.5 bg-[#23272f] rounded-full overflow-hidden">
                        <div className="h-full bg-amber-500 rounded-full transition-all" style={{ width: `${item.isPermanent ? 100 : progressOf(item)}%` }} />
                      </div>
                      <div className="flex justify-between text-xs text-[#6b7280]">
                        <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{item.isPermanent ? '永久限制' : `${item.expiresAtText} 自动恢复`}</span>
                        <span>{item.remainingText}</span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </section>

            {/* 历史处罚 */}
            <section className="space-y-3">
              <h2 className="text-sm font-semibold text-[#f9fafb]">历史处罚</h2>
              <div className="bg-[#181b22] rounded-xl border border-[#23272f] overflow-hidden">
                {data.history.length === 0 ? (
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
                      {data.history.slice(0, 10).map((item) => (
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
              <p className="text-xs text-[#6b7280]">历史处罚不影响账号权重，风险分随时间衰减恢复</p>
            </section>

            {/* 提示卡 */}
            <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 flex items-start gap-3">
              <Info className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
              <p className="text-sm text-amber-200/80">
                如认为处罚有误，可通过
                <Link href="/chat" className="text-amber-400 hover:text-amber-300 mx-1 underline underline-offset-2">聊天室</Link>
                联系管理员复核。
              </p>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
