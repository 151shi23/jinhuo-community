'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  AwardIcon,
  ShoppingBagIcon,
  PaletteIcon,
  FlameIcon,
  PlayIcon,
  AdIcon,
  TrophyIcon,
} from '@/components/icons';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

interface MenuItem {
  id: string;
  label: string;
  description: string;
  icon: React.ReactNode;
  path: string;
  badge?: number;
  highlight?: boolean;
}

interface MenuGroup {
  id: string;
  title: string;
  items: MenuItem[];
}

export default function EntertainmentCenterPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [fireCoins, setFireCoins] = useState(0);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/login');
      return;
    }
    const userData = JSON.parse(userStr);
    setUser(userData);
    loadFireCoins(userData.id);
    requestAnimationFrame(() => {
      setIsVisible(true);
    });
  }, [router]);

  const loadFireCoins = async (userId: number) => {
    try {
      const response = await fetch('/api/user/fire-coins', {
        headers: { 'Authorization': `Bearer ${userId}` },
      });
      const data = await response.json();
      if (data.success) setFireCoins(data.fireCoins || 0);
    } catch (error) {
      console.error('加载火币失败:', error);
    }
  };

  const menuGroups: MenuGroup[] = [
    {
      id: 'rank',
      title: '排行榜',
      items: [
        {
          id: 'level-rank',
          label: '等级排行榜',
          description: '查看社区等级排名',
          icon: <AwardIcon size={20} />,
          path: '/rank',
        },
        {
          id: 'trophy',
          label: '成就展示',
          description: '查看我的成就徽章',
          icon: <TrophyIcon size={20} />,
          path: '/achievements',
        },
      ],
    },
    {
      id: 'store',
      title: '商店',
      items: [
        {
          id: 'points-store',
          label: '积分商店',
          description: '使用积分兑换奖励',
          icon: <ShoppingBagIcon size={20} />,
          path: '/store',
        },
        {
          id: 'theme-store',
          label: '主题商店',
          description: '个性化你的界面风格',
          icon: <PaletteIcon size={20} />,
          path: '/theme-store',
        },
      ],
    },
    {
      id: 'earn',
      title: '赚取火币',
      items: [
        {
          id: 'firecoins',
          label: '火币资产',
          description: `当前余额: ${fireCoins}`,
          icon: <FlameIcon size={20} />,
          path: '/fire-coins',
        },
        {
          id: 'watch-ad',
          label: '看广告领火币',
          description: '观看视频广告获取火币',
          icon: <PlayIcon size={20} />,
          path: '/watch-ad',
          highlight: true,
        },
      ],
    },
  ];

  return (
    <ResponsiveLayout user={user} title="娱乐中心" showRightPanel={false}>
    <div 
      className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0"
      style={{
        opacity: isVisible ? 1 : 0,
        transform: isVisible ? 'translateX(0)' : 'translateX(20px)',
        transition: 'all 0.3s ease-out',
      }}
    >
      {/* 顶部导航 */}
      <header className="lg-topbar sticky top-0 z-40">
        <div className="max-w-2xl mx-auto px-4 py-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => router.back()}
              className="p-2 hover:bg-[#23272f] rounded-full transition-colors"
            >
              <ChevronLeftIcon size={20} />
            </button>
            <h1 className="text-lg font-bold text-[#f9fafb]">娱乐中心</h1>
          </div>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 py-4 space-y-4">
        {menuGroups.map((group) => (
          <div key={group.id} className="lg-card rounded-2xl overflow-hidden">
            <div className="px-4 py-3 bg-[#0f1117] border-b border-[#23272f]">
              <h2 className="text-sm font-semibold text-[#e5e7eb]">{group.title}</h2>
            </div>
            <div className="divide-y divide-gray-100">
              {group.items.map((item) => (
                <button
                  key={item.id}
                  onClick={() => router.push(item.path)}
                  className={`
                    w-full px-4 py-4 flex items-center gap-3 hover:bg-[#0f1117] transition-colors
                    ${item.highlight ? 'bg-orange-500/10 hover:bg-orange-500/15' : ''}
                  `}
                >
                  <div className={`
                    w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0
                    ${item.highlight 
                      ? 'bg-gradient-to-br from-orange-400 to-amber-500' 
                      : 'bg-gradient-to-br from-orange-100 to-amber-100'
                    }
                  `}>
                    <div className={item.highlight ? 'text-white' : 'text-orange-400'}>
                      {item.icon}
                    </div>
                  </div>
                  <div className="flex-1 min-w-0 text-left">
                    <div className="flex items-center gap-2">
                      <h3 className={`text-sm font-medium ${item.highlight ? 'text-orange-200' : 'text-[#f9fafb]'}`}>
                        {item.label}
                      </h3>
                      {item.badge !== undefined && item.badge > 0 && (
                        <span className="px-2 py-0.5 bg-red-500 text-white text-[10px] font-medium rounded-full">
                          {item.badge}
                        </span>
                      )}
                    </div>
                    <p className={`text-xs mt-0.5 ${item.highlight ? 'text-orange-300' : 'text-[#9ca3af]'}`}>
                      {item.description}
                    </p>
                  </div>
                  <ChevronRightIcon size={18} className="text-[#6b7280] flex-shrink-0" />
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* 底部导航 */}
      <BottomNavigation />
    </div>
    </ResponsiveLayout>
  );
}
