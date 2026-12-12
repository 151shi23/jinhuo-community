'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import {
  ChevronRightIcon,
  UserIcon,
  BellIcon,
  ShieldIcon,
  PaletteIcon,
  InfoIcon,
  CoinIcon,
  SettingsIcon,
  LogOutIcon,
} from '@/components/icons';
import AdBanner from '@/components/AdBanner';

interface SettingGroup {
  label: string;
  icon: React.ReactNode;
  items: SettingItem[];
}

interface SettingItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  description?: string;
  value?: string;
  danger?: boolean;
  onClick?: () => void;
}

interface DesktopSettingsProps {
  user: any;
  onLogout: () => void;
  onNavigate: (path: string) => void;
}

export default function DesktopSettings({ user, onLogout, onNavigate }: DesktopSettingsProps) {
  const groups: SettingGroup[] = [
    {
      label: '账户',
      icon: <UserIcon size={16} />,
      items: [
        { id: 'profile', label: '个人资料', icon: <UserIcon size={16} />, description: '修改头像、用户名、简介', onClick: () => onNavigate('/profile') },
        { id: 'fire-coins', label: '火币', icon: <CoinIcon size={16} />, description: `余额: ${user?.fireCoins ?? 0} 🔥`, onClick: () => onNavigate('/fire-coins') },
      ],
    },
    {
      label: '偏好',
      icon: <PaletteIcon size={16} />,
      items: [
        { id: 'theme', label: '主题', icon: <PaletteIcon size={16} />, description: '自定义界面外观', onClick: () => onNavigate('/theme-store') },
        { id: 'notifications', label: '通知', icon: <BellIcon size={16} />, description: '管理通知偏好' },
      ],
    },
    {
      label: '其他',
      icon: <InfoIcon size={16} />,
      items: [
        { id: 'about', label: '关于', icon: <InfoIcon size={16} />, description: '版本信息和法律条款' },
        { id: 'security', label: '安全中心', icon: <ShieldIcon size={16} />, description: 'AEGIS 安全', onClick: () => onNavigate('/aegis') },
        { id: 'logout', label: '退出登录', icon: <LogOutIcon size={16} />, danger: true, onClick: onLogout },
      ],
    },
  ];

  return (
    <div className="max-w-3xl mx-auto">
      {/* 设置页顶部广告 */}
      <div className="mb-4">
        <AdBanner slotId="settings_top" type="banner" className="rounded-xl overflow-hidden" />
      </div>

      {/* 用户卡片 */}
      <div className="lg-card rounded-2xl p-6 mb-6">
        <div className="flex items-center gap-4">
          <div className="w-16 h-16 bg-[#23272f] rounded-2xl flex items-center justify-center">
            {user?.avatar ? (
              <img src={user.avatar} alt="" className="w-full h-full rounded-2xl object-cover" />
            ) : (
              <span className="text-2xl font-semibold text-[#9ca3af]">
                {(user?.username || user?.email?.split('@')[0] || 'U')[0].toUpperCase()}
              </span>
            )}
          </div>
          <div>
            <h2 className="text-lg font-semibold text-[#f9fafb]">
              {user?.username || user?.email?.split('@')[0] || '用户'}
            </h2>
            <p className="text-sm text-[#9ca3af]">{user?.email}</p>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-xs px-2 py-0.5 bg-orange-500/10 text-orange-400 rounded-full">
                {user?.fireCoins ?? 0} 🔥
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 设置分组 */}
      {groups.map((group) => (
        <div key={group.label} className="mb-4">
          <div className="flex items-center gap-2 mb-2 px-1">
            <span className="text-[#6b7280]">{group.icon}</span>
            <span className="text-xs font-semibold text-[#6b7280] uppercase tracking-wider">{group.label}</span>
          </div>
          <div className="lg-card rounded-xl overflow-hidden divide-y divide-[rgba(255,255,255,0.05)]">
            {group.items.map((item) => (
              <button
                key={item.id}
                onClick={item.onClick}
                className={`w-full flex items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[#0f1117] ${
                  item.danger ? 'text-red-500' : 'text-[#e5e7eb]'
                }`}
              >
                <span className={`flex-shrink-0 ${item.danger ? 'text-red-400' : 'text-[#6b7280]'}`}>
                  {item.icon}
                </span>
                <div className="flex-1 min-w-0">
                  <p className={`text-sm font-medium ${item.danger ? 'text-red-500' : 'text-[#f9fafb]'}`}>
                    {item.label}
                  </p>
                  {item.description && (
                    <p className="text-xs text-[#6b7280] mt-0.5">{item.description}</p>
                  )}
                </div>
                <ChevronRightIcon size={14} className="text-[#6b7280] flex-shrink-0" />
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
