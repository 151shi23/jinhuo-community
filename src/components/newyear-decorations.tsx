'use client';

import { useEffect, useState } from 'react';
import NewYearDecoration from '@/components/newyear-decoration';
import NewYearCloud from '@/components/newyear-cloud';
import NewYearFirecrackers from '@/components/newyear-firecrackers';
import NewYearFallingPetals from '@/components/newyear-falling-petals';
import { getNewYearThemeConfig } from '@/lib/newyear-theme';

interface NewYearDecorationsProps {
  className?: string;
}

export default function NewYearDecorations({ className = '' }: NewYearDecorationsProps) {
  const [mounted, setMounted] = useState(false);
  const [showDecorations, setShowDecorations] = useState(false);

  useEffect(() => {
    setMounted(true);

    // 检查是否显示新春装饰
    const checkDecorations = () => {
      // 方式1：检查新春主题配置（基于时间或永久权限）
      const themeConfig = getNewYearThemeConfig();

      // 方式2：检查装备的主题ID
      const equippedTheme = typeof window !== 'undefined' ? localStorage.getItem('equippedTheme') : null;

      // 如果新春主题配置激活 或 装备了新春主题，则显示装饰
      const shouldShow = themeConfig.isActive || equippedTheme === 'theme-newyear';

      console.log('[NewYearDecorations] 检查装饰显示条件:');
      console.log('  - themeConfig.isActive:', themeConfig.isActive);
      console.log('  - equippedTheme:', equippedTheme);
      console.log('  - showDecorations:', shouldShow);

      setShowDecorations(shouldShow);
    };

    checkDecorations();

    // 监听装备主题变化
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'equippedTheme') {
        checkDecorations();
      }
    };

    window.addEventListener('storage', handleStorageChange);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []);

  // 如果未挂载或不应显示装饰，不渲染
  if (!mounted || !showDecorations) {
    return null;
  }

  return (
    <div className={`fixed inset-0 pointer-events-none ${className}`} style={{ zIndex: 45 }}>
      {/* 祥云装饰 */}
      <NewYearCloud position="top-left" className="opacity-90" />
      <NewYearCloud position="top-right" className="opacity-90" />
      <NewYearCloud position="bottom-left" className="opacity-70" />
      <NewYearCloud position="bottom-right" className="opacity-70" />

      {/* 鞭炮装饰 */}
      <NewYearFirecrackers position="left" className="hidden md:block" />
      <NewYearFirecrackers position="right" className="hidden lg:block" />

      {/* 灯笼装饰 */}
      <NewYearDecoration type="lantern-left" className="opacity-100" />
      <NewYearDecoration type="lantern-right" className="opacity-100" />

      {/* 烟花装饰 */}
      <div className="hidden sm:block" style={{ position: 'fixed', top: '15%', right: '8%', zIndex: 46, pointerEvents: 'none', opacity: 0.9 }}>
        <NewYearDecoration type="firework" />
      </div>

      {/* 金币装饰 */}
      <div className="hidden md:block">
        <NewYearDecoration type="coins" className="opacity-90" />
      </div>

      {/* 飘落花瓣 */}
      <NewYearFallingPetals />

      {/* 全局新年背景音乐提示（可选） */}
      <style jsx global>{`
        /* 新春主题背景样式 */
        body.newyear-theme {
          background: linear-gradient(135deg, #FFF8E1 0%, #FFE0B2 50%, #FFCCBC 100%) !important;
          background-attachment: fixed !important;
          background-repeat: no-repeat !important;
        }

        /* 确保装饰在页面之上，开场动画之下 */
        .newyear-decorations {
          z-index: 45;
        }
      `}</style>
    </div>
  );
}
