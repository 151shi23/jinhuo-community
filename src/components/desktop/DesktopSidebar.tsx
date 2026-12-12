'use client';

import React, { useState, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import {
  HomeIcon,
  FlameIcon,
  HeartIcon,
  ClockIcon,
  MessageCircleIcon,
  ShareIcon,
  HelpCircleIcon,
  BookOpenIcon,
  CoffeeIcon,
  ZapIcon,
  ShoppingBagIcon,
  TargetIcon,
  AwardIcon,
  UserIcon,
  MegaphoneIcon,
  Cog6ToothIcon,
  MusicIcon,
  GiftIcon,
  GridIcon,
  SearchIcon,
  BookmarkIcon,
  TagIcon,
  TrophyIcon,
  UsersIcon,
  MailIcon,
  CheckCircleIcon,
  ImageIcon,
  StarIcon,
  FolderIcon,
  FileTextIcon,
  VideoIcon,
  CodeIcon,
  PaletteIcon,
  ShieldIcon,
} from '@/components/icons';
import OnlineUsers from '@/components/OnlineUsers';
import { useZhongkaoTheme } from '@/hooks/use-zhongkao-theme';
import { ZhongkaoSidebarGlow } from '@/components/zhongkao/ZhongkaoTheme';
import { getLevelByExperience, getLevelProgress } from '@/lib/level-system';

interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  path: string;
  badge?: number;
}

interface SidebarProps {
  user?: any;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

export default function DesktopSidebar({ user, collapsed = false, onToggleCollapse }: SidebarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [hoveredItem, setHoveredItem] = useState<string | null>(null);
  const [isMounted, setIsMounted] = useState(false);
  const zhongkao = useZhongkaoTheme();

  useEffect(() => {
    setIsMounted(true);
  }, []);

  // 获取最新用户统计数据
  const [userStats, setUserStats] = useState({ post_count: 0, following_count: 0, follower_count: 0, contribution_points: 0, experience: 0 });
  useEffect(() => {
    if (!user?.id) return;
    const fetchUserStats = async () => {
      try {
        const res = await fetch(`/api/user/stats?userId=${user.id}`);
        const data = await res.json();
        if (data.success) {
          setUserStats({
            post_count: data.stats?.post_count || 0,
            following_count: data.stats?.following_count || 0,
            follower_count: data.stats?.follower_count || 0,
            contribution_points: data.stats?.contribution_points || 0,
            experience: data.stats?.experience || 0,
          });
        }
      } catch (e) {
        // 静默处理
      }
    };
    fetchUserStats();
  }, [user?.id]);

  // 主导航 - 对应示例的 section1
  const mainNavItems: NavItem[] = [
    { id: 'home', label: '首页', icon: <HomeIcon size={17} />, path: '/home' },
    { id: 'hot', label: '热门', icon: <FlameIcon size={17} />, path: '/hot' },
    { id: 'follow', label: '关注', icon: <HeartIcon size={17} />, path: '/follow' },
    { id: 'latest', label: '最新', icon: <ClockIcon size={17} />, path: '/latest' },
  ];

  // 社区版块 - 对应示例的 section2
  const communityItems: NavItem[] = [
    { id: 'categories', label: '分类浏览', icon: <TagIcon size={17} />, path: '/categories' },
    { id: 'games', label: '游戏中心', icon: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><line x1="6" x2="10" y1="11" y2="11" /><line x1="8" x2="8" y1="9" y2="13" /><line x1="15" x2="15.01" y1="12" y2="12" /><line x1="18" x2="18.01" y1="10" y2="10" /><path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z" /></svg>
    ), path: '/games' },
    { id: 'channel-pro', label: '频道', icon: <ZapIcon size={17} />, path: '/channel-pro' },
    { id: 'chat', label: '聊天室', icon: <MessageCircleIcon size={17} />, path: '/chat' },
    { id: 'store', label: '插件商店', icon: <ShoppingBagIcon size={17} />, path: '/store' },
    { id: 'search', label: '搜索', icon: <SearchIcon size={17} />, path: '/search' },
    { id: 'resources', label: '收录资源', icon: <FolderIcon size={17} />, path: '/resources' },
    { id: 'resources-doc', label: '资源文档', icon: <FileTextIcon size={17} />, path: '/resources-doc' },
  ];

  // 更多功能 - 对应示例的 section3
  const moreItems: NavItem[] = [
    { id: 'rank', label: '排行榜', icon: <TrophyIcon size={17} />, path: '/rank' },
    { id: 'tournaments', label: '赛事', icon: <TargetIcon size={17} />, path: '/tournaments' },
    { id: 'online-users', label: '在线用户', icon: <UsersIcon size={17} />, path: '/online-users' },
    { id: 'announcements', label: '公告', icon: <MegaphoneIcon size={17} />, path: '/announcements' },
    { id: 'plugins', label: '插件', icon: <CodeIcon size={17} />, path: '/plugins' },
    { id: 'novels', label: '小说', icon: <BookOpenIcon size={17} />, path: '/novels' },
    { id: 'music', label: '音乐', icon: <MusicIcon size={17} />, path: '/music' },
    { id: 'ai-image', label: 'AI生图', icon: <ImageIcon size={17} />, path: '/ai-image' },
    { id: 'fire-coins', label: '火花币', icon: <GiftIcon size={17} />, path: '/fire-coins' },
    { id: 'redeem', label: '兑换码', icon: <CheckCircleIcon size={17} />, path: '/redeem' },
    { id: 'video-accounts', label: '短视频账号', icon: <VideoIcon size={17} />, path: '/video-accounts' },
    { id: 'theme-store', label: '主题商店', icon: <PaletteIcon size={17} />, path: '/theme-store' },
    { id: 'share-codes', label: '分享码', icon: <ShareIcon size={17} />, path: '/share-codes' },
    { id: 'aegis', label: 'AEGIS反作弊', icon: <ShieldIcon size={17} />, path: '/aegis' },
    { id: 'mc-tasks', label: 'MC任务', icon: <AwardIcon size={17} />, path: '/mc-tasks' },
    { id: 'fortune-cards', label: '运势卡片', icon: <StarIcon size={17} />, path: '/fortune-cards' },
  ];

  const getIsActive = (path: string) => {
    if (path === '/home' && pathname === '/home') return true;
    if (path !== '/home' && pathname.startsWith(path)) return true;
    return false;
  };

  // 访客模式下限制访问的路径
  const guestRestrictedPaths = ['/publish', '/profile', '/store', '/fire-coins', '/settings', '/channel-pro', '/mc-tasks'];
  
  const handleNavClick = (path: string) => {
    const guestMode = localStorage.getItem('guest_mode');
    const userStr = localStorage.getItem('user');
    const isGuest = guestMode === 'true' && !userStr;
    
    if (isGuest && guestRestrictedPaths.some(p => path.startsWith(p))) {
      localStorage.removeItem('guest_mode');
      router.push('/login');
      return;
    }
    router.push(path);
  };

  // 计算用户等级（使用统一的等级系统）
  const userExperience = user?.experience || userStats.experience || 0;
  const levelInfo = getLevelByExperience(userExperience);
  const progressPercent = getLevelProgress(userExperience);

  if (!isMounted) return null;

  return (
    <aside
      className={`
        lg-sidebar fixed left-0 top-0 bottom-0 z-40 flex flex-col
        transition-all duration-300 ease-[var(--ease-out-expo)]
        ${collapsed ? 'w-[72px]' : 'w-[210px]'}
      `}
    >
      {/* 中考主题侧边栏渐变 */}
      {zhongkao.isActive && <ZhongkaoSidebarGlow />}

      {/* Logo Area */}
      <div className={`
        flex items-center px-5 py-5 pb-4
        ${collapsed ? 'justify-center' : 'gap-2.5'}
      `}>
        <div 
          className="flex items-center gap-2.5 cursor-pointer group"
          onClick={() => router.push('/home')}
        >
          <div className="w-8 h-8 rounded-lg bg-[#c89b5c] flex items-center justify-center shadow-lg group-hover:shadow-amber-500/30 transition-shadow">
            <img 
              src="/assets/logo.webp" 
              alt="Logo" 
              className="w-6 h-6 object-contain rounded"
            />
          </div>
          {!collapsed && (
            <span className="text-[14.5px] font-medium text-[#e0dcd4] tracking-wide">
              方块社区
            </span>
          )}
        </div>
      </div>

      {/* Scrollable Navigation */}
      <div className="flex-1 overflow-y-auto overflow-x-hidden scrollbar-thin">
        {/* Section 1: Main Nav */}
        <nav className="px-2.5 py-0.5">
          {mainNavItems.map((item, idx) => {
            const isActive = getIsActive(item.path);
            return (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.path)}
                onMouseEnter={() => setHoveredItem(item.id)}
                onMouseLeave={() => setHoveredItem(null)}
                className={`
                  w-full flex items-center gap-2.5 rounded-lg transition-all duration-200 relative
                  ${collapsed ? 'justify-center px-0 py-2' : 'px-3 py-2'}
                  ${isActive
                    ? 'bg-[rgba(200,155,92,0.12)] text-[#c89b5c] font-medium'
                    : hoveredItem === item.id
                      ? 'bg-[rgba(255,255,255,0.02)] text-[#e0dcd4]'
                      : 'text-[#8a8278] hover:text-[#e0dcd4]'
                  }
                `}
                style={{ animationDelay: `${idx * 0.03}s` }}
              >
                {/* Active indicator bar */}
                {isActive && !collapsed && (
                  <span className="absolute left-[-10px] top-1/2 -translate-y-1/2 w-[3px] h-[18px] bg-[#c89b5c] rounded-r-sm" />
                )}
                <span className={`flex-shrink-0 ${isActive ? 'opacity-100' : 'opacity-60'}`}>
                  {item.icon}
                </span>
                {!collapsed && (
                  <span className="text-[13px] truncate">{item.label}</span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Divider */}
        <div className="h-px bg-[#1e1c18] mx-4 my-2" />

        {/* Section Label: 社区版块 */}
        {!collapsed && (
          <div className="px-3 py-1.5 text-[10px] font-medium text-[#38342e] tracking-widest uppercase">
            社区版块
          </div>
        )}

        {/* Section 2: Community */}
        <nav className="px-2.5 py-0.5">
          {communityItems.map((item, idx) => {
            const isActive = getIsActive(item.path);
            return (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.path)}
                onMouseEnter={() => setHoveredItem(item.id)}
                onMouseLeave={() => setHoveredItem(null)}
                className={`
                  w-full flex items-center gap-2.5 rounded-lg transition-all duration-200 relative
                  ${collapsed ? 'justify-center px-0 py-2' : 'px-3 py-2'}
                  ${isActive
                    ? 'bg-[rgba(200,155,92,0.12)] text-[#c89b5c] font-medium'
                    : hoveredItem === item.id
                      ? 'bg-[rgba(255,255,255,0.02)] text-[#e0dcd4]'
                      : 'text-[#8a8278] hover:text-[#e0dcd4]'
                  }
                `}
                style={{ animationDelay: `${(idx + 4) * 0.03}s` }}
              >
                {isActive && !collapsed && (
                  <span className="absolute left-[-10px] top-1/2 -translate-y-1/2 w-[3px] h-[18px] bg-[#c89b5c] rounded-r-sm" />
                )}
                <span className={`flex-shrink-0 ${isActive ? 'opacity-100' : 'opacity-60'}`}>
                  {item.icon}
                </span>
                {!collapsed && (
                  <span className="text-[13px] truncate">{item.label}</span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Divider */}
        <div className="h-px bg-[#1e1c18] mx-4 my-2" />

        {/* AI Assistant Card */}
        {!collapsed ? (
          <div className="px-2.5 py-1">
            <button
              onClick={() => {
                // 触发 AI 面板打开 - 通过自定义事件
                window.dispatchEvent(new CustomEvent('ai-chat-toggle'));
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg bg-gradient-to-r from-[rgba(200,155,92,0.08)] to-[rgba(200,155,92,0.03)] border border-[rgba(200,155,92,0.15)] hover:border-[rgba(200,155,92,0.3)] text-[#c89b5c] transition-all duration-200 group"
            >
              <svg className="w-4 h-4 flex-shrink-0 group-hover:scale-110 transition-transform" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 3l1.912 5.813a2 2 0 001.275 1.275L21 12l-5.813 1.912a2 2 0 00-1.275 1.275L12 21l-1.912-5.813a2 2 0 00-1.275-1.275L3 12l5.813-1.912a2 2 0 001.275-1.275L12 3z" />
              </svg>
              <div className="text-left flex-1">
                <div className="text-[12px] font-medium">AI 助手</div>
                <div className="text-[10px] text-[#504a42]">GPT5.5 智能对话</div>
              </div>
              <span className="w-1.5 h-1.5 rounded-full bg-[#7ab882] animate-pulse" />
            </button>
          </div>
        ) : (
          <div className="px-2.5 py-1">
            <button
              onClick={() => window.dispatchEvent(new CustomEvent('ai-chat-toggle'))}
              className="w-full flex items-center justify-center py-2 rounded-lg text-[#c89b5c] hover:bg-[rgba(200,155,92,0.08)] transition-all"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 3l1.912 5.813a2 2 0 001.275 1.275L21 12l-5.813 1.912a2 2 0 00-1.275 1.275L12 21l-1.912-5.813a2 2 0 00-1.275-1.275L3 12l5.813-1.912a2 2 0 001.275-1.275L12 3z" />
              </svg>
            </button>
          </div>
        )}

        {/* Divider */}
        <div className="h-px bg-[#1e1c18] mx-4 my-2" />

        {/* Section Label: 更多功能 */}
        {!collapsed && (
          <div className="px-3 py-1.5 text-[10px] font-medium text-[#38342e] tracking-widest uppercase">
            更多功能
          </div>
        )}

        {/* Section 3: More */}
        <nav className="px-2.5 py-0.5">
          {moreItems.map((item, idx) => {
            const isActive = getIsActive(item.path);
            return (
              <button
                key={item.id}
                onClick={() => handleNavClick(item.path)}
                onMouseEnter={() => setHoveredItem(item.id)}
                onMouseLeave={() => setHoveredItem(null)}
                className={`
                  w-full flex items-center gap-2.5 rounded-lg transition-all duration-200 relative
                  ${collapsed ? 'justify-center px-0 py-2' : 'px-3 py-2'}
                  ${isActive
                    ? 'bg-[rgba(200,155,92,0.12)] text-[#c89b5c] font-medium'
                    : hoveredItem === item.id
                      ? 'bg-[rgba(255,255,255,0.02)] text-[#e0dcd4]'
                      : 'text-[#8a8278] hover:text-[#e0dcd4]'
                  }
                `}
                style={{ animationDelay: `${(idx + 10) * 0.03}s` }}
              >
                {isActive && !collapsed && (
                  <span className="absolute left-[-10px] top-1/2 -translate-y-1/2 w-[3px] h-[18px] bg-[#c89b5c] rounded-r-sm" />
                )}
                <span className={`flex-shrink-0 ${isActive ? 'opacity-100' : 'opacity-60'}`}>
                  {item.icon}
                </span>
                {!collapsed && (
                  <span className="text-[13px] truncate">{item.label}</span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Admin Section */}
        {user?.isAdmin && !collapsed && (
          <>
            <div className="h-px bg-[#1e1c18] mx-4 my-2" />
            <div className="px-3 py-1.5 text-[10px] font-medium text-[#38342e] tracking-widest uppercase">
              管理
            </div>
            <nav className="px-2.5 py-0.5">
              <button
                onClick={() => router.push('/admin')}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[#8a8278] hover:text-[#c89b5c] hover:bg-[rgba(200,155,92,0.05)] transition-all"
              >
                <Cog6ToothIcon size={17} />
                <span className="text-[13px]">管理后台</span>
              </button>
              <button
                onClick={() => router.push('/admin/announcements')}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[#8a8278] hover:text-[#c89b5c] hover:bg-[rgba(200,155,92,0.05)] transition-all"
              >
                <MegaphoneIcon size={17} />
                <span className="text-[13px]">公告管理</span>
              </button>
              <button
                onClick={() => router.push('/admin/resources')}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-[#8a8278] hover:text-[#c89b5c] hover:bg-[rgba(200,155,92,0.05)] transition-all"
              >
                <FolderIcon size={17} />
                <span className="text-[13px]">资源管理</span>
              </button>
            </nav>
          </>
        )}
      </div>

      {/* Bottom Section - User Info */}
      {!collapsed && (
        <div className="border-t border-[#1e1c18] px-4 py-3.5 bg-[#0e0d0b]">
          {user ? (
            <>
              {/* User Info */}
              <div className="flex items-center gap-2.5 mb-2.5">
                <div className="w-9 h-9 rounded-full bg-[#c89b5c] flex items-center justify-center text-[#080706] text-sm font-medium flex-shrink-0 relative">
                  {(user.username || user.email || 'U')[0].toUpperCase()}
                  {/* Online indicator */}
                  <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#7ab882] border-2 border-[#0e0d0b]" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-[13px] font-medium text-[#e0dcd4] flex items-center gap-1.5">
                    <span className="truncate">{user.username || user.email?.split('@')[0]}</span>
                    <span className="text-[10px] bg-[rgba(200,155,92,0.12)] text-[#c89b5c] px-1.5 py-0.5 rounded font-normal">
                      LV.{levelInfo.level}
                    </span>
                  </div>
                  <div className="text-[11px] text-[#504a42] mt-0.5">{levelInfo.name}</div>
                  <div className="flex items-center gap-1 text-[10.5px] text-[#7ab882] mt-0.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#7ab882]" />
                    在线
                  </div>
                </div>
              </div>

              {/* Progress Bar */}
              <div className="mb-3">
                <div className="h-[3px] bg-[#1e1c18] rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-[#c89b5c] rounded-full transition-all duration-500"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
                <div className="text-[10px] text-[#38342e] mt-1 font-mono font-light">
                  {userExperience} EXP · {levelInfo.name}
                </div>
              </div>

              {/* Stats */}
              <div className="flex text-center">
                <div className="flex-1">
                  <div className="text-[15px] font-semibold text-[#e0dcd4] font-serif">
                    {userStats.post_count || user?.post_count || 0}
                  </div>
                  <div className="text-[10px] text-[#38342e] mt-0.5">帖子</div>
                </div>
                <div className="flex-1">
                  <div className="text-[15px] font-semibold text-[#e0dcd4] font-serif">
                    {userStats.following_count || user?.following_count || 0}
                  </div>
                  <div className="text-[10px] text-[#38342e] mt-0.5">关注</div>
                </div>
                <div className="flex-1">
                  <div className="text-[15px] font-semibold text-[#e0dcd4] font-serif">
                    {userStats.follower_count || user?.follower_count || 0}
                  </div>
                  <div className="text-[10px] text-[#38342e] mt-0.5">粉丝</div>
                </div>
              </div>
            </>
          ) : (
            <button
              onClick={() => router.push('/login')}
              className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-[#8a8278] hover:text-[#c89b5c] hover:bg-[rgba(200,155,92,0.05)] transition-all"
            >
              <UserIcon size={18} />
              <span className="text-[13px]">登录 / 注册</span>
            </button>
          )}

          {/* Collapse Toggle */}
          <button
            onClick={onToggleCollapse}
            className="w-full flex items-center gap-2.5 px-3 py-2 mt-2 rounded-lg text-[#504a42] hover:text-[#e0dcd4] hover:bg-[rgba(255,255,255,0.02)] transition-all"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
            <span className="text-[12px]">收起侧栏</span>
          </button>
        </div>
      )}

      {/* Collapsed bottom */}
      {collapsed && (
        <div className="border-t border-[#1e1c18] p-2">
          <button
            onClick={onToggleCollapse}
            className="w-full flex items-center justify-center py-2 rounded-lg text-[#504a42] hover:text-[#e0dcd4] hover:bg-[rgba(255,255,255,0.02)] transition-all"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
        </div>
      )}
    </aside>
  );
}
