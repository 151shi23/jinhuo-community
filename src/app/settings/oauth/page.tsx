'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import { useIsDesktop } from '@/hooks/use-device';
import { 
  ShieldIcon, 
  CheckIcon, 
  XIcon, 
  CopyIcon, 
  LinkIcon,
  ClockIcon,
  LoadingIcon,
} from '@/components/icons';
import { KeyRound, ExternalLink, Unplug, AlertTriangle, ChevronRight } from 'lucide-react';

interface Binding {
  id: number;
  appKey: string;
  appName: string;
  appUrl: string;
  description: string;
  permissions: string[];
  permissionLabels: string[];
  lastUsedAt: string | null;
  createdAt: string;
}

interface PendingAuth {
  code: string;
  appKey: string;
  appName: string;
  appUrl: string;
  description: string;
  permissions: string[];
  permissionLabels: string[];
  expiresAt: string;
  createdAt: string;
  confirmUrl: string;
}

type MobileTabType = 'generate' | 'pending' | 'bindings';

export default function OAuthSettingsPage() {
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const [user, setUser] = useState<{ username: string; [key: string]: unknown } | null>(null);
  const [activeTab, setActiveTab] = useState<MobileTabType>('generate');
  const [bindings, setBindings] = useState<Binding[]>([]);
  const [pending, setPending] = useState<PendingAuth[]>([]);
  const [, setLoading] = useState(true);

  // 生成码
  const [appKey, setAppKey] = useState('');
  const [appInfo, setAppInfo] = useState<{
    appName: string;
    appUrl: string;
    description: string;
    permissions: { key: string; label: string; description: string }[];
  } | null>(null);
  const [fetchingApp, setFetchingApp] = useState(false);
  const [selectedPerms, setSelectedPerms] = useState<string[]>([]);
  const [generating, setGenerating] = useState(false);
  const [generatedCode, setGeneratedCode] = useState<{
    code: string;
    appName: string;
    permissions: string[];
    permissionLabels: string[];
    expiresAt: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  // 确认/拒绝
  const [confirming, setConfirming] = useState<string | null>(null);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    const token = localStorage.getItem('token');
    if (!userStr || !token) {
      if (userStr && !token) {
        localStorage.removeItem('user');
      }
      const currentUrl = window.location.pathname + window.location.search;
      window.location.href = `/?redirect=${encodeURIComponent(currentUrl)}`;
      return;
    }
    setUser(JSON.parse(userStr));
  }, [router]);

  const getToken = useCallback(() => {
    return localStorage.getItem('token');
  }, []);

  const loadData = useCallback(async () => {
    const token = getToken();
    if (!token) return;
    try {
      const [bindingsRes, pendingRes] = await Promise.all([
        fetch('/api/user/oauth/bindings', {
          headers: { 'Authorization': `Bearer ${token}` }
        }),
        fetch('/api/user/oauth/pending', {
          headers: { 'Authorization': `Bearer ${token}` }
        })
      ]);
      const bindingsData = await bindingsRes.json();
      const pendingData = await pendingRes.json();
      if (bindingsData.success) setBindings(bindingsData.bindings);
      if (pendingData.success) setPending(pendingData.pending);
    } catch (error) {
      console.error('加载数据失败:', error);
    } finally {
      setLoading(false);
    }
  }, [getToken]);

  useEffect(() => {
    if (user) loadData();
  }, [user, loadData]);

  // 轮询待确认列表（每5秒）
  useEffect(() => {
    if (!user) return;
    const interval = setInterval(async () => {
      const token = getToken();
      if (!token) return;
      try {
        const res = await fetch('/api/user/oauth/pending', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await res.json();
        if (data.success) setPending(data.pending);
      } catch {}
    }, 5000);
    return () => clearInterval(interval);
  }, [user, getToken]);

  // 第一步：输入 AppKey 后查看应用信息
  const handleLookupApp = async () => {
    if (!appKey.trim()) return;
    setFetchingApp(true);
    setAppInfo(null);
    setSelectedPerms([]);
    try {
      const res = await fetch(`/api/oauth/app-info?appKey=${encodeURIComponent(appKey.trim())}`);
      const data = await res.json();
      if (data.success) {
        setAppInfo(data.app);
        const allPerms = data.app.permissions.map((p: { key: string }) => p.key);
        setSelectedPerms(allPerms);
      } else {
        alert(data.error || '应用不存在或已被禁用');
      }
    } catch {
      alert('网络错误');
    } finally {
      setFetchingApp(false);
    }
  };

  // 切换权限选择
  const togglePerm = (key: string) => {
    if (key === 'profile') return;
    if (selectedPerms.includes(key)) {
      setSelectedPerms(selectedPerms.filter(p => p !== key));
    } else {
      setSelectedPerms([...selectedPerms, key]);
    }
  };

  // 第二步：生成授权码
  const handleGenerate = async () => {
    if (!appKey.trim() || !appInfo || selectedPerms.length === 0) return;
    const token = getToken();
    if (!token) return;
    setGenerating(true);
    try {
      const res = await fetch('/api/user/oauth/code', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ appKey: appKey.trim(), permissions: selectedPerms })
      });
      const data = await res.json();
      if (data.success) {
        setGeneratedCode({
          code: data.code,
          appName: data.appName,
          permissions: data.permissions,
          permissionLabels: data.permissionLabels,
          expiresAt: data.expiresAt
        });
        setAppKey('');
        setAppInfo(null);
        setSelectedPerms([]);
      } else {
        alert(data.error || '生成失败');
      }
    } catch {
      alert('网络错误');
    } finally {
      setGenerating(false);
    }
  };

  const handleConfirm = async (code: string, action: 'confirm' | 'reject') => {
    const token = getToken();
    if (!token) return;
    setConfirming(code);
    try {
      const res = await fetch(`/api/user/oauth/confirm/${code}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ action })
      });
      const data = await res.json();
      if (data.success) {
        setPending(pending.filter(p => p.code !== code));
        if (action === 'confirm') {
          loadData();
        }
      } else {
        alert(data.error || '操作失败');
      }
    } catch {
      alert('网络错误');
    } finally {
      setConfirming(null);
    }
  };

  const handleUnbind = async (id: number) => {
    if (!confirm('确定要解除绑定吗？第三方将无法再获取您的信息。')) return;
    const token = getToken();
    if (!token) return;
    try {
      const res = await fetch(`/api/user/oauth/bindings/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.success) {
        setBindings(bindings.filter(b => b.id !== id));
      } else {
        alert(data.error || '解绑失败');
      }
    } catch {
      alert('网络错误');
    }
  };

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleString('zh-CN');
  };

  if (!user) return null;

  // ===================== 桌面端布局 =====================
  if (isDesktop) {
    return (
      <ResponsiveLayout user={user} title="第三方授权">
        <div className="min-h-screen bg-[#f8f9fa]">
          {/* 页面标题 */}
          <div className="px-8 pt-6 pb-4">
            <h1 className="text-xl font-bold text-[#f9fafb]">第三方授权管理</h1>
            <p className="text-sm text-[#9ca3af] mt-1">管理你的应用授权、生成授权码、处理待确认请求</p>
          </div>

          {/* 待确认横幅（始终显示在顶部） */}
          {pending.length > 0 && (
            <div className="mx-8 mb-4">
              <div className="bg-amber-500/10 border border-amber-500/25 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-3">
                  <AlertTriangle size={18} className="text-amber-400" />
                  <span className="text-sm font-semibold text-amber-300">
                    {pending.length} 个待确认的授权请求
                  </span>
                </div>
                <div className="space-y-2">
                  {pending.map(p => (
                    <div key={p.code} className="flex items-center justify-between bg-[#181b22] rounded-lg p-3 border border-amber-500/20">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 bg-blue-500/15 rounded-lg flex items-center justify-center flex-shrink-0">
                          <span className="text-blue-400 font-bold text-sm">{p.appName.charAt(0)}</span>
                        </div>
                        <div>
                          <div className="text-sm font-medium text-[#f9fafb]">{p.appName}</div>
                          <div className="text-xs text-[#9ca3af]">请求权限：{p.permissionLabels.join('、')}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleConfirm(p.code, 'confirm')}
                          disabled={confirming === p.code}
                          className="px-4 py-1.5 bg-gray-900 text-white rounded-lg text-xs font-medium disabled:opacity-50 hover:bg-gray-800 transition-colors"
                        >
                          确认授权
                        </button>
                        <button
                          onClick={() => handleConfirm(p.code, 'reject')}
                          disabled={confirming === p.code}
                          className="px-4 py-1.5 bg-[#23272f] text-[#9ca3af] rounded-lg text-xs font-medium disabled:opacity-50 hover:bg-[#2d323c] transition-colors"
                        >
                          拒绝
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* 主内容区：左右两栏 */}
          <div className="px-8 grid grid-cols-1 lg:grid-cols-5 gap-6">
            {/* 左栏：生成授权码 */}
            <div className="lg:col-span-3">
              <div className="lg-card rounded-2xl overflow-hidden">
                {/* 区块标题 */}
                <div className="px-5 py-4 border-b border-[#23272f] flex items-center gap-2">
                  <KeyRound size={18} className="text-[#9ca3af]" />
                  <h2 className="text-base font-semibold text-[#f9fafb]">生成授权码</h2>
                </div>

                <div className="p-5">
                  {/* 已生成码的结果展示 */}
                  {generatedCode ? (
                    <div className="space-y-4">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 bg-green-500/15 rounded-full flex items-center justify-center">
                          <CheckIcon size={14} className="text-green-400" />
                        </div>
                        <span className="text-sm font-medium text-green-300">授权码已生成</span>
                      </div>

                      <div className="lg-soft rounded-xl p-6 text-center">
                        <p className="text-xs text-[#9ca3af] mb-3">请将以下授权码复制到第三方应用中输入</p>
                        <div className="flex items-center justify-center gap-3">
                          <span className="text-4xl font-mono font-bold tracking-[0.3em] text-[#f9fafb]">
                            {generatedCode.code}
                          </span>
                          <button
                            onClick={() => copyCode(generatedCode.code)}
                            className="p-2.5 text-[#6b7280] hover:text-[#9ca3af] hover:bg-[#23272f] rounded-lg transition-colors"
                            title="复制"
                          >
                            {copied ? <CheckIcon size={20} className="text-green-500" /> : <CopyIcon size={20} />}
                          </button>
                        </div>
                        <p className="text-xs text-[#6b7280] mt-3">
                          有效期至 {formatTime(generatedCode.expiresAt)}
                        </p>
                      </div>

                      <div className="flex items-center gap-4 text-xs text-[#9ca3af]">
                        <span>授权应用：<b className="text-[#e5e7eb]">{generatedCode.appName}</b></span>
                        <span>授权权限：{generatedCode.permissionLabels.join('、')}</span>
                      </div>

                      <div className="bg-green-500/10 rounded-lg p-3 text-xs text-green-300">
                        授权已生效，第三方应用输入此授权码后即可直接获取授权，无需额外确认。
                      </div>

                      <button
                        onClick={() => setGeneratedCode(null)}
                        className="w-full py-2.5 bg-gray-900 text-white rounded-xl text-sm font-medium hover:bg-gray-800 transition-colors"
                      >
                        生成新的授权码
                      </button>
                    </div>
                  ) : !appInfo ? (
                    /* 第一步：输入 AppKey */
                    <div className="space-y-4">
                      <div>
                        <label className="block text-sm font-medium text-[#e5e7eb] mb-2">输入应用 App Key</label>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={appKey}
                            onChange={e => { setAppKey(e.target.value); setAppInfo(null); setSelectedPerms([]); }}
                            placeholder="第三方应用提供的 App Key"
                            className="flex-1 px-4 py-2.5 lg-input rounded-xl text-sm focus:outline-none focus:border-gray-400 focus:ring-1 focus:ring-gray-200 transition-all"
                            onKeyDown={e => e.key === 'Enter' && handleLookupApp()}
                          />
                          <button
                            onClick={handleLookupApp}
                            disabled={fetchingApp || !appKey.trim()}
                            className="px-5 py-2.5 bg-gray-900 text-white rounded-xl text-sm font-medium disabled:opacity-50 hover:bg-gray-800 transition-colors flex items-center gap-2"
                          >
                            {fetchingApp ? (
                              <><LoadingIcon size={14} className="animate-spin" /> 查询中</>
                            ) : (
                              <>下一步 <ChevronRight size={14} /></>
                            )}
                          </button>
                        </div>
                      </div>

                      {/* 步骤提示 */}
                      <div className="flex items-start gap-3 p-4 bg-blue-500/10/50 rounded-xl">
                        <div className="flex gap-1 mt-0.5">
                          <span className="w-5 h-5 bg-blue-600 text-white rounded-full flex items-center justify-center text-xs font-bold">1</span>
                        </div>
                        <div className="text-xs text-blue-300 leading-relaxed">
                          输入第三方应用提供的 App Key，查看应用信息和可授权的权限列表，生成授权码后第三方即可直接使用
                        </div>
                      </div>
                    </div>
                  ) : (
                    /* 第二步：选择权限并生成 */
                    <div className="space-y-4">
                      {/* 应用信息 */}
                      <div className="flex items-center gap-3 p-3 bg-[#0f1117] rounded-xl">
                        <div className="w-10 h-10 bg-blue-500/15 rounded-xl flex items-center justify-center flex-shrink-0">
                          <span className="text-blue-400 font-bold">{appInfo.appName.charAt(0)}</span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="font-semibold text-[#f9fafb] text-sm">{appInfo.appName}</div>
                          {appInfo.description && (
                            <div className="text-xs text-[#9ca3af] truncate">{appInfo.description}</div>
                          )}
                        </div>
                        <button
                          onClick={() => { setAppInfo(null); setSelectedPerms([]); }}
                          className="text-[#6b7280] hover:text-[#9ca3af] p-1.5 hover:bg-[#23272f] rounded-lg transition-colors"
                        >
                          <XIcon size={16} />
                        </button>
                      </div>

                      {/* 权限选择 */}
                      <div>
                        <div className="text-sm font-medium text-[#e5e7eb] mb-3">选择授权权限</div>
                        <div className="space-y-2">
                          {appInfo.permissions.map((perm) => {
                            const isSelected = selectedPerms.includes(perm.key);
                            const isProfile = perm.key === 'profile';
                            return (
                              <div
                                key={perm.key}
                                onClick={() => !isProfile && togglePerm(perm.key)}
                                className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                                  isProfile
                                    ? 'bg-[#0f1117] border-[#2d323c] cursor-default'
                                    : isSelected
                                    ? 'bg-blue-500/10 border-blue-500/25'
                                    : 'bg-[#181b22] border-gray-150 hover:border-[#2d323c]'
                                }`}
                              >
                                <div className={`w-5 h-5 rounded flex items-center justify-center flex-shrink-0 mt-0.5 ${
                                  isSelected ? 'bg-blue-500' : 'bg-gray-300'
                                }`}>
                                  {isSelected && (
                                    <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                    </svg>
                                  )}
                                </div>
                                <div>
                                  <div className="text-sm font-medium text-[#f9fafb]">
                                    {perm.label}
                                    {isProfile && <span className="ml-2 text-xs text-[#6b7280] font-normal">(必选)</span>}
                                  </div>
                                  <div className="text-xs text-[#9ca3af]">{perm.description}</div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <button
                        onClick={handleGenerate}
                        disabled={generating || selectedPerms.length === 0}
                        className="w-full py-3 bg-blue-600 text-white rounded-xl text-sm font-bold disabled:opacity-50 hover:bg-blue-700 transition-colors shadow-lg shadow-blue-600/15"
                      >
                        {generating ? '生成中...' : '生成授权码'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 右栏：已授权列表 */}
            <div className="lg:col-span-2">
              <div className="lg-card rounded-2xl overflow-hidden">
                <div className="px-5 py-4 border-b border-[#23272f] flex items-center gap-2">
                  <ShieldIcon size={18} className="text-[#9ca3af]" />
                  <h2 className="text-base font-semibold text-[#f9fafb]">已授权应用</h2>
                  <span className="ml-auto text-xs text-[#6b7280]">{bindings.length} 个</span>
                </div>

                <div className="p-4">
                  {bindings.length === 0 ? (
                    <div className="py-8 text-center">
                      <LinkIcon size={32} className="mx-auto text-gray-200 mb-2" />
                      <p className="text-sm text-[#6b7280]">暂无已授权应用</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {bindings.map(b => (
                        <div key={b.id} className="p-3 rounded-xl border border-[#23272f] hover:border-[#2d323c] transition-colors">
                          <div className="flex items-start justify-between mb-2">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 bg-blue-500/15 rounded-lg flex items-center justify-center flex-shrink-0">
                                <span className="text-blue-400 font-bold text-xs">{b.appName.charAt(0)}</span>
                              </div>
                              <div>
                                <div className="text-sm font-medium text-[#f9fafb]">{b.appName}</div>
                                {b.appUrl && (
                                  <a href={b.appUrl} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-500 hover:underline flex items-center gap-0.5">
                                    {b.appUrl.replace(/^https?:\/\//, '')} <ExternalLink size={10} />
                                  </a>
                                )}
                              </div>
                            </div>
                            <span className="px-1.5 py-0.5 bg-green-500/15 text-green-300 text-[10px] rounded font-medium">已授权</span>
                          </div>
                          <div className="flex flex-wrap gap-1 mb-2">
                            {b.permissionLabels.map((label, i) => (
                              <span key={i} className="px-1.5 py-0.5 bg-[#23272f] text-[#9ca3af] text-[10px] rounded">{label}</span>
                            ))}
                          </div>
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] text-[#6b7280]">{formatTime(b.createdAt)}</span>
                            <button
                              onClick={() => handleUnbind(b.id)}
                              className="text-xs text-red-400 hover:text-red-400 flex items-center gap-1 transition-colors"
                            >
                              <Unplug size={12} /> 解绑
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </ResponsiveLayout>
    );
  }

  // ===================== 移动端布局 =====================
  const tabs: { key: MobileTabType; label: string; icon: React.ReactNode; badge?: number }[] = [
    { key: 'generate', label: '生成授权码', icon: <KeyRound size={16} /> },
    { key: 'pending', label: '待确认', icon: <ClockIcon size={16} />, badge: pending.length },
    { key: 'bindings', label: '已授权', icon: <ShieldIcon size={16} /> },
  ];

  return (
    <ResponsiveLayout user={user} title="第三方授权">
      <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-6">
        {/* 标题栏 */}
        <div className="lg-topbar sticky top-0 z-10">
          <div className="flex items-center gap-3 px-4 py-3">
            <button onClick={() => router.back()} className="p-1 text-[#9ca3af]">
              <XIcon size={20} />
            </button>
            <h1 className="text-lg font-semibold text-[#f9fafb]">第三方授权</h1>
          </div>

          {/* Tab 栏 */}
          <div className="flex border-b border-[#23272f]">
            {tabs.map(tab => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-sm font-medium relative ${
                  activeTab === tab.key ? 'text-[#f9fafb]' : 'text-[#6b7280]'
                }`}
              >
                {tab.icon}
                {tab.label}
                {tab.badge && tab.badge > 0 && (
                  <span className="ml-1 px-1.5 py-0.5 bg-red-500 text-white text-xs rounded-full min-w-[18px] text-center">
                    {tab.badge}
                  </span>
                )}
                {activeTab === tab.key && (
                  <span className="absolute bottom-0 left-1/4 right-1/4 h-0.5 bg-gray-900 rounded-full" />
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="max-w-2xl mx-auto px-4 py-4">
          {/* 生成授权码 */}
          {activeTab === 'generate' && (
            <div className="space-y-4">
              {/* 流程说明 */}
              <div className="bg-blue-500/10 rounded-xl p-4">
                <h3 className="text-sm font-medium text-blue-300 mb-2">授权流程</h3>
                <ol className="text-xs text-blue-300 space-y-1 list-decimal list-inside">
                  <li>输入第三方应用的 App Key 并查看应用信息</li>
                  <li>选择你要授权的权限（基本资料为必选）</li>
                  <li>生成授权码并复制到第三方应用即可直接使用</li>
                </ol>
              </div>

              {/* 输入 AppKey */}
              {!generatedCode && !appInfo && (
                <div className="lg-card rounded-xl p-4 space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-[#e5e7eb] mb-2">第一步：输入应用 App Key</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={appKey}
                        onChange={e => { setAppKey(e.target.value); setAppInfo(null); setSelectedPerms([]); }}
                        placeholder="输入第三方应用的 App Key"
                        className="flex-1 px-3 py-2 lg-input rounded-lg text-sm focus:outline-none focus:border-gray-400"
                        onKeyDown={e => e.key === 'Enter' && handleLookupApp()}
                      />
                    </div>
                  </div>

                  <button
                    onClick={handleLookupApp}
                    disabled={fetchingApp || !appKey.trim()}
                    className="w-full py-2.5 bg-gray-900 text-white rounded-lg text-sm font-medium disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {fetchingApp ? (
                      <><LoadingIcon size={16} className="animate-spin" /> 查询中...</>
                    ) : (
                      '查看应用信息'
                    )}
                  </button>
                </div>
              )}

              {/* 权限选择 */}
              {!generatedCode && appInfo && (
                <div className="lg-card rounded-xl p-4 space-y-4">
                  <div className="flex items-center gap-3 p-3 bg-[#0f1117] rounded-xl">
                    <div className="w-10 h-10 bg-blue-500/15 rounded-lg flex items-center justify-center flex-shrink-0">
                      <span className="text-blue-400 font-bold text-sm">{appInfo.appName.charAt(0)}</span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-[#f9fafb] text-sm">{appInfo.appName}</div>
                      {appInfo.description && (
                        <div className="text-xs text-[#9ca3af] truncate">{appInfo.description}</div>
                      )}
                    </div>
                    <button
                      onClick={() => { setAppInfo(null); setSelectedPerms([]); }}
                      className="text-[#6b7280] hover:text-[#9ca3af] p-1"
                    >
                      <XIcon size={16} />
                    </button>
                  </div>

                  <div>
                    <div className="text-sm font-medium text-[#e5e7eb] mb-3">
                      第二步：选择请求的权限
                      <span className="text-xs text-[#6b7280] ml-2 font-normal">（至少选择一项）</span>
                    </div>
                    <div className="space-y-2">
                      {appInfo.permissions.map((perm) => {
                        const isSelected = selectedPerms.includes(perm.key);
                        const isProfile = perm.key === 'profile';
                        return (
                          <div
                            key={perm.key}
                            onClick={() => !isProfile && togglePerm(perm.key)}
                            className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                              isProfile
                                ? 'bg-[#0f1117] border-[#2d323c] cursor-default'
                                : isSelected
                                ? 'bg-blue-500/10 border-blue-500/25'
                                : 'bg-[#0f1117] border-[#2d323c] hover:border-[#2d323c]'
                            }`}
                          >
                            <div className={`w-5 h-5 rounded flex items-center justify-center flex-shrink-0 mt-0.5 ${
                              isSelected ? 'bg-blue-500' : 'bg-gray-300'
                            }`}>
                              {isSelected && (
                                <svg className="w-3 h-3 text-white" fill="currentColor" viewBox="0 0 20 20">
                                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                                </svg>
                              )}
                            </div>
                            <div>
                              <div className="text-sm font-medium text-[#f9fafb]">
                                {perm.label}
                                {isProfile && <span className="ml-2 text-xs text-[#6b7280]">(必选)</span>}
                              </div>
                              <div className="text-xs text-[#9ca3af]">{perm.description}</div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <button
                    onClick={handleGenerate}
                    disabled={generating || selectedPerms.length === 0}
                    className="w-full py-3 bg-blue-600 text-white rounded-xl text-sm font-bold disabled:opacity-50 shadow-lg shadow-blue-600/20"
                  >
                    {generating ? '生成中...' : '生成授权码'}
                  </button>
                </div>
              )}

              {/* 生成的授权码 */}
              {generatedCode && (
                <div className="lg-card rounded-xl p-4 space-y-4">
                  <div className="flex items-center gap-2">
                    <CheckIcon size={20} className="text-green-500" />
                    <span className="text-sm font-medium text-green-300">授权码已生成</span>
                  </div>

                  <div className="lg-soft rounded-xl p-4 text-center">
                    <p className="text-xs text-[#9ca3af] mb-2">请在第三方应用中输入以下授权码</p>
                    <div className="flex items-center justify-center gap-2">
                      <span className="text-3xl font-mono font-bold tracking-[0.3em] text-[#f9fafb]">
                        {generatedCode.code}
                      </span>
                      <button
                        onClick={() => copyCode(generatedCode.code)}
                        className="p-2 text-[#6b7280] hover:text-[#9ca3af]"
                      >
                        {copied ? <CheckIcon size={18} className="text-green-500" /> : <CopyIcon size={18} />}
                      </button>
                    </div>
                    <p className="text-xs text-[#6b7280] mt-2">
                      有效期至 {formatTime(generatedCode.expiresAt)}
                    </p>
                  </div>

                  <div className="text-xs text-[#9ca3af]">
                    <p className="font-medium mb-1">授权应用：{generatedCode.appName}</p>
                    <p>授权权限：{generatedCode.permissionLabels.join('、')}</p>
                  </div>

                  <div className="bg-green-500/10 rounded-lg p-3 text-xs text-green-300">
                    授权已生效，第三方应用输入此授权码后即可直接获取授权，无需额外确认。
                  </div>

                  <button
                    onClick={() => {
                      setGeneratedCode(null);
                      setAppKey('');
                      setAppInfo(null);
                      setSelectedPerms([]);
                    }}
                    className="w-full py-2.5 bg-gray-900 text-white rounded-lg text-sm font-medium"
                  >
                    生成新的授权码
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 待确认列表 */}
          {activeTab === 'pending' && (
            <div className="space-y-3">
              {pending.length === 0 ? (
                <div className="lg-card rounded-xl p-8 text-center">
                  <ClockIcon size={40} className="mx-auto text-[#6b7280] mb-3" />
                  <p className="text-sm text-[#9ca3af]">暂无待确认的授权请求</p>
                  <p className="text-xs text-[#6b7280] mt-1">在第三方应用输入授权码后，确认请求会出现在这里</p>
                </div>
              ) : (
                pending.map(p => (
                  <div key={p.code} className="lg-card rounded-xl p-4 space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="text-sm font-semibold text-[#f9fafb]">{p.appName}</h3>
                        {p.description && <p className="text-xs text-[#9ca3af] mt-0.5">{p.description}</p>}
                      </div>
                      <span className="px-2 py-0.5 bg-amber-500/15 text-amber-300 text-xs rounded-full">待确认</span>
                    </div>
                    <div className="text-xs text-[#9ca3af]">
                      请求权限：{p.permissionLabels.join('、')}
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleConfirm(p.code, 'confirm')}
                        disabled={confirming === p.code}
                        className="flex-1 py-2 bg-gray-900 text-white rounded-lg text-sm font-medium disabled:opacity-50 flex items-center justify-center gap-1"
                      >
                        <CheckIcon size={14} />
                        确认授权
                      </button>
                      <button
                        onClick={() => handleConfirm(p.code, 'reject')}
                        disabled={confirming === p.code}
                        className="flex-1 py-2 bg-[#23272f] text-[#e5e7eb] rounded-lg text-sm font-medium disabled:opacity-50"
                      >
                        拒绝
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* 已授权列表 */}
          {activeTab === 'bindings' && (
            <div className="space-y-3">
              {bindings.length === 0 ? (
                <div className="lg-card rounded-xl p-8 text-center">
                  <LinkIcon size={40} className="mx-auto text-[#6b7280] mb-3" />
                  <p className="text-sm text-[#9ca3af]">暂无已授权的应用</p>
                </div>
              ) : (
                bindings.map(b => (
                  <div key={b.id} className="lg-card rounded-xl p-4 space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <h3 className="text-sm font-semibold text-[#f9fafb]">{b.appName}</h3>
                        {b.description && <p className="text-xs text-[#9ca3af] mt-0.5">{b.description}</p>}
                      </div>
                      <span className="px-2 py-0.5 bg-green-500/15 text-green-300 text-xs rounded-full">已授权</span>
                    </div>
                    <div className="text-xs text-[#9ca3af]">
                      授权权限：{b.permissionLabels.join('、')}
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-[#6b7280]">
                        授权时间：{formatTime(b.createdAt)}
                      </span>
                      <button
                        onClick={() => handleUnbind(b.id)}
                        className="text-xs text-red-500 hover:text-red-300"
                      >
                        解除绑定
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {!isDesktop && <BottomNavigation />}
      </div>
    </ResponsiveLayout>
  );
}
