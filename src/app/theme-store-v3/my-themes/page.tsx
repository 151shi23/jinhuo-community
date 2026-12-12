'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import ThemeCard from '@/components/theme-store-v3/ThemeCard';
import {
  ChevronLeftIcon,
  ShoppingBagIcon,
  StarIcon,
  RefreshIcon,
  GridIcon,
  ListIcon,
} from '@/components/icons';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import DesktopMyThemes from '@/components/desktop/DesktopMyThemes';
import { useIsDesktop } from '@/hooks/use-device';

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

interface User {
  id: number;
  fireCoins: number;
}

const TABS = [
  { key: 'all', label: '全部', icon: ShoppingBagIcon },
  { key: 'equipped', label: '已装备', icon: StarIcon },
  { key: 'trial', label: '试用', icon: RefreshIcon },
];

export default function MyThemesPage() {
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const [user, setUser] = useState<User | null>(null);
  const [themes, setThemes] = useState<MyTheme[]>([]);
  const [filteredThemes, setFilteredThemes] = useState<MyTheme[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('all');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [equipping, setEquipping] = useState<number | null>(null);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      const userData = JSON.parse(userStr);
      setUser(userData);
      loadMyThemes(userData.id);
    } else {
      router.push('/login');
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'all') {
      setFilteredThemes(themes);
    } else if (activeTab === 'equipped') {
      setFilteredThemes(themes.filter(t => t.isEquipped));
    } else if (activeTab === 'trial') {
      setFilteredThemes(themes.filter(t => t.isTrial));
    }
  }, [activeTab, themes]);

  const loadMyThemes = async (userId: number) => {
    try {
      setLoading(true);
      const response = await fetch(`/api/theme-store/my-themes?userId=${userId}`);
      const data = await response.json();
      if (data.success) {
        setThemes(data.themes || []);
      }
    } catch (error) {
      console.error('加载我的主题失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleEquip = async (themeId: number) => {
    if (!user) return;

    setEquipping(themeId);
    try {
      const response = await fetch('/api/theme-store/equip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, themeId }),
      });
      const data = await response.json();
      if (data.success) {
        window.dispatchEvent(new CustomEvent('theme-reload'));
        loadMyThemes(user.id);
      } else {
        alert(data.error || '装备失败');
      }
    } catch (error) {
      alert('装备失败，请重试');
    } finally {
      setEquipping(null);
    }
  };

  const handleUnequip = async (themeId: number) => {
    if (!user) return;

    if (!confirm('确定要卸下当前主题吗？')) return;

    setEquipping(themeId);
    try {
      const response = await fetch(`/api/theme-store/equip?userId=${user.id}&themeId=${themeId}`, {
        method: 'DELETE',
      });
      const data = await response.json();
      if (data.success) {
        window.dispatchEvent(new CustomEvent('theme-reload'));
        loadMyThemes(user.id);
      } else {
        alert(data.error || '卸下失败');
      }
    } catch (error) {
      alert('卸下失败，请重试');
    } finally {
      setEquipping(null);
    }
  };

  const stats = {
    total: themes.length,
    equipped: themes.filter(t => t.isEquipped).length,
    trial: themes.filter(t => t.isTrial).length,
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#2d323c] border-t-gray-900 rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <ResponsiveLayout user={user} title="我的主题" showRightPanel={false}>
    {isDesktop ? (
      <DesktopMyThemes
        user={user}
        themes={themes}
        filteredThemes={filteredThemes}
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onEquip={handleEquip}
        onUnequip={handleUnequip}
        equipping={equipping}
        onNavigate={(path) => router.push(path)}
      />
    ) : (
    <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0">
      {/* 顶部导航栏 */}
      <header className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-2xl mx-auto px-4 h-12 flex items-center justify-between">
          <button onClick={() => router.back()} className="text-[#9ca3af] hover:text-[#f9fafb]">
            <ChevronLeftIcon size={20} />
          </button>
          <h1 className="text-base font-semibold text-[#f9fafb]">我的主题</h1>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setViewMode(viewMode === 'grid' ? 'list' : 'grid')}
              className="p-1 text-[#9ca3af] hover:text-[#f9fafb]"
            >
              {viewMode === 'grid' ? <ListIcon size={18} /> : <GridIcon size={18} />}
            </button>
          </div>
        </div>
      </header>

      {/* 统计卡片 */}
      <div className="max-w-2xl mx-auto px-4 py-4">
        <div className="grid grid-cols-3 gap-2">
          <div className="lg-soft rounded-2xl p-3 text-center">
            <div className="text-lg font-bold text-[#f9fafb]">{stats.total}</div>
            <div className="text-xs text-[#6b7280]">全部</div>
          </div>
          <div className="lg-soft rounded-2xl p-3 text-center">
            <div className="text-lg font-bold text-[#f9fafb]">{stats.equipped}</div>
            <div className="text-xs text-[#6b7280]">已装备</div>
          </div>
          <div className="lg-soft rounded-2xl p-3 text-center">
            <div className="text-lg font-bold text-[#f9fafb]">{stats.trial}</div>
            <div className="text-xs text-[#6b7280]">试用</div>
          </div>
        </div>
      </div>

      {/* 标签切换 */}
      <div className="sticky top-[76px] z-30 lg-soft border-b border-[rgba(255,255,255,0.05)]">
        <div className="max-w-2xl mx-auto px-4">
          <div className="flex">
            {TABS.map(tab => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`flex-1 flex items-center justify-center gap-1.5 py-3 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === tab.key
                    ? 'text-[#f9fafb] border-gray-900'
                    : 'text-[#6b7280] border-transparent hover:text-[#9ca3af]'
                }`}
              >
                <tab.icon size={14} />
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 主题列表 */}
      <div className="max-w-2xl mx-auto px-4 py-4">
        {filteredThemes.length === 0 ? (
          <div className="text-center py-12">
            <div className="w-16 h-16 mx-auto mb-4 bg-[#23272f] rounded-full flex items-center justify-center">
              <ShoppingBagIcon size={24} className="text-[#6b7280]" />
            </div>
            <p className="text-sm text-[#9ca3af] mb-1">暂无主题</p>
            <p className="text-xs text-[#6b7280]">
              {activeTab === 'all' ? '去主题商店挑选喜欢的主题吧' : '该分类暂无主题'}
            </p>
            {activeTab === 'all' && (
              <button
                onClick={() => router.push('/theme-store-v3')}
                className="mt-4 px-4 py-2 bg-gray-900 text-white rounded-lg text-sm hover:bg-gray-800 transition-colors"
              >
                前往商店
              </button>
            )}
          </div>
        ) : (
          <div
            className={
              viewMode === 'grid'
                ? 'grid grid-cols-2 gap-3'
                : 'space-y-3'
            }
          >
            {filteredThemes.map(theme => (
              <ThemeCard
                key={theme.id}
                theme={theme}
                onEquip={handleEquip}
                onUnequip={handleUnequip}
                isEquipping={equipping === theme.id}
                showFavorite={false}
              />
            ))}
          </div>
        )}
      </div>

      {/* 底部导航 */}
      <BottomNavigation />
    </div>
    )}
    </ResponsiveLayout>
  );
}
