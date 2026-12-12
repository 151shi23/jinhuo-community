'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import {
  ChevronRightIcon,
  ChevronLeftIcon,
  ShieldIcon,
  BellIcon,
  PaletteIcon,
  FileTextIcon,
  LockIcon,
  HelpCircleIcon,
  InfoIcon,
  TrashIcon,
  LogOutIcon,
  MusicIcon,
  ZapIcon,
  LinkIcon,
  EyeOffIcon,
  ClockIcon,
  HistoryIcon,
  FolderIcon,
} from '@/components/icons';
import AdBanner from '@/components/AdBanner';
import { loadSettings, saveSettings } from '@/lib/user-settings';
import { authFetch, clearAuthAndRedirect } from '@/lib/auth-fetch';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import DesktopSettings from '@/components/desktop/DesktopSettings';
import { useIsDesktop } from '@/hooks/use-device';

// 设置项类型
interface SettingItem {
  id: string;
  label: string;
  description?: string;
  icon: React.ReactNode;
  path?: string;
  onClick?: () => void;
  danger?: boolean;
}

interface SettingGroup {
  id: string;
  title: string;
  items: SettingItem[];
}

export default function SettingsPage() {
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const [user, setUser] = useState<any>(null);
  const [notificationEnabled, setNotificationEnabled] = useState(true);
  const [darkMode, setDarkMode] = useState(false);
  const [privacyMode, setPrivacyMode] = useState(true); // 防打扰模式默认开启
  const [hideOnlineStatus, setHideOnlineStatus] = useState(false); // 隐藏在线状态
  const [hideActivity, setHideActivity] = useState(false); // 隐藏活动记录
  const [antiScrapeLevel, setAntiScrapeLevel] = useState<'low' | 'medium' | 'high'>('medium'); // 反爬虫等级
  const [musicFloatingEnabled, setMusicFloatingEnabled] = useState(true);
  const [pretextEnabled, setPretextEnabled] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [isScrolling, setIsScrolling] = useState(false);
  const pageRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const scrollTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/login');
      return;
    }
    setUser(JSON.parse(userStr));
    
    // 加载音乐悬浮球设置
    const savedMusicFloating = localStorage.getItem('musicFloatingEnabled');
    if (savedMusicFloating !== null) {
      setMusicFloatingEnabled(savedMusicFloating === 'true');
    }

    // 加载 Beta 功能设置
    const settings = loadSettings();
    setPretextEnabled(settings.betaFeatures?.pretextEnabled ?? false);

    // 加载防打扰模式设置
    authFetch('/api/user/privacy')
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          setPrivacyMode(data.privacy_mode);
        }
      })
      .catch(err => console.error('加载防打扰设置失败:', err));
    
    // 页面进入动画
    requestAnimationFrame(() => {
      setIsVisible(true);
    });
  }, [router]);
  
  // 滚动动态模糊
  const handleScroll = useCallback(() => {
    setIsScrolling(true);
    if (scrollTimeoutRef.current) {
      clearTimeout(scrollTimeoutRef.current);
    }
    scrollTimeoutRef.current = setTimeout(() => {
      setIsScrolling(false);
    }, 150);
  }, []);
  
  useEffect(() => {
    const scrollContainer = scrollRef.current;
    if (scrollContainer) {
      scrollContainer.addEventListener('scroll', handleScroll, { passive: true });
      return () => scrollContainer.removeEventListener('scroll', handleScroll);
    }
  }, [handleScroll]);

  // 切换音乐悬浮球
  const toggleMusicFloating = () => {
    const newValue = !musicFloatingEnabled;
    setMusicFloatingEnabled(newValue);
    localStorage.setItem('musicFloatingEnabled', String(newValue));
  };

  // 切换 Pretext 功能
  const togglePretext = () => {
    const newValue = !pretextEnabled;
    setPretextEnabled(newValue);
    const settings = loadSettings();
    settings.betaFeatures = {
      ...settings.betaFeatures,
      pretextEnabled: newValue,
    };
    saveSettings(settings);
  };

  // 切换防打扰模式
  const togglePrivacyMode = async () => {
    const newValue = !privacyMode;
    setPrivacyMode(newValue);
    
    try {
      const response = await authFetch('/api/user/privacy', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ privacy_mode: newValue }),
      });
      
      if (response.ok) {
        const data = await response.json();
        // 显示成功提示
        const toast = document.createElement('div');
        toast.className = 'fixed top-4 left-1/2 -translate-x-1/2 bg-[#181b22] border border-[#23272f] text-[#e5e7eb] px-4 py-2 rounded-lg shadow-lg z-50';
        toast.textContent = data.message || (newValue ? '防打扰模式已开启' : '防打扰模式已关闭');
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), 2000);
      }
    } catch (error) {
      console.error('更新防打扰设置失败:', error);
    }
  };

  // 切换隐藏在线状态
  const toggleHideOnlineStatus = () => {
    const newValue = !hideOnlineStatus;
    setHideOnlineStatus(newValue);
    const settings = loadSettings();
    saveSettings(settings);
    showToast(newValue ? '在线状态已隐藏' : '在线状态已显示');
  };

  // 切换隐藏活动记录
  const toggleHideActivity = () => {
    const newValue = !hideActivity;
    setHideActivity(newValue);
    const settings = loadSettings();
    saveSettings(settings);
    showToast(newValue ? '活动记录已隐藏' : '活动记录已显示');
  };

  // 切换反爬虫等级
  const cycleAntiScrapeLevel = () => {
    const levels: Array<'low' | 'medium' | 'high'> = ['low', 'medium', 'high'];
    const currentIndex = levels.indexOf(antiScrapeLevel);
    const nextLevel = levels[(currentIndex + 1) % levels.length];
    setAntiScrapeLevel(nextLevel);
    const settings = loadSettings();
    saveSettings(settings);
    const levelNames = { low: '低', medium: '中', high: '高' };
    showToast(`反爬虫保护等级: ${levelNames[nextLevel]}`);
  };

  // 显示提示
  const showToast = (message: string) => {
    const toast = document.createElement('div');
    toast.className = 'fixed top-4 left-1/2 -translate-x-1/2 bg-[#181b22] border border-[#23272f] text-[#e5e7eb] px-4 py-2 rounded-lg shadow-lg z-50';
    toast.textContent = message;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 2000);
  };

  // 设置分组配置
  const settingGroups: SettingGroup[] = [
    {
      id: 'account',
      title: '账号与安全',
      items: [
        {
          id: 'aegis',
          label: 'AEGIS · 安全中心',
          description: '账号风险评估与防护',
          icon: <ShieldIcon size={20} />,
          path: '/aegis',
        },
        {
          id: 'oauth',
          label: '第三方授权',
          description: '管理第三方应用绑定与授权',
          icon: <LinkIcon size={20} />,
          path: '/settings/oauth',
        },
        {
          id: 'video-accounts',
          label: '短视频账号绑定',
          description: '绑定B站、抖音等短视频平台账号',
          icon: <LinkIcon size={20} />,
          path: '/video-accounts',
        },
        {
          id: 'privacy',
          label: '防打扰模式',
          description: privacyMode ? '已开启 - 邮箱已隐藏，防止信息抓取' : '已关闭 - 邮箱可见',
          icon: <LockIcon size={20} />,
          onClick: () => togglePrivacyMode(),
        },
        {
          id: 'hide-online',
          label: '隐藏在线状态',
          description: hideOnlineStatus ? '已开启 - 他人无法看到你的在线状态' : '已关闭 - 他人可以看到你的在线状态',
          icon: <EyeOffIcon size={20} />,
          onClick: () => toggleHideOnlineStatus(),
        },
        {
          id: 'hide-activity',
          label: '隐藏活动记录',
          description: hideActivity ? '已开启 - 他人无法看到你的发帖/评论记录' : '已关闭 - 他人可以看到你的活动',
          icon: <HistoryIcon size={20} />,
          onClick: () => toggleHideActivity(),
        },
        {
          id: 'anti-scraping',
          label: '反爬虫保护',
          description: antiScrapeLevel === 'high' ? '高级 - 严格限制 API 访问频率' : antiScrapeLevel === 'medium' ? '中级 - 适度限制' : '低级 - 基本保护',
          icon: <ShieldIcon size={20} />,
          onClick: () => cycleAntiScrapeLevel(),
        },
        {
          id: 'login-keys',
          label: '登录密钥',
          description: '设置5位登录密钥，搭配系统密钥免密登录',
          icon: <LockIcon size={20} />,
          path: '/settings/login-keys',
        },
      ],
    },
    {
      id: 'preferences',
      title: '偏好设置',
      items: [
        {
          id: 'theme',
          label: '主题设置',
          description: '选择你喜欢的主题风格',
          icon: <PaletteIcon size={20} />,
          path: '/theme-store',
        },
        {
          id: 'music-floating',
          label: '音乐悬浮球',
          description: musicFloatingEnabled ? '已开启' : '已关闭',
          icon: <MusicIcon size={20} />,
          onClick: toggleMusicFloating,
        },
        {
          id: 'notifications',
          label: '消息通知',
          description: notificationEnabled ? '已开启' : '已关闭',
          icon: <BellIcon size={20} />,
          onClick: () => setNotificationEnabled(!notificationEnabled),
        },
        {
          id: 'beta-features',
          label: 'Beta 功能',
          description: pretextEnabled ? '已开启' : '已关闭',
          icon: <ZapIcon size={20} />,
          onClick: togglePretext,
        },
      ],
    },
    {
      id: 'about',
      title: '关于',
      items: [
        {
          id: 'docs',
          label: '使用文档',
          description: '了解如何使用本应用',
          icon: <FileTextIcon size={20} />,
          path: '/docs',
        },
        {
          id: 'help',
          label: '帮助与反馈',
          description: '遇到问题？联系我们',
          icon: <HelpCircleIcon size={20} />,
          onClick: () => alert('功能开发中'),
        },
        {
          id: 'about-app',
          label: '关于应用',
          description: '版本 3.0.0',
          icon: <InfoIcon size={20} />,
          onClick: () => alert('烬火社区OL v3.0.0'),
        },
      ],
    },
    // 管理员专属分组
    ...(user?.role === 'admin'
      ? [
          {
            id: 'admin',
            title: '管理员',
            items: [
              {
                id: 'admin-oauth',
                label: '第三方应用管理',
                description: '注册和管理 OAuth 授权应用',
                icon: <ShieldIcon size={20} />,
                path: '/admin/oauth-apps',
              },
              {
                id: 'admin-resources',
                label: '收录资源管理',
                description: '上传、管理收录的资源文件',
                icon: <FolderIcon size={20} />,
                path: '/admin/resources',
              },
            ] as SettingItem[],
          },
        ]
      : []),
    {
      id: 'danger',
      title: '危险操作',
      items: [
        {
          id: 'clear-cache',
          label: '清除缓存',
          description: '清除本地存储的数据',
          icon: <TrashIcon size={20} />,
          onClick: () => {
            if (confirm('确定要清除缓存吗？')) {
              localStorage.clear();
              sessionStorage.clear();
              alert('缓存已清除');
              router.push('/login');
            }
          },
        },
        {
          id: 'logout',
          label: '退出登录',
          icon: <LogOutIcon size={20} />,
          danger: true,
          onClick: () => {
            if (confirm('确定要退出登录吗？')) {
              localStorage.removeItem('user');
              router.push('/home');
            }
          },
        },
      ],
    },
  ];

  if (!user) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-[#2d323c] border-t-gray-900 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <ResponsiveLayout user={user} title="设置" showRightPanel={false}>
    {isDesktop ? (
      <DesktopSettings
        user={user}
        onLogout={() => {
          if (confirm('确定要退出登录吗？')) {
            localStorage.removeItem('user');
            router.push('/home');
          }
        }}
        onNavigate={(path) => router.push(path)}
      />
    ) : (
    <div 
      ref={pageRef}
      className="min-h-screen bg-[#0f1117] pb-20"
      style={{
        opacity: isVisible ? 1 : 0,
        transform: isVisible ? 'translateX(0) scale(1)' : 'translateX(30px) scale(0.98)',
        filter: isVisible ? 'blur(0)' : 'blur(8px)',
        transition: 'all 0.5s cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      {/* 头部 - 高斯模糊 */}
      <div className="sticky top-0 z-20 lg-topbar">
        <div className="flex items-center h-12 px-4">
          <button
            onClick={() => router.back()}
            className="p-2 -ml-2 text-[#9ca3af] hover:text-[#f9fafb] active:scale-90"
            style={{ transition: 'all 150ms cubic-bezier(0.34, 1.56, 0.64, 1)' }}
          >
            <ChevronLeftIcon size={20} />
          </button>
          <h1 className="ml-2 text-base font-semibold text-[#f9fafb]">设置</h1>
        </div>
      </div>

      {/* 用户信息卡片 */}
      <div 
        className="p-4"
        style={{
          opacity: isVisible ? 1 : 0,
          transform: isVisible ? 'translateY(0)' : 'translateY(-10px)',
          filter: isVisible ? 'blur(0)' : 'blur(4px)',
          transition: 'all 0.4s cubic-bezier(0.16, 1, 0.3, 1) 0.1s',
        }}
      >
        <div className="lg-card lg-hover rounded-2xl p-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-[#23272f] rounded-xl flex items-center justify-center">
              <span className="text-lg font-semibold text-[#9ca3af]">
                {(user.username || user.email?.split('@')[0] || 'U')[0].toUpperCase()}
              </span>
            </div>
            <div className="flex-1">
              <p className="font-medium text-[#f9fafb]">
                {user.username || user.email?.split('@')[0] || '用户'}
              </p>
              <p className="text-sm text-[#9ca3af]">{user.email}</p>
            </div>
            <ChevronRightIcon size={16} className="text-[#6b7280]" />
          </div>
        </div>
      </div>

      {/* 广告位 */}
      <div className="px-4 py-2">
        <AdBanner slotId="settings_top" type="banner" className="rounded-xl overflow-hidden" />
      </div>

      {/* 设置列表 */}
      <div 
        ref={scrollRef}
        className="px-4 space-y-3"
        style={{
          filter: isScrolling ? 'blur(0.5px)' : 'blur(0)',
          transition: 'filter 0.15s ease-out',
        }}
      >
        {settingGroups.map((group, groupIndex) => (
          <div 
            key={group.id} 
            className="lg-card rounded-2xl overflow-hidden"
            style={{
              opacity: isVisible ? 1 : 0,
              transform: isVisible ? 'translateY(0)' : 'translateY(20px)',
              filter: isVisible ? 'blur(0)' : 'blur(4px)',
              transition: 'all 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
              transitionDelay: `${0.15 + groupIndex * 0.08}s`,
            }}
          >
            {/* 分组标题 */}
            {group.title && (
              <div className="px-4 py-3 border-b border-[#23272f]">
                <span className="text-xs font-medium text-[#6b7280] uppercase tracking-wider">
                  {group.title}
                </span>
              </div>
            )}

            {/* 设置项 */}
            <div className="divide-y divide-[#23272f]">
              {group.items.map((item, itemIndex) => (
                <button
                  key={item.id}
                  onClick={() => {
                    if (item.onClick) item.onClick();
                    else if (item.path) router.push(item.path);
                  }}
                  className={`
                    w-full px-4 py-3.5 flex items-center justify-between
                    hover:bg-[#0f1117] active:scale-[0.99] transition-all duration-200
                    ${item.danger ? 'hover:bg-red-500/10 active:bg-red-500/15' : ''}
                  `}
                  style={{
                    opacity: isVisible ? 1 : 0,
                    transform: isVisible ? 'translateX(0)' : 'translateX(-10px)',
                    transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
                    transitionDelay: `${0.2 + groupIndex * 0.08 + itemIndex * 0.03}s`,
                  }}
                >
                  <div className="flex items-center gap-3">
                    <div 
                      className={`w-9 h-9 rounded-xl flex items-center justify-center transition-transform duration-200 hover:scale-105
                      ${item.danger ? 'bg-red-500/15 text-red-500' : 'bg-[#23272f] text-[#9ca3af]'}`}
                    >
                      {item.icon}
                    </div>
                    <div className="text-left">
                      <div className={`text-sm font-medium ${item.danger ? 'text-red-500' : 'text-[#f9fafb]'}`}>
                        {item.label}
                      </div>
                      {item.description && (
                        <div className="text-xs text-[#6b7280] mt-0.5">{item.description}</div>
                      )}
                    </div>
                  </div>
                  {!item.danger && (
                    <ChevronRightIcon size={16} className="text-[#6b7280]" />
                  )}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <BottomNavigation />
    </div>
    )}
    </ResponsiveLayout>
  );
}
