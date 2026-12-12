'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import { useIsDesktop } from '@/hooks/use-device';
import { ChevronLeftIcon, LinkIcon, CheckIcon, XIcon, ExternalLinkIcon, RefreshIcon } from '@/components/icons';

// 平台SVG图标组件
function BilibiliIcon({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="#FB7299">
      <path d="M17.813 4.653h.854c1.51.054 2.769.578 3.773 1.574 1.004.995 1.524 2.249 1.56 3.76v7.36c-.036 1.51-.556 2.769-1.56 3.773s-2.262 1.524-3.773 1.56H5.333c-1.51-.036-2.769-.556-3.773-1.56S.036 18.858 0 17.347v-7.36c.036-1.511.556-2.765 1.56-3.76 1.004-.996 2.262-1.52 3.773-1.574h.774l-1.174-1.12a1.234 1.234 0 0 1-.373-.906c0-.356.124-.658.373-.907l.027-.027c.267-.249.573-.373.92-.373.347 0 .653.124.92.373L9.653 4.44c.071.071.134.142.187.213h4.267a.836.836 0 0 1 .16-.213l2.853-2.747c.267-.249.573-.373.92-.373.347 0 .662.151.929.4.267.249.391.551.391.907 0 .355-.124.657-.373.906L17.813 4.653zM5.333 7.24c-.746.018-1.373.276-1.88.773-.506.498-.769 1.13-.786 1.894v7.52c.017.764.28 1.395.786 1.893.507.498 1.134.756 1.88.773h13.334c.746-.017 1.373-.275 1.88-.773.506-.498.769-1.129.786-1.893v-7.52c-.017-.765-.28-1.396-.786-1.894-.507-.497-1.134-.755-1.88-.773H5.333zM8 11.107c.373 0 .684.124.933.373.25.249.383.569.4.96v1.173c-.017.391-.15.711-.4.96-.249.25-.56.374-.933.374s-.684-.125-.933-.374c-.25-.249-.383-.569-.4-.96V12.44c.017-.391.15-.711.4-.96.249-.249.56-.373.933-.373zm8 0c.373 0 .684.124.933.373.25.249.383.569.4.96v1.173c-.017.391-.15.711-.4.96-.249.25-.56.374-.933.374s-.684-.125-.933-.374c-.25-.249-.383-.569-.4-.96V12.44c.017-.391.15-.711.4-.96.249-.249.56-.373.933-.373z"/>
    </svg>
  );
}

function DouyinIcon({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="#000000">
      <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.16-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/>
    </svg>
  );
}

function KuaishouIcon({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="#FF4906">
      <path d="M12.027 2C6.5 2 2 6.5 2 12.027 2 17.5 6.5 22 12.027 22 17.5 22 22 17.5 22 12.027 22 6.5 17.5 2 12.027 2zm3.47 12.862l-4.833 3.068c-.826.523-1.907-.09-1.907-1.073V8.143c0-.983 1.081-1.596 1.907-1.073l4.833 3.068v-.003l1.596 1.012c.69.44.69 1.456 0 1.896l-1.596 1.012v-.193z"/>
    </svg>
  );
}

function XiaohongshuIcon({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="#FF2442">
      <path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm4.5 14.5h-2l-1-3h-3l-1 3h-2l3.5-10h2l3.5 10zm-4.5-5l-1-3-1 3h2z"/>
    </svg>
  );
}

function SparklesIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 3l1.912 5.813a2 2 0 0 0 1.275 1.275L21 12l-5.813 1.912a2 2 0 0 0-1.275 1.275L12 21l-1.912-5.813a2 2 0 0 0-1.275-1.275L3 12l5.813-1.912a2 2 0 0 0 1.275-1.275L12 3z"/>
    </svg>
  );
}

function ChartIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="20" x2="18" y2="10"/>
      <line x1="12" y1="20" x2="12" y2="4"/>
      <line x1="6" y1="20" x2="6" y2="14"/>
    </svg>
  );
}

function getPlatformIcon(platform: string, size = 24) {
  switch (platform) {
    case 'bilibili': return <BilibiliIcon size={size} />;
    case 'douyin': return <DouyinIcon size={size} />;
    case 'kuaishou': return <KuaishouIcon size={size} />;
    case 'xiaohongshu': return <XiaohongshuIcon size={size} />;
    default: return null;
  }
}

// 平台配置
const PLATFORMS = [
  {
    id: 'bilibili',
    name: 'B站',
    color: '#FB7299',
    bgColor: 'bg-pink-500/10',
    textColor: 'text-pink-400',
    borderColor: 'border-pink-500/25',
    placeholder: '粘贴B站主页链接或输入UID',
    exampleUrl: 'https://space.bilibili.com/12345',
    helpSteps: [
      '打开B站APP或网页，进入个人空间',
      '复制浏览器地址栏链接，或点击"分享" > "复制链接"',
      '粘贴到下方输入框，系统会自动识别UID',
    ],
    profileUrl: 'https://space.bilibili.com/',
    hasFreeApi: true,
  },
  {
    id: 'douyin',
    name: '抖音',
    color: '#000000',
    bgColor: 'bg-[#0f1117]',
    textColor: 'text-[#e5e7eb]',
    borderColor: 'border-[#2d323c]',
    placeholder: '粘贴抖音主页链接或输入抖音号',
    exampleUrl: 'https://www.douyin.com/user/xxx 或 https://v.douyin.com/xxx',
    helpSteps: [
      '打开抖音APP，进入个人主页',
      '点击右上角"..." > "复制链接"',
      '粘贴到下方输入框',
    ],
    profileUrl: 'https://www.douyin.com/user/',
    hasFreeApi: true,
  },
  {
    id: 'kuaishou',
    name: '快手',
    color: '#FF4906',
    bgColor: 'bg-orange-500/10',
    textColor: 'text-orange-400',
    borderColor: 'border-orange-500/25',
    placeholder: '粘贴快手主页链接或输入快手ID',
    exampleUrl: 'https://www.kuaishou.com/profile/xxx',
    helpSteps: [
      '打开快手APP，进入个人主页',
      '点击右上角"..." > "复制链接"',
      '粘贴到下方输入框',
    ],
    profileUrl: 'https://www.kuaishou.com/profile/',
    hasFreeApi: true,
  },
  {
    id: 'xiaohongshu',
    name: '小红书',
    color: '#FF2442',
    bgColor: 'bg-red-500/10',
    textColor: 'text-red-400',
    borderColor: 'border-red-500/25',
    placeholder: '粘贴小红书主页链接或输入用户ID',
    exampleUrl: 'https://www.xiaohongshu.com/user/profile/xxx',
    helpSteps: [
      '打开小红书APP，进入个人主页',
      '点击右上角"..." > "复制链接"',
      '粘贴到下方输入框',
    ],
    profileUrl: 'https://www.xiaohongshu.com/user/profile/',
    hasFreeApi: true,
  },
];

interface VideoAccount {
  platform: string;
  platform_uid: string;
  platform_username: string | null;
  platform_avatar: string | null;
  platform_bio: string | null;
  platform_fans_count: number | null;
  platform_follow_count: number | null;
  platform_like_count: number | null;
  verified_at: string;
}

interface PreviewData {
  uid: string;
  name?: string;
  avatar?: string;
  fans?: number;
  follow?: number;
  like?: number;
  bio?: string;
}

// 每个平台独立的输入状态
interface PlatformInputState {
  value: string;
  preview: PreviewData | null;
  previewLoading: boolean;
  binding: boolean;
}

// 从URL中解析UID
function parseUidFromUrl(platform: string, input: string): string | null {
  const trimmed = input.trim();
  
  if (!trimmed) return null;
  
  // 如果直接是数字或字母数字组合（可能是用户名），直接返回
  if (/^[a-zA-Z0-9_-]+$/.test(trimmed)) {
    return trimmed;
  }
  
  // 根据平台解析URL
  switch (platform) {
    case 'bilibili': {
      const biliMatch = trimmed.match(/space\.bilibili\.com\/(\d+)/);
      if (biliMatch) return biliMatch[1];
      break;
    }
    case 'douyin': {
      const douyinMatch = trimmed.match(/douyin\.com\/user\/([a-zA-Z0-9_-]+)/);
      if (douyinMatch) return douyinMatch[1];
      const shortMatch = trimmed.match(/v\.douyin\.com\/([a-zA-Z0-9]+)/);
      if (shortMatch) return shortMatch[0];
      break;
    }
    case 'kuaishou': {
      const ksMatch = trimmed.match(/kuaishou\.com\/profile\/([a-zA-Z0-9_-]+)/);
      if (ksMatch) return ksMatch[1];
      break;
    }
    case 'xiaohongshu': {
      const xhsMatch = trimmed.match(/xiaohongshu\.com\/user\/profile\/([a-zA-Z0-9]+)/);
      if (xhsMatch) return xhsMatch[1];
      break;
    }
  }
  
  return trimmed;
}

export default function VideoAccountsPage() {
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const [accounts, setAccounts] = useState<VideoAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  
  // 每个平台独立的输入状态
  const [platformStates, setPlatformStates] = useState<Record<string, PlatformInputState>>({
    bilibili: { value: '', preview: null, previewLoading: false, binding: false },
    douyin: { value: '', preview: null, previewLoading: false, binding: false },
    kuaishou: { value: '', preview: null, previewLoading: false, binding: false },
    xiaohongshu: { value: '', preview: null, previewLoading: false, binding: false },
  });
  
  // 用于取消之前的预览请求
  const previewTimeoutRef = useRef<Record<string, NodeJS.Timeout>>({});
  const abortControllerRef = useRef<Record<string, AbortController>>({});

  // 加载已绑定的账号
  const loadAccounts = useCallback(async () => {
    try {
      const token = localStorage.getItem('token');
      if (!token) {
        setLoading(false);
        return;
      }
      const res = await fetch('/api/user/video-accounts', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setAccounts(data.accounts || []);
      }
    } catch (err) {
      console.error('加载账号失败:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAccounts();
    return () => {
      // 清理所有超时和请求
      Object.values(previewTimeoutRef.current).forEach(clearTimeout);
      Object.values(abortControllerRef.current).forEach(c => c.abort());
    };
  }, [loadAccounts]);

  // 更新平台状态
  const updatePlatformState = (platform: string, updates: Partial<PlatformInputState>) => {
    setPlatformStates(prev => ({
      ...prev,
      [platform]: { ...prev[platform], ...updates },
    }));
  };

  // 预览账号数据
  const handlePreview = useCallback(async (platform: string, uid: string) => {
    if (!uid) {
      updatePlatformState(platform, { preview: null });
      return;
    }
    
    const platformConfig = PLATFORMS.find(p => p.id === platform);
    if (!platformConfig?.hasFreeApi) {
      updatePlatformState(platform, { preview: { uid } });
      return;
    }
    
    // 取消之前的请求
    if (abortControllerRef.current[platform]) {
      abortControllerRef.current[platform].abort();
    }
    const abortController = new AbortController();
    abortControllerRef.current[platform] = abortController;
    
    updatePlatformState(platform, { previewLoading: true });
    
    try {
      const res = await fetch(`/api/user/video-accounts/lookup?platform=${platform}&uid=${encodeURIComponent(uid)}`, {
        signal: abortController.signal,
      });
      const data = await res.json();
      if (data.success && data.data) {
        updatePlatformState(platform, {
          preview: {
            uid: data.data.uid,
            name: data.data.name,
            avatar: data.data.avatar,
            fans: data.data.fansCount,
            follow: data.data.followCount,
            like: data.data.likeCount,
            bio: data.data.bio,
          },
          previewLoading: false,
        });
      } else {
        updatePlatformState(platform, { preview: { uid }, previewLoading: false });
      }
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        updatePlatformState(platform, { preview: { uid }, previewLoading: false });
      }
    }
  }, []);

  // 输入变化时自动解析
  const handleInputChange = (platform: string, value: string) => {
    updatePlatformState(platform, { value });
    setError('');
    
    // 清除之前的超时
    if (previewTimeoutRef.current[platform]) {
      clearTimeout(previewTimeoutRef.current[platform]);
    }
    
    const uid = parseUidFromUrl(platform, value);
    if (uid && uid.length >= 2) {
      // 延迟预览
      previewTimeoutRef.current[platform] = setTimeout(() => {
        handlePreview(platform, uid);
      }, 500);
    } else {
      updatePlatformState(platform, { preview: null });
    }
  };

  // 绑定账号
  const handleBind = async (platform: string) => {
    const state = platformStates[platform];
    if (!state) return;
    
    const uid = parseUidFromUrl(platform, state.value);
    if (!uid) {
      setError('请输入有效的账号ID或链接');
      return;
    }

    setError('');
    updatePlatformState(platform, { binding: true });

    try {
      const token = localStorage.getItem('token');
      if (!token) {
        setError('请先登录');
        return;
      }

      const res = await fetch('/api/user/video-accounts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          platform,
          platformUid: uid,
          platformUsername: state.preview?.name || null,
          platformAvatar: state.preview?.avatar || null,
          platformBio: state.preview?.bio || null,
          platformFansCount: state.preview?.fans || null,
          platformFollowCount: state.preview?.follow || null,
          platformLikeCount: state.preview?.like || null,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setSuccessMsg(`${PLATFORMS.find(p => p.id === platform)?.name} 账号绑定成功`);
        updatePlatformState(platform, { value: '', preview: null, binding: false });
        loadAccounts();
        setTimeout(() => setSuccessMsg(''), 3000);
      } else {
        setError(data.error || '绑定失败');
      }
    } catch {
      setError('网络错误，请重试');
    } finally {
      updatePlatformState(platform, { binding: false });
    }
  };

  // 解绑账号
  const handleUnbind = async (platform: string) => {
    if (!confirm(`确定要解绑${PLATFORMS.find(p => p.id === platform)?.name}账号吗？`)) return;

    try {
      const token = localStorage.getItem('token');
      if (!token) {
        setError('请先登录');
        return;
      }

      const res = await fetch(`/api/user/video-accounts?platform=${platform}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await res.json();
      if (data.success) {
        setSuccessMsg('解绑成功');
        loadAccounts();
        setTimeout(() => setSuccessMsg(''), 3000);
      } else {
        setError(data.error || '解绑失败');
      }
    } catch {
      setError('网络错误，请重试');
    }
  };

  // 刷新数据
  const handleRefresh = async (platform: string) => {
    const account = accounts.find(a => a.platform === platform);
    if (!account) return;

    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/user/video-accounts/lookup', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token && { Authorization: `Bearer ${token}` }),
        },
        body: JSON.stringify({ platform, uid: account.platform_uid }),
      });

      const data = await res.json();
      if (data.success) {
        setSuccessMsg('数据已更新');
        loadAccounts();
        setTimeout(() => setSuccessMsg(''), 3000);
      }
    } catch {
      setError('刷新失败');
    }
  };

  const getAccount = (platform: string) => accounts.find(a => a.platform === platform);

  const formatNumber = (num: number | null) => {
    if (num === null || num === undefined) return '-';
    if (num >= 10000) return `${(num / 10000).toFixed(1)}万`;
    return num.toLocaleString();
  };

  if (loading) {
    return (
      <ResponsiveLayout title="短视频账号绑定" user={null}>
        <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
          <div className="w-6 h-6 border-2 border-[#2d323c] border-t-gray-900 rounded-full animate-spin" />
        </div>
      </ResponsiveLayout>
    );
  }

  return (
    <ResponsiveLayout
      title="短视频账号绑定"
      user={null}
    >
      <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-6">
        <div className="max-w-2xl mx-auto px-4 py-6">
          {/* 成功提示 */}
          {successMsg && (
            <div className="mb-4 p-3 bg-green-500/10 border border-green-500/25 rounded-lg flex items-center gap-2 text-green-300 animate-in fade-in slide-in-from-top-2">
              <CheckIcon className="w-5 h-5 flex-shrink-0" />
              <span className="text-sm">{successMsg}</span>
            </div>
          )}

          {/* 错误提示 */}
          {error && (
            <div className="mb-4 p-3 bg-red-500/10 border border-red-500/25 rounded-lg flex items-center gap-2 text-red-300 animate-in fade-in slide-in-from-top-2">
              <XIcon className="w-5 h-5 flex-shrink-0" />
              <span className="text-sm">{error}</span>
            </div>
          )}

          {/* 说明卡片 */}
          <div className="mb-6 p-4 bg-gradient-to-r from-blue-50 to-purple-50 rounded-xl border border-blue-500/20">
            <h2 className="text-lg font-bold text-[#f9fafb] mb-2">绑定你的短视频账号</h2>
            <p className="text-sm text-[#9ca3af] mb-3">
              绑定后，你的短视频平台账号将在帖子、个人主页等位置展示，方便其他用户关注你。
            </p>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#9ca3af]">
              <span className="px-2 py-1 bg-[#181b22] rounded-full flex items-center gap-1">
                <SparklesIcon size={12} />
                支持粘贴链接自动识别
              </span>
              <span className="px-2 py-1 bg-[#181b22] rounded-full flex items-center gap-1">
                <ChartIcon size={12} />
                实时显示粉丝数据
              </span>
            </div>
          </div>

          {/* 已绑定账号列表 */}
          {accounts.length > 0 && (
            <div className="mb-6">
              <h3 className="text-sm font-medium text-[#e5e7eb] mb-3">已绑定的账号</h3>
              <div className="space-y-3">
                {accounts.map((account) => {
                  const platform = PLATFORMS.find(p => p.id === account.platform);
                  if (!platform) return null;
                  return (
                    <div
                      key={account.platform}
                      className={`p-4 ${platform.bgColor} rounded-xl border ${platform.borderColor}`}
                    >
                      <div className="flex items-center justify-between flex-wrap gap-3">
                        <div className="flex items-center gap-3">
                          {getPlatformIcon(account.platform, 28)}
                          <div>
                            <div className="flex items-center gap-2">
                              <span className={`font-medium ${platform.textColor}`}>{platform.name}</span>
                              {platform.hasFreeApi && (
                                <span className="text-xs px-1.5 py-0.5 bg-green-500/15 text-green-300 rounded">实时数据</span>
                              )}
                            </div>
                            <div className="text-sm text-[#9ca3af]">
                              {account.platform_username || account.platform_uid}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {platform.hasFreeApi && (
                            <button
                              onClick={() => handleRefresh(account.platform)}
                              className="text-xs px-2 py-1 lg-card rounded-lg border border-[rgba(255,255,255,0.07)] border-[#2d323c] hover:bg-[#0f1117] flex items-center gap-1 transition-colors"
                            >
                              <RefreshIcon className="w-3 h-3" />
                              刷新
                            </button>
                          )}
                          <a
                            href={`${platform.profileUrl}${account.platform_uid}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs px-2 py-1 lg-card rounded-lg border border-[rgba(255,255,255,0.07)] border-[#2d323c] hover:bg-[#0f1117] flex items-center gap-1 transition-colors"
                          >
                            访问 <ExternalLinkIcon className="w-3 h-3" />
                          </a>
                          <button
                            onClick={() => handleUnbind(account.platform)}
                            className="text-xs px-2 py-1 lg-card rounded-lg border border-[rgba(255,255,255,0.07)] border-red-500/25 text-red-400 hover:bg-red-500/10 transition-colors"
                          >
                            解绑
                          </button>
                        </div>
                      </div>
                      {/* 数据统计 */}
                      {(account.platform_fans_count !== null || account.platform_follow_count !== null) && (
                        <div className="mt-3 flex gap-4 text-sm">
                          {account.platform_fans_count !== null && (
                            <div>
                              <span className="text-[#9ca3af]">粉丝</span>
                              <span className="ml-1 font-medium">{formatNumber(account.platform_fans_count)}</span>
                            </div>
                          )}
                          {account.platform_follow_count !== null && (
                            <div>
                              <span className="text-[#9ca3af]">关注</span>
                              <span className="ml-1 font-medium">{formatNumber(account.platform_follow_count)}</span>
                            </div>
                          )}
                          {account.platform_like_count !== null && (
                            <div>
                              <span className="text-[#9ca3af]">获赞</span>
                              <span className="ml-1 font-medium">{formatNumber(account.platform_like_count)}</span>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 绑定新账号 */}
          <div>
            <h3 className="text-sm font-medium text-[#e5e7eb] mb-3">
              {accounts.length > 0 ? '绑定更多平台' : '选择平台开始绑定'}
            </h3>
            <div className="space-y-4">
              {PLATFORMS.map((platform) => {
                const bound = getAccount(platform.id);
                const state = platformStates[platform.id];
                const isBinding = state?.binding || false;
                const inputValue = state?.value || '';
                const previewData = state?.preview || null;
                const previewLoading = state?.previewLoading || false;

                return (
                  <div
                    key={platform.id}
                    className={`p-4 bg-[#181b22] rounded-xl border transition-all ${
                      bound ? 'border-green-500/25 bg-green-500/10/30' : 'border-[#2d323c] hover:border-[#2d323c]'
                    }`}
                  >
                    {/* 平台标题 */}
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        {getPlatformIcon(platform.id, 24)}
                        <span className="font-medium text-[#f9fafb]">{platform.name}</span>
                        {platform.hasFreeApi && (
                          <span className="text-xs px-1.5 py-0.5 bg-green-500/15 text-green-300 rounded">支持实时数据</span>
                        )}
                      </div>
                      {bound && (
                        <span className="text-xs text-green-400 flex items-center gap-1">
                          <CheckIcon className="w-4 h-4" /> 已绑定
                        </span>
                      )}
                    </div>

                    {/* 绑定表单 - 仅在未绑定时显示 */}
                    {!bound && (
                      <>
                        {/* 帮助步骤 */}
                        <div className="mb-3 p-3 bg-[#0f1117] rounded-lg">
                          <p className="text-xs font-medium text-[#e5e7eb] mb-2">如何获取链接：</p>
                          <ol className="text-xs text-[#9ca3af] space-y-1">
                            {platform.helpSteps.map((step, i) => (
                              <li key={i} className="flex gap-2">
                                <span className="text-[#6b7280] flex-shrink-0">{i + 1}.</span>
                                <span>{step}</span>
                              </li>
                            ))}
                          </ol>
                        </div>

                        {/* 输入框 */}
                        <div className="flex gap-2">
                          <div className="flex-1 relative">
                            <input
                              type="text"
                              value={inputValue}
                              onChange={(e) => handleInputChange(platform.id, e.target.value)}
                              placeholder={platform.placeholder}
                              className="w-full px-3 py-2 text-sm border border-[#2d323c] rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                            />
                            {inputValue && (
                              <button
                                type="button"
                                onClick={() => {
                                  updatePlatformState(platform.id, { value: '', preview: null });
                                }}
                                className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#6b7280] hover:text-[#9ca3af]"
                              >
                                <XIcon className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleBind(platform.id)}
                            disabled={isBinding || !inputValue.trim()}
                            className={`px-4 py-2 text-sm font-medium text-white rounded-lg transition-all ${
                              isBinding || !inputValue.trim()
                                ? 'bg-gray-300 cursor-not-allowed'
                                : 'hover:opacity-90 active:scale-95'
                            }`}
                            style={!isBinding && inputValue.trim() ? { backgroundColor: platform.color } : {}}
                          >
                            {isBinding ? '绑定中...' : '绑定'}
                          </button>
                        </div>

                        {/* 示例链接 */}
                        <p className="mt-2 text-xs text-[#6b7280]">
                          示例：{platform.exampleUrl}
                        </p>

                        {/* 预览卡片 */}
                        {previewData && (
                          <div className="mt-3 p-3 bg-[#0f1117] rounded-lg border border-[#23272f]">
                            {previewLoading ? (
                              <div className="flex items-center gap-2 text-sm text-[#9ca3af]">
                                <div className="w-4 h-4 border-2 border-[#2d323c] border-t-blue-500 rounded-full animate-spin" />
                                正在获取账号信息...
                              </div>
                            ) : (
                              <div className="flex items-center gap-3">
                                {previewData.avatar ? (
                                  <img
                                    src={previewData.avatar}
                                    alt="头像"
                                    className="w-10 h-10 rounded-full object-cover"
                                    referrerPolicy="no-referrer"
                                  />
                                ) : (
                                  <div className="w-10 h-10 rounded-full bg-[#2d323c] flex items-center justify-center">
                                    {getPlatformIcon(platform.id, 20)}
                                  </div>
                                )}
                                <div className="flex-1 min-w-0">
                                  <div className="font-medium text-[#f9fafb] truncate">
                                    {previewData.name || `UID: ${previewData.uid}`}
                                  </div>
                                  {previewData.fans !== undefined && (
                                    <div className="flex gap-3 text-xs text-[#9ca3af] mt-0.5">
                                      <span>粉丝 {formatNumber(previewData.fans)}</span>
                                      {previewData.follow !== undefined && <span>关注 {formatNumber(previewData.follow)}</span>}
                                    </div>
                                  )}
                                </div>
                                <CheckIcon className="w-5 h-5 text-green-500 flex-shrink-0" />
                              </div>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* 底部说明 */}
          <div className="mt-6 p-4 bg-yellow-500/10 rounded-xl border border-yellow-500/20">
            <h4 className="text-sm font-medium text-yellow-300 mb-2">注意事项</h4>
            <ul className="text-xs text-yellow-300 space-y-1">
              <li className="flex gap-2">
                <span className="flex-shrink-0">-</span>
                <span>绑定账号仅用于展示，不会获取您的账号权限</span>
              </li>
              <li className="flex gap-2">
                <span className="flex-shrink-0">-</span>
                <span>B站账号支持实时显示粉丝数据，其他平台尝试获取公开数据</span>
              </li>
              <li className="flex gap-2">
                <span className="flex-shrink-0">-</span>
                <span>您可以随时解绑已绑定的账号</span>
              </li>
            </ul>
          </div>
        </div>
      </div>
      {!isDesktop && <BottomNavigation />}
    </ResponsiveLayout>
  );
}
