'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Suspense } from 'react';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import { useIsDesktop } from '@/hooks/use-device';
import { OAUTH_PERMISSIONS } from '@/lib/oauth/utils';
import { 
  ShieldIcon, 
  LoadingIcon,
} from '@/components/icons';
import { Lock, AlertCircle, ArrowRight, ShieldCheck } from 'lucide-react';

function ConfirmPageContent() {
  const params = useParams();
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const code = params.code as string;

  const [loading, setLoading] = useState(true);
  const [confirming, setConfirming] = useState(false);
  const [pendingInfo, setPendingInfo] = useState<{ appName: string; description: string; permissions: string[]; [key: string]: unknown } | null>(null);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ appName: string; permissionLabels: string[]; [key: string]: unknown } | null>(null);
  const [user, setUser] = useState<{ username: string; [key: string]: unknown } | null>(null);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    const token = localStorage.getItem('token');
    if (!userStr || !token) {
      if (userStr && !token) {
        localStorage.removeItem('user');
      }
      const currentUrl = `/oauth/confirm/${code}`;
      window.location.href = `/?redirect=${encodeURIComponent(currentUrl)}`;
      return;
    }
    setUser(JSON.parse(userStr));
  }, [code]);

  const fetchPendingInfo = useCallback(async () => {
    if (!user) return;
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      const res = await fetch('/api/user/oauth/pending', {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        const found = data.pending.find((p: { code: string }) => p.code === code);
        if (found) {
          setPendingInfo(found);
          setError('');
        } else {
          setError('未找到对应的待确认授权，可能已过期或已处理');
        }
      } else {
        setError(data.error || '获取授权信息失败');
      }
    } catch {
      setError('网络错误，请重试');
    } finally {
      setLoading(false);
    }
  }, [code, user]);

  useEffect(() => {
    if (user) fetchPendingInfo();
  }, [user, fetchPendingInfo]);

  const handleConfirm = async () => {
    if (!user) return;
    const token = localStorage.getItem('token');
    if (!token) {
      const currentUrl = `/oauth/confirm/${code}`;
      window.location.href = `/?redirect=${encodeURIComponent(currentUrl)}`;
      return;
    }
    setConfirming(true);
    try {
      const res = await fetch(`/api/user/oauth/confirm/${code}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ action: 'confirm' }),
      });
      const data = await res.json();
      if (data.success) {
        setResult(data.binding);
      } else {
        setError(data.error || '确认绑定失败');
      }
    } catch {
      setError('网络错误，请重试');
    } finally {
      setConfirming(false);
    }
  };

  const handleReject = async () => {
    if (!user) return;
    const token = localStorage.getItem('token');
    if (!token) {
      const currentUrl = `/oauth/confirm/${code}`;
      window.location.href = `/?redirect=${encodeURIComponent(currentUrl)}`;
      return;
    }
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/user/oauth/confirm/${code}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ action: 'reject' }),
      });
      const data = await res.json();
      if (data.success) {
        setError('已拒绝授权');
      } else {
        setError(data.error || '操作失败');
      }
    } catch {
      setError('网络错误');
    } finally {
      setConfirming(false);
    }
  };

  // ===================== 桌面端布局 =====================
  if (isDesktop) {
    return (
      <ResponsiveLayout user={user} title="授权确认">
        <div className="min-h-screen bg-[#f8f9fa] flex items-start justify-center pt-12 px-4">
          <div className="w-full max-w-lg">
            <div className="lg-card rounded-2xl overflow-hidden">
              {loading ? (
                <div className="py-20 flex flex-col items-center justify-center">
                  <LoadingIcon size={32} className="animate-spin text-[#6b7280]" />
                  <p className="text-sm text-[#6b7280] mt-3">正在加载授权信息...</p>
                </div>
              ) : result ? (
                /* 授权成功 */
                <div className="py-16 flex flex-col items-center justify-center px-6">
                  <div className="w-14 h-14 bg-green-500/15 rounded-full flex items-center justify-center mb-4">
                    <ShieldCheck size={28} className="text-green-400" />
                  </div>
                  <p className="text-base font-bold text-[#f9fafb] mb-1">授权成功</p>
                  <p className="text-sm text-[#9ca3af] mb-4">已成功绑定「{result.appName}」</p>
                  <div className="lg-soft rounded-xl p-4 mb-4 w-full">
                    <div className="text-xs text-[#6b7280] mb-2">授权权限</div>
                    <div className="flex flex-wrap gap-1.5">
                      {result.permissionLabels?.map((label: string, i: number) => (
                        <span key={i} className="px-2 py-1 bg-blue-500/10 text-blue-400 text-xs font-medium rounded-md">
                          {label}
                        </span>
                      ))}
                    </div>
                  </div>
                  <button
                    onClick={() => router.push('/settings/oauth')}
                    className="w-full py-2.5 bg-gray-900 text-white text-sm font-medium rounded-xl hover:bg-gray-800 transition-colors"
                  >
                    管理我的授权
                  </button>
                </div>
              ) : error && !pendingInfo ? (
                /* 错误 */
                <div className="py-16 flex flex-col items-center justify-center px-6">
                  <div className="w-14 h-14 bg-red-500/15 rounded-full flex items-center justify-center mb-4">
                    <AlertCircle size={28} className="text-red-500" />
                  </div>
                  <p className="text-base font-bold text-[#f9fafb] mb-1">
                    {error.includes('拒绝') ? '已拒绝授权' : '授权失败'}
                  </p>
                  <p className="text-xs text-[#9ca3af] text-center mb-4">{error}</p>
                  <button
                    onClick={() => router.push('/home')}
                    className="px-6 py-2.5 bg-gray-900 text-white text-sm font-medium rounded-xl"
                  >
                    返回首页
                  </button>
                </div>
              ) : (
                /* 确认页面 */
                <>
                  <div className="bg-gray-900 px-6 py-4 flex items-center gap-3">
                    <div className="w-8 h-8 bg-[#181b22]/10 rounded-lg flex items-center justify-center">
                      <Lock size={16} className="text-white" />
                    </div>
                    <div>
                      <p className="text-white text-sm font-medium">第三方应用请求授权</p>
                      <p className="text-white/60 text-xs">请确认是否授权以下应用访问你的信息</p>
                    </div>
                  </div>

                  <div className="p-6 space-y-5">
                    {/* 应用 → 用户 */}
                    <div className="flex items-center gap-4">
                      <div className="flex-1 flex items-center gap-3 lg-soft rounded-xl p-3">
                        <div className="w-10 h-10 bg-blue-500/15 rounded-xl flex items-center justify-center flex-shrink-0">
                          <span className="text-blue-400 font-bold">
                            {(pendingInfo?.appName || '?').charAt(0)}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#f9fafb] truncate">
                            {pendingInfo?.appName || '未知应用'}
                          </p>
                          {pendingInfo?.description && (
                            <p className="text-xs text-[#9ca3af] truncate">{pendingInfo.description}</p>
                          )}
                        </div>
                      </div>
                      <ArrowRight size={20} className="text-[#6b7280] flex-shrink-0" />
                      <div className="flex-1 flex items-center gap-3 lg-soft rounded-xl p-3">
                        <div className="w-10 h-10 bg-green-500/15 rounded-xl flex items-center justify-center flex-shrink-0">
                          <span className="text-green-400 font-bold text-sm">
                            {user?.username?.charAt(0) || 'U'}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#f9fafb] truncate">{user?.username}</p>
                          <p className="text-xs text-[#9ca3af]">论坛账号</p>
                        </div>
                      </div>
                    </div>

                    {/* 权限列表 */}
                    {pendingInfo && pendingInfo.permissions && pendingInfo.permissions.length > 0 && (
                      <div>
                        <p className="text-xs text-[#9ca3af] mb-3">该应用将获得以下权限</p>
                        <div className="space-y-2">
                          {pendingInfo.permissions.map((perm: string) => {
                            const config = OAUTH_PERMISSIONS[perm as keyof typeof OAUTH_PERMISSIONS];
                            return (
                              <div key={perm} className="flex items-start gap-2.5 p-2.5 bg-amber-500/10 border border-amber-500/20 rounded-lg">
                                <div className="w-5 h-5 bg-amber-400 rounded flex items-center justify-center flex-shrink-0 mt-0.5">
                                  <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                                    <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                  </svg>
                                </div>
                                <div>
                                  <p className="text-sm font-medium text-[#f9fafb]">{config?.label || perm}</p>
                                  <p className="text-xs text-[#9ca3af]">{config?.description || '未知权限'}</p>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* 安全提示 */}
                    <div className="flex items-start gap-2 text-xs text-[#9ca3af] lg-soft rounded-lg p-3">
                      <ShieldIcon size={14} className="text-[#6b7280] mt-0.5 flex-shrink-0" />
                      <span>确认后，该应用可长期获取你授权的信息。你可以随时在「设置 → 第三方授权」中解除绑定。</span>
                    </div>

                    {/* 按钮 */}
                    <div className="flex gap-3">
                      <button
                        onClick={handleReject}
                        disabled={confirming}
                        className="flex-1 py-3 bg-[#23272f] text-[#e5e7eb] rounded-xl text-sm font-medium hover:bg-[#2d323c] disabled:opacity-50 transition-colors"
                      >
                        拒绝
                      </button>
                      <button
                        onClick={handleConfirm}
                        disabled={confirming}
                        className="flex-[2] py-3 bg-gray-900 text-white rounded-xl text-sm font-bold disabled:opacity-50 hover:bg-gray-800 transition-colors flex items-center justify-center gap-2 shadow-lg"
                      >
                        {confirming ? (
                          <><LoadingIcon size={16} className="animate-spin" /> 确认中...</>
                        ) : (
                          <>
                            <ShieldCheck size={16} />
                            确认授权
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>

            <p className="text-center text-xs text-[#6b7280] mt-4">
              <Lock size={10} className="inline mr-1" />
              安全连接 · 数据传输加密 · 你可以随时撤回授权
            </p>
          </div>
        </div>
      </ResponsiveLayout>
    );
  }

  // ===================== 移动端布局 =====================
  return (
    <ResponsiveLayout user={user} title="授权确认">
      <div className="min-h-screen bg-[#0f1117] pb-6">
        {loading ? (
          <div className="py-20 flex flex-col items-center">
            <LoadingIcon size={32} className="animate-spin text-[#6b7280]" />
            <p className="text-sm text-[#6b7280] mt-3">正在加载...</p>
          </div>
        ) : result ? (
          <div className="py-16 flex flex-col items-center px-6">
            <div className="w-14 h-14 bg-green-500/15 rounded-full flex items-center justify-center mb-4">
              <ShieldCheck size={28} className="text-green-400" />
            </div>
            <p className="text-base font-bold text-[#f9fafb] mb-1">授权成功</p>
            <p className="text-sm text-[#9ca3af] mb-4">已成功绑定「{result.appName}」</p>
            <div className="lg-card rounded-xl p-4 mb-4 w-full">
              <div className="text-xs text-[#6b7280] mb-2">授权权限</div>
              <div className="flex flex-wrap gap-1.5">
                {result.permissionLabels?.map((label: string, i: number) => (
                  <span key={i} className="px-2 py-1 bg-blue-500/10 text-blue-400 text-xs font-medium rounded-md">
                    {label}
                  </span>
                ))}
              </div>
            </div>
            <button
              onClick={() => router.push('/settings/oauth')}
              className="w-full max-w-xs py-2.5 bg-gray-900 text-white text-sm font-medium rounded-xl"
            >
              管理我的授权
            </button>
          </div>
        ) : error && !pendingInfo ? (
          <div className="py-16 flex flex-col items-center px-6">
            <div className="w-14 h-14 bg-red-500/15 rounded-full flex items-center justify-center mb-4">
              <AlertCircle size={28} className="text-red-500" />
            </div>
            <p className="text-lg font-bold text-[#f9fafb] mb-2">
              {error.includes('拒绝') ? '已拒绝授权' : '授权失败'}
            </p>
            <p className="text-sm text-[#9ca3af] mb-6 text-center">{error}</p>
            <button onClick={() => router.push('/home')} className="px-6 py-2.5 bg-gray-900 text-white text-sm font-medium rounded-xl">
              返回首页
            </button>
          </div>
        ) : (
          <>
            <div className="bg-gray-900 px-5 py-4 flex items-center gap-3">
              <div className="w-8 h-8 bg-[#181b22]/10 rounded-lg flex items-center justify-center">
                <Lock size={16} className="text-white" />
              </div>
              <div>
                <p className="text-white text-sm font-medium">第三方应用请求授权</p>
                <p className="text-white/60 text-xs">请确认是否授权</p>
              </div>
            </div>

            <div className="px-4 py-5 space-y-5">
              {/* 应用 → 用户 */}
              <div className="flex items-center gap-3">
                <div className="flex-1 flex items-center gap-2.5 bg-[#181b22] rounded-xl p-3 shadow-sm">
                  <div className="w-9 h-9 bg-blue-500/15 rounded-lg flex items-center justify-center flex-shrink-0">
                    <span className="text-blue-400 font-bold text-sm">
                      {(pendingInfo?.appName || '?').charAt(0)}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#f9fafb] truncate">
                      {pendingInfo?.appName || '未知应用'}
                    </p>
                    {pendingInfo?.description && (
                      <p className="text-xs text-[#9ca3af] truncate">{pendingInfo.description}</p>
                    )}
                  </div>
                </div>
                <ArrowRight size={18} className="text-[#6b7280] flex-shrink-0" />
                <div className="flex-1 flex items-center gap-2.5 bg-[#181b22] rounded-xl p-3 shadow-sm">
                  <div className="w-9 h-9 bg-green-500/15 rounded-lg flex items-center justify-center flex-shrink-0">
                    <span className="text-green-400 font-bold text-sm">{user?.username?.charAt(0) || 'U'}</span>
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#f9fafb] truncate">{user?.username}</p>
                    <p className="text-xs text-[#9ca3af]">论坛账号</p>
                  </div>
                </div>
              </div>

              {/* 权限列表 */}
              {pendingInfo && pendingInfo.permissions && pendingInfo.permissions.length > 0 && (
                <div>
                  <p className="text-xs text-[#9ca3af] mb-2">请求以下权限</p>
                  <div className="space-y-2">
                    {pendingInfo.permissions.map((perm: string) => {
                      const config = OAUTH_PERMISSIONS[perm as keyof typeof OAUTH_PERMISSIONS];
                      return (
                        <div key={perm} className="flex items-start gap-2.5 p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl">
                          <div className="w-5 h-5 bg-amber-400 rounded flex items-center justify-center flex-shrink-0 mt-0.5">
                            <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                            </svg>
                          </div>
                          <div>
                            <p className="text-sm font-medium text-[#f9fafb]">{config?.label || perm}</p>
                            <p className="text-xs text-[#9ca3af]">{config?.description || '未知权限'}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* 安全提示 */}
              <div className="flex items-start gap-2 text-xs text-[#9ca3af] bg-[#181b22] rounded-xl p-3 shadow-sm">
                <ShieldIcon size={14} className="text-[#6b7280] mt-0.5 flex-shrink-0" />
                <span>确认后，该应用可长期获取你授权的信息。你可以随时在「设置 → 第三方授权」中解除绑定。</span>
              </div>

              {/* 按钮 */}
              <div className="flex gap-3">
                <button
                  onClick={handleReject}
                  disabled={confirming}
                  className="flex-1 py-3 bg-[#23272f] text-[#e5e7eb] rounded-xl text-sm font-medium disabled:opacity-50"
                >
                  拒绝
                </button>
                <button
                  onClick={handleConfirm}
                  disabled={confirming}
                  className="flex-[2] py-3 bg-gray-900 text-white rounded-xl text-sm font-bold disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {confirming ? (
                    <><LoadingIcon size={16} className="animate-spin" /> 确认中...</>
                  ) : (
                    <>
                      <ShieldCheck size={16} />
                      确认授权
                    </>
                  )}
                </button>
              </div>

              <p className="text-center text-xs text-[#6b7280]">
                <Lock size={10} className="inline mr-1" />
                安全连接 · 你可以随时撤回授权
              </p>
            </div>
          </>
        )}
      </div>
    </ResponsiveLayout>
  );
}

export default function ConfirmPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-2 border-[#2d323c] border-t-gray-900 rounded-full" />
      </div>
    }>
      <ConfirmPageContent />
    </Suspense>
  );
}
