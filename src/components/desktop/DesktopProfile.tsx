'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import LevelBadge from '@/components/level-badge';
import DisplayRenderer, { DisplayData } from '@/components/oauth/DisplayRenderer';
import AdBanner from '@/components/AdBanner';
import {
  ChevronRightIcon,
  ArticleIcon,
  MessageCircleIcon,
  BellIcon,
  StarIcon,
  ShieldIcon,
  CoinIcon,
  SettingsIcon,
  BookOpenIcon,
  PaletteIcon,
  GiftIcon,
  FlameIcon,
  AwardIcon,
  GamepadIcon,
} from '@/components/icons';

interface DesktopProfileProps {
  user: any;
  stats: { posts: number; comments: number; likes: number; daysActive: number };
  fireCoins: number;
  hasSignedInToday: boolean;
  onSignIn: () => void;
  onNavigate: (path: string) => void;
  onLogout: () => void;
  isModerator: boolean;
  isAdmin: boolean;
  oauthApps?: Array<{
    appName: string;
    appUrl: string;
    description: string;
    iconUrl?: string;
    displayData?: DisplayData | null;
    boundAt: string;
  }>;
}

export default function DesktopProfile({
  user,
  stats,
  fireCoins,
  hasSignedInToday,
  onSignIn,
  onNavigate,
  onLogout,
  isModerator,
  isAdmin,
  oauthApps = [],
}: DesktopProfileProps) {
  const router = useRouter();

  const menuGroups = [
    {
      label: '内容',
      items: [
        { id: 'my-posts', label: '我的帖子', icon: <ArticleIcon size={16} />, desc: `${stats.posts} 篇`, path: '/profile?view=posts' },
        { id: 'my-comments', label: '我的评论', icon: <MessageCircleIcon size={16} />, desc: `${stats.comments} 条`, path: '/profile?view=comments' },
        { id: 'notifications', label: '通知', icon: <BellIcon size={16} />, path: '/profile?view=notifications' },
        { id: 'favorites', label: '收藏', icon: <StarIcon size={16} />, path: '/profile?view=favorites' },
      ],
    },
    {
      label: '资产',
      items: [
        { id: 'fire-coins', label: '火币', icon: <CoinIcon size={16} />, desc: `${fireCoins} 🔥`, path: '/fire-coins' },
        { id: 'checkin-codes', label: '签到激活码', icon: <GiftIcon size={16} />, desc: '每日签到领取', path: '/checkin-codes' },
        { id: 'store', label: '积分商城', icon: <GiftIcon size={16} />, path: '/store' },
      ],
    },
    {
      label: '创作',
      items: [
        { id: 'novels', label: '小说', icon: <BookOpenIcon size={16} />, path: '/novels/manage' },
        { id: 'themes', label: '主题', icon: <PaletteIcon size={16} />, path: '/theme-store-v3/my-themes' },
        { id: 'plugins', label: '插件', icon: <PaletteIcon size={16} />, path: '/plugins/my' },
      ],
    },
    {
      label: '游戏',
      items: [
        { id: 'mc-tasks', label: 'MC 联动任务', icon: <GamepadIcon size={16} />, desc: '绑定账号 / 完成任务', path: '/mc-tasks' },
        { id: 'minecraft', label: 'MC 网页版', icon: <GamepadIcon size={16} />, desc: '网页版 Minecraft 多人联机', path: '/minecraft' },
      ],
    },
    ...(isAdmin || isModerator ? [{
      label: '管理',
      items: [
        ...(isAdmin ? [{ id: 'admin', label: '管理后台', icon: <ShieldIcon size={16} />, path: '/admin' }] : []),
        ...(isModerator ? [{ id: 'moderate', label: '审核中心', icon: <ShieldIcon size={16} />, path: '/moderate/posts' }] : []),
      ],
    }] : []),
    {
      label: '其他',
      items: [
        { id: 'settings', label: '设置', icon: <SettingsIcon size={16} />, path: '/settings' },
        { id: 'rank', label: '等级与签到', icon: <AwardIcon size={16} />, path: '/rank' },
        { id: 'logout', label: '退出登录', icon: <FlameIcon size={16} />, danger: true, action: 'logout' as const },
      ],
    },
  ];

  return (
    <div className="max-w-3xl mx-auto">
      {/* 个人主页顶部广告 */}
      <div className="mb-4">
        <AdBanner slotId="profile_top" type="banner" className="rounded-xl overflow-hidden" />
      </div>

      {/* 用户信息卡片 */}
      <div className="lg-card rounded-2xl p-6 mb-6">
        <div className="flex items-start gap-5">
          <div className="w-20 h-20 bg-[#23272f] rounded-2xl flex items-center justify-center flex-shrink-0">
            {user?.avatar ? (
              <img src={user.avatar} alt="" className="w-full h-full rounded-2xl object-cover" />
            ) : (
              <span className="text-3xl font-semibold text-[#9ca3af]">
                {(user?.username || user?.email?.split('@')[0] || 'U')[0].toUpperCase()}
              </span>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-bold text-[#f9fafb]">
                {user?.username || user?.email?.split('@')[0] || '用户'}
              </h2>
              {user?.experience !== undefined && <LevelBadge points={user.experience} />}
            </div>
            <p className="text-sm text-[#9ca3af] mt-1">{user?.email}</p>
            {user?.bio && <p className="text-sm text-[#9ca3af] mt-2">{user.bio}</p>}
            
            {/* 统计 */}
            <div className="flex items-center gap-5 mt-4">
              <div className="text-center">
                <p className="text-lg font-bold text-[#f9fafb]">{stats.posts}</p>
                <p className="text-xs text-[#6b7280]">帖子</p>
              </div>
              <div className="text-center">
                <p className="text-lg font-bold text-[#f9fafb]">{stats.comments}</p>
                <p className="text-xs text-[#6b7280]">评论</p>
              </div>
              <div className="text-center">
                <p className="text-lg font-bold text-[#f9fafb]">{stats.likes}</p>
                <p className="text-xs text-[#6b7280]">获赞</p>
              </div>
              <div className="text-center">
                <p className="text-lg font-bold text-[#f9fafb]">{stats.daysActive}</p>
                <p className="text-xs text-[#6b7280]">天</p>
              </div>
            </div>
          </div>

          {/* 签到按钮 */}
          <button
            onClick={onSignIn}
            disabled={hasSignedInToday}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-all flex-shrink-0 flex items-center gap-1.5 ${
              hasSignedInToday
                ? 'bg-[#23272f] text-[#6b7280] cursor-default'
                : 'bg-gradient-to-r from-orange-500 to-amber-500 text-white hover:from-orange-600 hover:to-amber-600 active:scale-[0.98] shadow-sm'
            }`}
          >
            {hasSignedInToday ? (
              <>
                <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                已签到 +5经验
              </>
            ) : (
              <>
                <svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></svg>
                签到 +5经验
              </>
            )}
          </button>
        </div>
      </div>

      {/* 可信认证应用 */}
      {oauthApps.length > 0 && (
        <DisplayRenderer apps={oauthApps} layout="full" className="mb-4" />
      )}

      {/* 菜单列表 */}
      {menuGroups.map((group) => (
        <div key={group.label} className="mb-4">
          <div className="px-1 mb-2">
            <span className="text-xs font-semibold text-[#6b7280] uppercase tracking-wider">{group.label}</span>
          </div>
          <div className="lg-card rounded-xl overflow-hidden divide-y divide-[rgba(255,255,255,0.05)]">
            {group.items.map((item) => (
              <button
                key={item.id}
                onClick={() => {
                  if ('action' in item && item.action === 'logout') {
                    onLogout();
                  } else if ('path' in item && item.path) {
                    onNavigate(item.path);
                  }
                }}
                className={`w-full flex items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#0f1117] ${
                  'danger' in item && item.danger ? 'text-red-500' : ''
                }`}
              >
                <span className={`flex-shrink-0 ${'danger' in item && item.danger ? 'text-red-400' : 'text-[#6b7280]'}`}>
                  {item.icon}
                </span>
                <div className="flex-1 min-w-0">
                  <p className={`text-sm font-medium ${'danger' in item && item.danger ? 'text-red-500' : 'text-[#f9fafb]'}`}>
                    {item.label}
                  </p>
                </div>
                {'desc' in item && item.desc && (
                  <span className="text-xs text-[#6b7280]">{item.desc}</span>
                )}
                <ChevronRightIcon size={14} className="text-[#6b7280] flex-shrink-0" />
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
