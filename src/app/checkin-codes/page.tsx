'use client';

/**
 * 签到激活码页面
 * - 每日签到领取激活码（一天一码，每码随机）
 * - 我的激活码列表 + 一键复制
 * - 管理员：App 接入凭证管理（APP_ID / APP_SECRET）
 */

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import { useIsDesktop } from '@/hooks/use-device';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';
import {
  GiftIcon,
  CopyIcon,
  CheckIcon,
  CalendarIcon,
  LockIcon,
  InfoIcon,
  ShieldIcon,
  SmartphoneIcon,
  RefreshIcon,
} from '@/components/icons';

// ===================== 类型 =====================
interface PageUser {
  id: number;
  username?: string;
  email?: string;
  avatar_url?: string;
  token?: string;
}

interface ActivationCode {
  id: number;
  code: string;
  feature: string;
  status: 'active' | 'locked' | 'redeemed';
  checkin_date: string;
  created_at: string;
  redeemed_at: string | null;
  lock_remaining_ms: number;
}

interface AppClient {
  id: number;
  app_id: string;
  app_secret: string;
  name: string;
  status: string;
  created_at: string;
}

// ===================== 工具 =====================
function getUserToken(): string {
  try {
    const stored = JSON.parse(localStorage.getItem('user') || 'null');
    if (stored && !stored.token) stored.token = localStorage.getItem('token') || '';
    return stored?.token || localStorage.getItem('token') || '';
  } catch {
    return localStorage.getItem('token') || '';
  }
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

// ===================== 主组件 =====================
export default function CheckinCodesPage() {
  const router = useRouter();
  const isDesktop = useIsDesktop();

  const [user, setUser] = useState<PageUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasCheckedInToday, setHasCheckedInToday] = useState(false);
  const [streakDays, setStreakDays] = useState(0);
  const [totalDays, setTotalDays] = useState(0);
  const [codes, setCodes] = useState<ActivationCode[]>([]);
  const [newCode, setNewCode] = useState<string | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  // 管理员凭证
  const [isAdmin, setIsAdmin] = useState(false);
  const [clients, setClients] = useState<AppClient[]>([]);
  const [showClients, setShowClients] = useState(false);

  const authHeaders = useCallback(
    () => ({ Authorization: `Bearer ${getUserToken()}`, 'Content-Type': 'application/json' }),
    []
  );

  const loadStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/checkin-codes', { headers: authHeaders() });
      if (res.status === 401) {
        router.push('/login');
        return;
      }
      const data = await res.json();
      if (data.success) {
        setHasCheckedInToday(!!data.hasCheckedInToday);
        setStreakDays(data.streakDays || 0);
        setTotalDays(data.totalDays || 0);
        setCodes(Array.isArray(data.codes) ? data.codes : []);
      }
    } catch {
      setMessage('加载失败，请刷新重试');
    }
  }, [authHeaders, router]);

  const loadClients = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/app-clients', { headers: authHeaders() });
      if (res.status === 403) {
        // 服务端鉴权为准：非管理员（或凭证过期）彻底隐藏凭证区块
        setIsAdmin(false);
        setClients([]);
        return;
      }
      const data = await res.json();
      if (data.success) setClients(data.clients || []);
    } catch {
      // 忽略
    }
  }, [authHeaders]);

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem('user') || 'null');
      setUser(stored);
      setIsAdmin(!!stored?.email && ADMIN_EMAILS.includes(stored.email));
    } catch {
      setUser(null);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!user) return;
    loadStatus();
    if (ADMIN_EMAILS.includes(user.email || '')) loadClients();
  }, [user, loadStatus, loadClients]);

  // ===================== 签到 =====================
  const handleCheckin = async () => {
    if (signingIn) return;
    setSigningIn(true);
    setMessage(null);
    try {
      const res = await fetch('/api/checkin-codes', { method: 'POST', headers: authHeaders() });
      const data = await res.json();
      if (res.status === 401) {
        router.push('/login');
        return;
      }
      if (data.success) {
        if (data.alreadyCheckedIn) {
          setMessage('今日已签到过，激活码今日已发放');
          setNewCode(data.code?.code || null);
        } else {
          setNewCode(data.code?.code || null);
          setMessage('签到成功！激活码已生成');
        }
        await loadStatus();
      } else {
        setMessage(data.error || '签到失败');
      }
    } catch {
      setMessage('网络异常，请重试');
    } finally {
      setSigningIn(false);
    }
  };

  // ===================== 复制 =====================
  const handleCopy = async (item: ActivationCode) => {
    const ok = await copyText(item.code);
    if (ok) {
      setCopiedId(item.id);
      setTimeout(() => setCopiedId(null), 1500);
    } else {
      setMessage('复制失败，请长按激活码手动复制');
    }
  };

  const handleCopyAllActive = async () => {
    const active = codes.filter((c) => c.status === 'active').map((c) => c.code);
    if (active.length === 0) {
      setMessage('当前没有可用的激活码');
      return;
    }
    const ok = await copyText(active.join('\n'));
    if (ok) setMessage(`已复制 ${active.length} 个可用激活码`);
  };

  // ===================== 管理员操作 =====================
  const clientAction = async (id: number, action: string) => {
    try {
      const res = await fetch('/api/admin/app-clients', {
        method: 'PATCH',
        headers: authHeaders(),
        body: JSON.stringify({ id, action }),
      });
      const data = await res.json();
      if (data.success) {
        setMessage(data.message || '操作成功');
        await loadClients();
      } else {
        setMessage(data.error || '操作失败');
      }
    } catch {
      setMessage('网络异常');
    }
  };

  const createClient = async () => {
    try {
      const res = await fetch('/api/admin/app-clients', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ name: '安卓应用' }),
      });
      const data = await res.json();
      if (data.success) {
        setMessage('客户端已创建，请保存密钥');
        await loadClients();
      } else {
        setMessage(data.error || '创建失败');
      }
    } catch {
      setMessage('网络异常');
    }
  };

  // ===================== 渲染辅助 =====================
  const statusBadge = (status: ActivationCode['status']) => {
    if (status === 'active') {
      return (
        <span className="px-2 py-0.5 rounded-full text-xs bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">
          可用
        </span>
      );
    }
    if (status === 'locked') {
      return (
        <span className="px-2 py-0.5 rounded-full text-xs bg-amber-500/10 text-amber-300 border border-amber-500/20">
          使用中
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded-full text-xs bg-[#23272f] text-[#9ca3af] border border-[#2d323c]">
        已核销
      </span>
    );
  };

  if (loading) {
    return (
      <ResponsiveLayout user={user} title="签到激活码">
        <div className="min-h-screen flex items-center justify-center">
          <div className="text-[#9ca3af] text-sm">加载中...</div>
        </div>
      </ResponsiveLayout>
    );
  }

  if (!user) {
    return (
      <ResponsiveLayout user={user} title="签到激活码">
        <div className="min-h-screen flex flex-col items-center justify-center gap-4 px-6">
          <GiftIcon size={40} />
          <div className="text-[#9ca3af] text-sm">登录后即可每日签到领取激活码</div>
          <button
            onClick={() => router.push('/login')}
            className="px-6 py-2.5 rounded-lg bg-amber-500 text-[#0f1117] font-medium text-sm hover:bg-amber-600 transition-colors"
          >
            去登录
          </button>
        </div>
      </ResponsiveLayout>
    );
  }

  const activeCount = codes.filter((c) => c.status === 'active').length;

  return (
    <ResponsiveLayout user={user} title="签到激活码">
      <div className="pb-20 lg:pb-0 max-w-2xl mx-auto px-4 py-5 space-y-4">
        {/* 移动端标题 */}
        {!isDesktop && (
          <div className="flex items-center gap-2 mb-1">
            <GiftIcon size={20} />
            <h1 className="text-lg font-bold text-[#f9fafb]">签到激活码</h1>
          </div>
        )}

        {/* 签到卡片 */}
        <div className="lg-card rounded-xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-1.5">
                <CalendarIcon size={16} />
                <span className="text-sm text-[#9ca3af]">连续</span>
                <span className="text-lg font-bold text-amber-400">{streakDays}</span>
                <span className="text-xs text-[#6b7280]">天</span>
              </div>
              <div className="w-px h-4 bg-[#2d323c]" />
              <div className="flex items-center gap-1.5">
                <span className="text-sm text-[#9ca3af]">累计</span>
                <span className="text-lg font-bold text-[#f9fafb]">{totalDays}</span>
                <span className="text-xs text-[#6b7280]">天</span>
              </div>
            </div>
            {hasCheckedInToday && (
              <span className="flex items-center gap-1 text-xs text-emerald-300">
                <CheckIcon size={14} />
                今日已签
              </span>
            )}
          </div>

          <button
            onClick={handleCheckin}
            disabled={signingIn || hasCheckedInToday}
            className={`w-full py-3 rounded-lg font-medium text-sm transition-colors flex items-center justify-center gap-2 ${
              hasCheckedInToday
                ? 'bg-[#23272f] text-[#6b7280] cursor-not-allowed'
                : 'bg-amber-500 text-[#0f1117] hover:bg-amber-600'
            }`}
          >
            <GiftIcon size={16} />
            {signingIn ? '签到中...' : hasCheckedInToday ? '今日已签到' : '每日签到 领取激活码'}
          </button>

          {/* 新生成的激活码 */}
          {newCode && (
            <div className="mt-4 p-4 rounded-lg bg-amber-500/10 border border-amber-500/20">
              <div className="text-xs text-amber-300 mb-2">今日激活码</div>
              <div className="flex items-center justify-between gap-3">
                <code className="font-mono text-lg font-bold tracking-wider text-[#f9fafb] select-all">
                  {newCode}
                </code>
                <button
                  onClick={async () => {
                    if (await copyText(newCode)) {
                      setMessage('激活码已复制到剪贴板');
                    }
                  }}
                  className="px-3 py-1.5 rounded-lg bg-amber-500 text-[#0f1117] text-xs font-medium hover:bg-amber-600 transition-colors flex items-center gap-1"
                >
                  <CopyIcon size={13} />
                  复制
                </button>
              </div>
            </div>
          )}

          {message && (
            <div className="mt-3 text-xs text-[#9ca3af] flex items-center gap-1.5">
              <InfoIcon size={13} />
              {message}
            </div>
          )}
        </div>

        {/* 我的激活码 */}
        <div className="lg-card rounded-xl p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-bold text-[#f9fafb]">
              我的激活码
              <span className="ml-2 text-xs font-normal text-[#6b7280]">
                {activeCount} 个可用
              </span>
            </h2>
            {codes.length > 0 && (
              <button
                onClick={handleCopyAllActive}
                className="text-xs text-amber-400 hover:text-amber-300 transition-colors flex items-center gap-1"
              >
                <CopyIcon size={13} />
                复制全部可用
              </button>
            )}
          </div>

          {codes.length === 0 ? (
            <div className="py-8 text-center text-sm text-[#6b7280]">
              还没有激活码，点击上方按钮完成今日签到
            </div>
          ) : (
            <div className="space-y-2">
              {codes.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#1a1f2b] border border-[#23272f]"
                >
                  <div className="min-w-0">
                    <code className="font-mono text-sm tracking-wider text-[#e5e7eb] select-all break-all">
                      {item.code}
                    </code>
                    <div className="mt-1 flex items-center gap-2 text-xs text-[#6b7280]">
                      <span>{item.checkin_date}</span>
                      {statusBadge(item.status)}
                      {item.status === 'redeemed' && item.redeemed_at && (
                        <span>核销于 {item.redeemed_at}</span>
                      )}
                    </div>
                  </div>
                  {item.status !== 'redeemed' && (
                    <button
                      onClick={() => handleCopy(item)}
                      className="flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center bg-[#23272f] text-[#9ca3af] hover:text-amber-400 hover:bg-[#2d323c] transition-colors"
                      title="复制激活码"
                    >
                      {copiedId === item.id ? (
                        <CheckIcon size={14} />
                      ) : (
                        <CopyIcon size={14} />
                      )}
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 使用说明 */}
        <div className="lg-card rounded-xl p-5">
          <h2 className="text-sm font-bold text-[#f9fafb] mb-3 flex items-center gap-1.5">
            <SmartphoneIcon size={15} />
            如何在安卓 App 中使用
          </h2>
          <ol className="space-y-2.5 text-xs text-[#9ca3af] leading-relaxed">
            <li className="flex gap-2">
              <span className="flex-shrink-0 w-4 h-4 rounded-full bg-amber-500/20 text-amber-400 text-[10px] flex items-center justify-center font-bold">
                1
              </span>
              在本社区完成每日签到，获得当日专属激活码
            </li>
            <li className="flex gap-2">
              <span className="flex-shrink-0 w-4 h-4 rounded-full bg-amber-500/20 text-amber-400 text-[10px] flex items-center justify-center font-bold">
                2
              </span>
              一键复制激活码，打开安卓 App，在解锁界面粘贴输入
            </li>
            <li className="flex gap-2">
              <span className="flex-shrink-0 w-4 h-4 rounded-full bg-amber-500/20 text-amber-400 text-[10px] flex items-center justify-center font-bold">
                3
              </span>
              App 验证通过即解锁对应功能；若功能运行出错，激活码自动恢复可用，不会被扣除
            </li>
          </ol>
          <div className="mt-3 pt-3 border-t border-[#23272f] text-xs text-[#6b7280] flex items-start gap-1.5">
            <LockIcon size={13} className="flex-shrink-0 mt-0.5" />
            每个激活码仅可核销一次；验证后 10 分钟内未确认将自动恢复可用。
          </div>
        </div>

        {/* 管理员：激活码管理后台入口 */}
        {isAdmin && (
          <button
            onClick={() => router.push('/admin/activation-codes')}
            className="lg-card w-full rounded-xl p-4 flex items-center justify-between hover:border-[#3d4450] transition-colors"
          >
            <span className="flex items-center gap-2 text-sm font-bold text-[#f9fafb]">
              <ShieldIcon size={15} />
              激活码管理后台
            </span>
            <span className="text-xs text-[#6b7280]">批量生成 / 追踪使用状态 →</span>
          </button>
        )}

        {/* 管理员：App 接入凭证 */}
        {isAdmin && (
          <div className="lg-card rounded-xl p-5">
            <button
              onClick={() => setShowClients((v) => !v)}
              className="w-full flex items-center justify-between text-sm font-bold text-[#f9fafb]"
            >
              <span className="flex items-center gap-1.5">
                <ShieldIcon size={15} />
                App 接入凭证（管理员）
              </span>
              <RefreshIcon size={14} className={`text-[#6b7280] transition-transform ${showClients ? 'rotate-180' : ''}`} />
            </button>

            {showClients && (
              <div className="mt-4 space-y-3">
                <button
                  onClick={createClient}
                  className="px-4 py-2 rounded-lg bg-[#23272f] text-[#e5e7eb] text-xs hover:bg-[#2d323c] transition-colors"
                >
                  新建客户端
                </button>
                {clients.map((c) => (
                  <div key={c.id} className="p-3 rounded-lg bg-[#1a1f2b] border border-[#23272f] space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#e5e7eb]">{c.name}</span>
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full ${
                          c.status === 'active'
                            ? 'bg-emerald-500/10 text-emerald-300'
                            : 'bg-red-500/10 text-red-300'
                        }`}
                      >
                        {c.status === 'active' ? '启用中' : '已禁用'}
                      </span>
                    </div>
                    <div className="text-xs text-[#9ca3af] font-mono break-all">
                      APP_ID: {c.app_id}
                    </div>
                    <div className="text-xs text-[#6b7280] font-mono break-all">
                      SECRET: {c.app_secret}
                    </div>
                    <div className="flex gap-2 pt-1">
                      <button
                        onClick={() => clientAction(c.id, c.status === 'active' ? 'disable' : 'enable')}
                        className="px-3 py-1 rounded bg-[#23272f] text-[#9ca3af] text-xs hover:bg-[#2d323c] transition-colors"
                      >
                        {c.status === 'active' ? '禁用' : '启用'}
                      </button>
                      <button
                        onClick={() => clientAction(c.id, 'reset_secret')}
                        className="px-3 py-1 rounded bg-[#23272f] text-[#9ca3af] text-xs hover:bg-[#2d323c] transition-colors"
                      >
                        重置密钥
                      </button>
                    </div>
                  </div>
                ))}
                <div className="text-xs text-[#6b7280]">
                  安卓接入文档见项目 docs/activation-api.md
                </div>
              </div>
            )}
          </div>
        )}

        {!isDesktop && <BottomNavigation />}
      </div>
    </ResponsiveLayout>
  );
}
