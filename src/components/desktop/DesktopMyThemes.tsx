'use client';

import React from 'react';
import {
  ShoppingBagIcon,
  StarIcon,
  RefreshIcon,
  PaletteIcon,
} from '@/components/icons';
import ThemeCard from '@/components/theme-store-v3/ThemeCard';

interface MyTheme {
  id: number;
  name: string;
  description: string;
  type: string;
  subType?: string;
  rarity: string;
  category: string;
  tags: string[];
  price: number;
  priceTier: string;
  creatorName: string;
  isOfficial: boolean;
  reviewStatus: string;
  previewUrls: string[];
  downloads: number;
  purchases: number;
  rating: number;
  ratingCount: number;
  isOwned: boolean;
  isEquipped: boolean;
  isTrial?: boolean;
  trialEndsAt?: string;
  purchasedAt: string;
}

interface DesktopMyThemesProps {
  user: any;
  themes: MyTheme[];
  filteredThemes: MyTheme[];
  activeTab: string;
  onTabChange: (tab: string) => void;
  onEquip: (themeId: number) => void;
  onUnequip: (themeId: number) => void;
  equipping: number | null;
  onNavigate: (path: string) => void;
}

const TABS = [
  { key: 'all', label: '全部', icon: ShoppingBagIcon },
  { key: 'equipped', label: '已装备', icon: StarIcon },
  { key: 'trial', label: '试用', icon: RefreshIcon },
];

export default function DesktopMyThemes({
  user,
  themes,
  filteredThemes,
  activeTab,
  onTabChange,
  onEquip,
  onUnequip,
  equipping,
  onNavigate,
}: DesktopMyThemesProps) {
  const stats = {
    total: themes.length,
    equipped: themes.filter(t => t.isEquipped).length,
    trial: themes.filter(t => t.isTrial).length,
  };

  return (
    <div className="max-w-4xl mx-auto">
      {/* 统计卡片 */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="lg-card rounded-2xl p-5 text-center">
          <div className="text-2xl font-bold text-[#f9fafb]">{stats.total}</div>
          <div className="text-xs text-[#6b7280] mt-1">全部主题</div>
        </div>
        <div className="lg-card rounded-2xl p-5 text-center">
          <div className="text-2xl font-bold text-[#f9fafb]">{stats.equipped}</div>
          <div className="text-xs text-[#6b7280] mt-1">已装备</div>
        </div>
        <div className="lg-card rounded-2xl p-5 text-center">
          <div className="text-2xl font-bold text-[#f9fafb]">{stats.trial}</div>
          <div className="text-xs text-[#6b7280] mt-1">试用中</div>
        </div>
      </div>

      {/* 标签切换 */}
      <div className="flex items-center gap-2 mb-6">
        {TABS.map(tab => (
          <button
            key={tab.key}
            onClick={() => onTabChange(tab.key)}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
              activeTab === tab.key
                ? 'bg-gray-900 text-white'
                : 'bg-[#181b22] text-[#9ca3af] border border-[#2d323c] hover:bg-[#0f1117]'
            }`}
          >
            <tab.icon size={14} />
            {tab.label}
          </button>
        ))}
        <div className="flex-1" />
      </div>

      {/* 主题列表 */}
      {filteredThemes.length === 0 ? (
        <div className="text-center py-20 lg-card rounded-2xl">
          <div className="w-16 h-16 mx-auto mb-4 bg-[#0f1117] rounded-2xl flex items-center justify-center">
            <PaletteIcon size={24} className="text-[#6b7280]" />
          </div>
          <p className="text-sm text-[#9ca3af] mb-1">暂无主题</p>
          <p className="text-xs text-[#6b7280] mb-4">
            {activeTab === 'all' ? '去主题商店挑选喜欢的主题吧' : '该分类暂无主题'}
          </p>
          {activeTab === 'all' && (
            <button
              onClick={() => onNavigate('/theme-store-v3')}
              className="px-4 py-2 bg-gray-900 text-white rounded-lg text-sm hover:bg-gray-800 transition-colors"
            >
              前往商店
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-4">
          {filteredThemes.map(theme => (
            <ThemeCard
              key={theme.id}
              theme={theme}
              onEquip={onEquip}
              onUnequip={onUnequip}
              isEquipping={equipping === theme.id}
              showFavorite={false}
            />
          ))}
        </div>
      )}
    </div>
  );
}
