'use client';

import { useEffect, useState } from 'react';
import { getNewYearThemeConfig } from '@/lib/newyear-theme';
import NewYearCountdown from '@/components/newyear-countdown';
import NewYearDecoration from '@/components/newyear-decoration';
import NewYearFallingPetals from '@/components/newyear-falling-petals';
import ActivityButton from '@/components/activity-button';

interface ThemeProviderProps {
  children: React.ReactNode;
  showCountdown?: boolean;
}

export default function ThemeProvider({ children, showCountdown = true }: ThemeProviderProps) {
  const [themeConfig, setThemeConfig] = useState({ isActive: false, colors: { primary: '#3B82F6', accent: '#8B5CF6', background: '#F9FAFB' } });

  // 在客户端初始化主题配置
  useEffect(() => {
    setThemeConfig(getNewYearThemeConfig());
  }, []);

  useEffect(() => {
    // 每分钟检查一次主题状态
    const interval = setInterval(() => {
      setThemeConfig(getNewYearThemeConfig());
    }, 60000);

    return () => clearInterval(interval);
  }, []);

  return (
    <div
      className="min-h-screen transition-colors duration-500"
      style={{
        backgroundColor: themeConfig.isActive ? themeConfig.colors.background : '#FFFFFF',
      }}
    >
      {/* 新春倒计时横幅 */}
      {showCountdown && <NewYearCountdown />}

      {/* 新春装饰元素（仅主题激活时显示） */}
      {themeConfig.isActive && (
        <>
          <NewYearFallingPetals />
          <NewYearDecoration type="lantern-left" />
          <NewYearDecoration type="lantern-right" />
          <NewYearDecoration type="firework" />
          <ActivityButton onClick={() => window.location.href = '/activities'} />
        </>
      )}

      {/* 页面内容 */}
      {children}
    </div>
  );
}
