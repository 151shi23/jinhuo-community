'use client';

import { useEffect, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import { useIsDesktop } from '@/hooks/use-device';
import { 
  ShieldIcon, 
  LoadingIcon,
} from '@/components/icons';
import { Lock, AlertCircle, ArrowRight, ShieldCheck } from 'lucide-react';

interface AppInfo {
  appName: string;
  appUrl: string;
  description: string;
  permissions: { key: string; label: string; description: string }[];
}

function OAuthAuthorizeContent() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const isDesktop = useIsDesktop();

  const appKey = searchParams.get('appKey') || '';
  const redirectUri = searchParams.get('redirect_uri') || '';
  const scope = searchParams.get('scope') || '';
  const state = searchParams.get('state') || '';

  const [user, setUser] = useState<{ username: string; [key: string]: unknown } | null>(null);
  const [appInfo, setAppInfo] = useState<AppInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [authorizing, setAuthorizing] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [, setRedirectUrl] = useState('');
  const [alreadyBound, setAlreadyBound] = useState(false);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    const token = localStorage.getItem('token');
    if (!userStr || !token) {
      // 未登录或登录态失效 → 清理残留数据并跳转登录页
      if (userStr && !token) {
        localStorage.removeItem('user');
      }
      const currentUrl = window.location.pathname + window.location.search;
      window.location.href = `/?redirect=${encodeURIComponent(currentUrl)}`;
      return;
    }
    try {
      setUser(JSON.parse(userStr));
    } catch {
      localStorage.removeItem('user');
      localStorage.removeItem('token');
      const currentUrl = window.location.pathname + window.location.search;
      window.location.href = `/?redirect=${encodeURIComponent(currentUrl)}`;
    }
  }, []);

  useEffect(() => {
    if (!appKey) {
      setError('缺少 appKey 参数');
      setLoading(false);
      return;
    }
    // 加载应用信息
    const fetchAppInfo = async () => {
      try {
        const res = await fetch(`/api/oauth/app-info?appKey=${encodeURIComponent(appKey)}`);
        const data = await res.json();
        if (data.success) {
          setAppInfo(data.app);
        } else {
          setError(data.error || '应用不存在');
        }
      } catch {
        setError('网络错误');
      } finally {
        setLoading(false);
      }
    };
    fetchAppInfo();
  }, [appKey]);

  const handleAuthorize = async () => {
    const token = localStorage.getItem('token');
    if (!token) {
      // token 缺失或过期，需要重新登录
      const currentUrl = window.location.pathname + window.location.search;
      window.location.href = `/?redirect=${encodeURIComponent(currentUrl)}`;
      return;
    }

    setAuthorizing(true);
    try {
      const res = await fetch('/api/oauth/authorize', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          appKey,
          redirectUri,
          scope,
          state
        })
      });
      const data = await res.json();
      if (data.success) {
        setSuccess(true);
        setRedirectUrl(data.redirectUrl);
        setAlreadyBound(data.alreadyBound);
        // 1.5秒后跳转
        setTimeout(() => {
          window.location.href = data.redirectUrl;
        }, 1500);
      } else {
        // 如果是认证失败（token过期），引导用户重新登录
        if (res.status === 401 || data.error?.includes('登录') || data.error?.includes('令牌') || data.error?.includes('token')) {
          localStorage.removeItem('user');
          localStorage.removeItem('token');
          const currentUrl = window.location.pathname + window.location.search;
          window.location.href = `/?redirect=${encodeURIComponent(currentUrl)}`;
          return;
        }
        setError(data.error || '授权失败');
      }
    } catch {
      setError('网络错误');
    } finally {
      setAuthorizing(false);
    }
  };

  const handleDeny = () => {
    if (redirectUri) {
      const denyUrl = `${redirectUri}${redirectUri.includes('?') ? '&' : '?'}error=access_denied&error_description=User+denied+access`;
      window.location.href = denyUrl;
    } else {
      router.back();
    }
  };

  const formatRedirectHost = () => {
    try {
      return new URL(redirectUri).hostname;
    } catch {
      return redirectUri;
    }
  };

  // 确定要展示的权限列表
  const displayPermissions = appInfo
    ? (scope
      ? appInfo.permissions.filter(p => scope.split(',').map(s => s.trim()).includes(p.key))
      : appInfo.permissions)
    : [];

  // ===================== 桌面端布局 =====================
  if (isDesktop) {
    return (
      <ResponsiveLayout user={user} title="授权确认">
        <div className="min-h-screen bg-[#f8f9fa] flex items-start justify-center pt-12 px-4">
          <div className="w-full max-w-lg">
            {/* 授权卡片 */}
            <div className="lg-card rounded-2xl overflow-hidden">
              {loading ? (
                <div className="py-20 flex flex-col items-center justify-center">
                  <LoadingIcon size={32} className="animate-spin text-[#6b7280]" />
                  <p className="text-sm text-[#6b7280] mt-3">正在加载应用信息...</p>
                </div>
              ) : error && !appInfo ? (
                <div className="py-16 flex flex-col items-center justify-center px-6">
                  <div className="w-14 h-14 bg-red-500/15 rounded-full flex items-center justify-center mb-4">
                    <AlertCircle size={28} className="text-red-500" />
                  </div>
                  <p className="text-sm text-red-400 font-medium mb-2">授权失败</p>
                  <p className="text-xs text-[#9ca3af] text-center">{error}</p>
                </div>
              ) : success ? (
                <div className="py-16 flex flex-col items-center justify-center px-6">
                  <div className="w-14 h-14 bg-green-500/15 rounded-full flex items-center justify-center mb-4">
                    <ShieldCheck size={28} className="text-green-400" />
                  </div>
                  <p className="text-base font-bold text-[#f9fafb] mb-1">
                    {alreadyBound ? '已自动授权' : '授权成功'}
                  </p>
                  <p className="text-xs text-[#9ca3af] text-center">
                    正在跳转回 {formatRedirectHost()} ...
                  </p>
                </div>
              ) : (
                <>
                  {/* 顶部安全标识 */}
                  <div className="bg-gray-900 px-6 py-4 flex items-center gap-3">
                    <div className="w-8 h-8 bg-[#181b22]/10 rounded-lg flex items-center justify-center">
                      <Lock size={16} className="text-white" />
                    </div>
                    <div>
                      <p className="text-white text-sm font-medium">安全授权</p>
                      <p className="text-white/60 text-xs">此操作将授权第三方应用访问你的信息</p>
                    </div>
                  </div>

                  <div className="p-6 space-y-6">
                    {/* 应用信息 + 用户头像 连线 */}
                    <div className="flex items-center gap-4">
                      {/* 应用 */}
                      <div className="flex-1 flex items-center gap-3 lg-soft rounded-xl p-3">
                        <div className="w-10 h-10 bg-blue-500/15 rounded-xl flex items-center justify-center flex-shrink-0">
                          <span className="text-blue-400 font-bold">{appInfo?.appName?.charAt(0) || '?'}</span>
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#f9fafb] truncate">{appInfo?.appName}</p>
                          {appInfo?.description && (
                            <p className="text-xs text-[#9ca3af] truncate">{appInfo.description}</p>
                          )}
                        </div>
                      </div>

                      {/* 箭头 */}
                      <ArrowRight size={20} className="text-[#6b7280] flex-shrink-0" />

                      {/* 用户 */}
                      <div className="flex-1 flex items-center gap-3 lg-soft rounded-xl p-3">
                        <div className="w-10 h-10 bg-green-500/15 rounded-xl flex items-center justify-center flex-shrink-0">
                          <span className="text-green-400 font-bold text-sm">
                            {user?.username?.charAt(0) || 'U'}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-[#f9fafb] truncate">{user?.username || '用户'}</p>
                          <p className="text-xs text-[#9ca3af]">论坛账号</p>
                        </div>
                      </div>
                    </div>

                    {/* 权限列表 */}
                    {displayPermissions.length > 0 && (
                      <div>
                        <p className="text-xs text-[#9ca3af] mb-3">该应用将获得以下权限</p>
                        <div className="space-y-2">
                          {displayPermissions.map(perm => (
                            <div key={perm.key} className="flex items-start gap-2.5 p-2.5 bg-amber-500/10 border border-amber-500/20 rounded-lg">
                              <div className="w-5 h-5 bg-amber-400 rounded flex items-center justify-center flex-shrink-0 mt-0.5">
                                <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                </svg>
                              </div>
                              <div>
                                <p className="text-sm font-medium text-[#f9fafb]">{perm.label}</p>
                                <p className="text-xs text-[#9ca3af]">{perm.description}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* 安全提示 */}
                    <div className="flex items-start gap-2 text-xs text-[#9ca3af] lg-soft rounded-lg p-3">
                      <ShieldIcon size={14} className="text-[#6b7280] mt-0.5 flex-shrink-0" />
                      <span>授权后，{appInfo?.appName} 可以在未登录论坛时通过 access_token 读取你的上述信息。你可以随时在论坛设置中解除授权。</span>
                    </div>

                    {/* 按钮 */}
                    <div className="flex gap-3">
                      <button
                        onClick={handleDeny}
                        className="flex-1 py-3 bg-[#23272f] text-[#e5e7eb] rounded-xl text-sm font-medium hover:bg-[#2d323c] transition-colors"
                      >
                        拒绝
                      </button>
                      <button
                        onClick={handleAuthorize}
                        disabled={authorizing}
                        className="flex-[2] py-3 bg-gray-900 text-white rounded-xl text-sm font-bold disabled:opacity-50 hover:bg-gray-800 transition-colors flex items-center justify-center gap-2 shadow-lg"
                      >
                        {authorizing ? (
                          <><LoadingIcon size={16} className="animate-spin" /> 授权中...</>
                        ) : (
                          <>
                            <ShieldCheck size={16} />
                            授权并继续
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* 底部安全提示 */}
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
        ) : error && !appInfo ? (
          <div className="py-16 flex flex-col items-center px-6">
            <div className="w-14 h-14 bg-red-500/15 rounded-full flex items-center justify-center mb-4">
              <AlertCircle size={28} className="text-red-500" />
            </div>
            <p className="text-sm text-red-400 font-medium">{error}</p>
          </div>
        ) : success ? (
          <div className="py-16 flex flex-col items-center px-6">
            <div className="w-14 h-14 bg-green-500/15 rounded-full flex items-center justify-center mb-4">
              <ShieldCheck size={28} className="text-green-400" />
            </div>
            <p className="text-base font-bold text-[#f9fafb]">
              {alreadyBound ? '已自动授权' : '授权成功'}
            </p>
            <p className="text-xs text-[#9ca3af] mt-1">
              正在跳转回 {formatRedirectHost()} ...
            </p>
          </div>
        ) : (
          <>
            {/* 顶部安全标识 */}
            <div className="bg-gray-900 px-5 py-4 flex items-center gap-3">
              <div className="w-8 h-8 bg-[#181b22]/10 rounded-lg flex items-center justify-center">
                <Lock size={16} className="text-white" />
              </div>
              <div>
                <p className="text-white text-sm font-medium">安全授权</p>
                <p className="text-white/60 text-xs">第三方应用请求访问你的信息</p>
              </div>
            </div>

            <div className="px-4 py-5 space-y-5">
              {/* 应用 → 用户 */}
              <div className="flex items-center gap-3">
                <div className="flex-1 flex items-center gap-2.5 bg-[#181b22] rounded-xl p-3 shadow-sm">
                  <div className="w-9 h-9 bg-blue-500/15 rounded-lg flex items-center justify-center flex-shrink-0">
                    <span className="text-blue-400 font-bold text-sm">{appInfo?.appName?.charAt(0)}</span>
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#f9fafb] truncate">{appInfo?.appName}</p>
                    {appInfo?.description && (
                      <p className="text-xs text-[#9ca3af] truncate">{appInfo.description}</p>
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
              {displayPermissions.length > 0 && (
                <div>
                  <p className="text-xs text-[#9ca3af] mb-2">请求以下权限</p>
                  <div className="space-y-2">
                    {displayPermissions.map(perm => (
                      <div key={perm.key} className="flex items-start gap-2.5 p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl">
                        <div className="w-5 h-5 bg-amber-400 rounded flex items-center justify-center flex-shrink-0 mt-0.5">
                          <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                          </svg>
                        </div>
                        <div>
                          <p className="text-sm font-medium text-[#f9fafb]">{perm.label}</p>
                          <p className="text-xs text-[#9ca3af]">{perm.description}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 安全提示 */}
              <div className="flex items-start gap-2 text-xs text-[#9ca3af] bg-[#181b22] rounded-xl p-3 shadow-sm">
                <ShieldIcon size={14} className="text-[#6b7280] mt-0.5 flex-shrink-0" />
                <span>授权后，{appInfo?.appName} 可以读取你的上述信息。你可以随时在设置中解除授权。</span>
              </div>

              {/* 按钮 */}
              <div className="flex gap-3">
                <button
                  onClick={handleDeny}
                  className="flex-1 py-3 bg-[#23272f] text-[#e5e7eb] rounded-xl text-sm font-medium"
                >
                  拒绝
                </button>
                <button
                  onClick={handleAuthorize}
                  disabled={authorizing}
                  className="flex-[2] py-3 bg-gray-900 text-white rounded-xl text-sm font-bold disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {authorizing ? (
                    <><LoadingIcon size={16} className="animate-spin" /> 授权中...</>
                  ) : (
                    <>
                      <ShieldCheck size={16} />
                      授权并继续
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

export default function OAuthAuthorizePage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-2 border-[#2d323c] border-t-gray-900 rounded-full" />
      </div>
    }>
      <OAuthAuthorizeContent />
    </Suspense>
  );
}
