'use client';

import { useState, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { getNewYearThemeConfig } from '@/lib/newyear-theme';

type NavItem = 'home' | 'categories' | 'publish' | 'store' | 'docs' | 'profile';

interface BottomNavigationProps {
  activeTab?: NavItem;
  onTabChange?: (tab: NavItem) => void;
}

export default function BottomNavigation({ activeTab = 'home', onTabChange }: BottomNavigationProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [themeConfig, setThemeConfig] = useState(getNewYearThemeConfig());
  const [mounted, setMounted] = useState(false);
  const [isNewYearIconEquipped, setIsNewYearIconEquipped] = useState(false);

  useEffect(() => {
    setMounted(true);
    setThemeConfig(getNewYearThemeConfig());

    // 检查新春图标装备状态
    const equippedStr = localStorage.getItem('newYearIconEquipped');
    setIsNewYearIconEquipped(equippedStr === 'true');
  }, []);

  // 判断是否使用新春图标（仅装备新春图标时使用，与主题无关）
  const useNewYearIcons = isNewYearIconEquipped;

  const navItems = [
    {
      id: 'home' as NavItem,
      label: '所有帖子',
      icon: useNewYearIcons ? (
        <img
          src="/sytz-icon.png"
          alt="所有帖子"
          className="w-16 h-16 object-contain"
        />
      ) : (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
        </svg>
      ),
      path: '/home',
    },
    {
      id: 'categories' as NavItem,
      label: '全部帖子',
      icon: useNewYearIcons ? (
        <img
          src="/qbtz-1.png"
          alt="全部帖子"
          className="w-16 h-16 object-contain"
        />
      ) : (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
        </svg>
      ),
      path: '/categories',
    },
    {
      id: 'publish' as NavItem,
      label: '发布',
      icon: useNewYearIcons ? (
        <img
          src="/fb.png"
          alt="发布"
          className="w-20 h-20 object-contain"
        />
      ) : (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
        </svg>
      ),
      path: '/publish',
      isAccent: true,
    },
    {
      id: 'store' as NavItem,
      label: '商店',
      icon: useNewYearIcons ? (
        <img
          src="/sc.png"
          alt="商店"
          className="w-16 h-16 object-contain"
        />
      ) : (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
        </svg>
      ),
      path: '/store',
    },
    {
      id: 'profile' as NavItem,
      label: '我的',
      icon: useNewYearIcons ? (
        <img
          src="/grzx.png"
          alt="我的"
          className="w-16 h-16 object-contain"
        />
      ) : (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
        </svg>
      ),
      path: '/profile',
    },
  ];

  const handleTabClick = (item: typeof navItems[0]) => {
    if (onTabChange) {
      onTabChange(item.id);
    } else {
      router.push(item.path);
    }
  };

  return (
    <nav className={`fixed bottom-0 left-0 right-0 z-50 h-20 ${
      useNewYearIcons
        ? 'bg-gradient-to-r from-red-600 to-red-500 border-t-2 border-red-400'
        : 'bg-[#181b22] border-t border-[#2d323c]'
    }`}>
      <div className="max-w-7xl mx-auto px-4 h-full">
        <div className="flex justify-around items-center h-full">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            const textColor = item.isAccent
              ? 'text-white'
              : isActive
                ? useNewYearIcons
                  ? 'text-red-400'
                  : 'text-blue-400'
                : 'text-[#6b7280]';

            const bgColor = item.isAccent
              ? 'bg-gradient-to-r from-red-500 to-orange-500'
              : isActive
                ? useNewYearIcons
                  ? 'bg-[#181b22]'
                  : 'bg-blue-500/10'
                : useNewYearIcons
                  ? 'bg-red-400/50'
                  : 'transparent';

            // 判断是否是发布按钮
            const isPublish = item.id === 'publish';

            // 发布按钮图标较大，其他按钮图标较小
            const iconSize = isPublish ? 'w-[79px] h-[85px]' : 'w-16 h-16';

            // 只有装备了新春图标或新春主题激活时，发布按钮才上移
            const shouldShift = item.isAccent && useNewYearIcons;

            return (
              <button
                key={item.id}
                onClick={() => handleTabClick(item)}
                className={`flex flex-col items-center justify-center flex-1 h-full transition-all duration-200 ${
                  shouldShift ? '-mt-4' : ''
                }`}
              >
                <div className={`flex items-center justify-center transition-all duration-200 bg-transparent ${iconSize}`}>
                  <div className={`transition-transform duration-200 ${isActive ? 'scale-110' : ''}`}>
                    {item.icon}
                  </div>
                </div>
                {/* 完全隐藏所有文字标签 */}
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
