'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  getNewYearCountdown,
  formatCountdown,
  getNewYearThemeConfig,
  startNewYearTheme,
  TIME_API_URL,
  NEW_YEAR_TARGET_DATE,
} from '@/lib/newyear-theme';

export default function NewYearCountdown() {
  const router = useRouter();
  const [countdown, setCountdown] = useState(getNewYearCountdown());
  const [themeConfig, setThemeConfig] = useState<{
    isActive: boolean;
    startDate: Date | null;
    endDate: Date | null;
    colors: { primary: string; accent: string; background: string };
  }>({ isActive: false, startDate: null, endDate: null, colors: { primary: '#3B82F6', accent: '#8B5CF6', background: '#F9FAFB' } });
  const [isLoading, setIsLoading] = useState(true);
  const timeOffsetRef = useRef<number>(0); // 本地时间与服务器时间的偏移量（毫秒）

  // 在客户端初始化主题配置
  useEffect(() => {
    setThemeConfig(getNewYearThemeConfig());
  }, []);

  // 初始化：获取服务器时间并计算偏移量
  useEffect(() => {
    const initTime = async () => {
      try {
        const response = await fetch(TIME_API_URL);
        if (response.ok) {
          const data = await response.json();
          let serverTime: Date;

          if (data.timestamp) {
            serverTime = new Date(data.timestamp * 1000);
          } else if (data.time) {
            serverTime = new Date(data.time);
          } else {
            throw new Error('无法解析服务器时间');
          }

          // 计算本地时间与服务器时间的偏移量
          const localTime = new Date();
          timeOffsetRef.current = serverTime.getTime() - localTime.getTime();
          console.log('时间校准成功，偏移量:', timeOffsetRef.current, 'ms');
        }
      } catch (error) {
        console.warn('获取服务器时间失败，使用本地时间:', error);
      } finally {
        setIsLoading(false);
      }
    };

    initTime();
  }, []);

  // 计算校准后的当前时间
  const getCorrectedTime = () => {
    const localTime = new Date();
    return new Date(localTime.getTime() + timeOffsetRef.current);
  };

  // 计算倒计时（使用校准后的时间）
  const calculateCountdown = () => {
    const now = getCorrectedTime();
    const target = NEW_YEAR_TARGET_DATE;
    const diff = target.getTime() - now.getTime();

    if (diff <= 0) {
      return {
        days: 0,
        hours: 0,
        minutes: 0,
        seconds: 0,
        isReached: true,
      };
    }

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((diff % (1000 * 60)) / 1000);

    return {
      days,
      hours,
      minutes,
      seconds,
      isReached: false,
    };
  };

  useEffect(() => {
    if (isLoading) return;

    // 立即计算一次
    setCountdown(calculateCountdown());

    // 每秒更新倒计时
    const interval = setInterval(() => {
      const newCountdown = calculateCountdown();

      // 如果倒计时归0，启动新春主题
      if (newCountdown.isReached && !themeConfig.isActive) {
        startNewYearTheme();
        setThemeConfig(getNewYearThemeConfig());
      }

      setCountdown(newCountdown);
    }, 1000);

    return () => clearInterval(interval);
  }, [isLoading, themeConfig.isActive]);

  // 如果倒计时已归0且新春主题已激活，显示新春祝福横幅
  if (countdown.isReached) {
    return (
      <div
        className="relative w-full overflow-hidden"
        style={{
          background: `linear-gradient(135deg, ${themeConfig.colors.primary} 0%, ${themeConfig.colors.accent} 100%)`,
        }}
      >
        {/* 装饰背景 */}
        <div className="absolute inset-0 opacity-20">
          <div className="absolute top-0 left-0 w-20 h-20 bg-yellow-400 rounded-full blur-2xl"></div>
          <div className="absolute bottom-0 right-0 w-32 h-32 bg-red-400 rounded-full blur-3xl"></div>
        </div>

        {/* 内容 */}
        <div className="relative py-3 px-4">
          <div className="flex items-center justify-center gap-2 flex-wrap mb-2">
            <span className="text-2xl">🎊</span>
            <span className="text-white font-bold text-lg">新春快乐！</span>
            <span className="text-white font-bold text-lg">🧧</span>
            {themeConfig.endDate && (
              <span className="text-white/80 text-sm ml-2">
                新春主题持续至{' '}
                {new Date(themeConfig.endDate).toLocaleDateString('zh-CN')}
              </span>
            )}
          </div>

          {/* 翻牌活动入口按钮 */}
          <div className="flex justify-center mt-2">
            <button
              onClick={() => router.push('/new-year-flip')}
              className="group relative inline-flex items-center gap-2 px-6 py-2 bg-gradient-to-r from-yellow-400 to-orange-500 text-white font-bold rounded-full shadow-lg hover:shadow-xl transform hover:scale-105 transition-all duration-300"
            >
              <span className="text-xl group-hover:animate-pulse">🎴</span>
              <span className="text-sm">新春翻牌活动</span>
              <span className="absolute -top-1 -right-1 bg-red-600 text-white text-xs font-bold px-2 py-0.5 rounded-full animate-bounce">
                NEW
              </span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 显示倒计时横幅
  return (
    <div className="relative w-full overflow-hidden bg-gradient-to-r from-red-600 via-red-500 to-orange-500">
      {/* 装饰背景 */}
      <div className="absolute inset-0 opacity-20">
        <div className="absolute top-0 left-0 w-20 h-20 bg-yellow-400 rounded-full blur-2xl"></div>
        <div className="absolute bottom-0 right-0 w-32 h-32 bg-red-400 rounded-full blur-3xl"></div>
      </div>

      {/* 内容 */}
      <div className="relative py-3 px-4">
        <div className="flex items-center justify-center gap-3 flex-wrap">
          {/* 灯笼图标 */}
          <div className="animate-bounce">
            <svg
              className="w-8 h-8 text-red-200"
              viewBox="0 0 100 100"
              fill="currentColor"
            >
              <path d="M50 10 C30 10 20 25 20 40 C20 55 30 70 50 70 C70 70 80 55 80 40 C80 25 70 10 50 10 Z M50 65 C33 65 25 52 25 40 C25 28 33 15 50 15 C67 15 75 28 75 40 C75 52 67 65 50 65 Z" />
              <rect x="48" y="70" width="4" height="20" fill="#8B4513" />
              <rect x="40" y="90" width="20" height="5" fill="#FFD700" />
            </svg>
          </div>

          {/* 倒计时文字 */}
          <div className="text-white">
            <span className="font-bold text-sm sm:text-base">距离春节还有</span>
            <span className="ml-2 font-mono font-bold text-lg sm:text-xl text-yellow-300">
              {formatCountdown(countdown)}
            </span>
          </div>

          {/* 烟花图标 */}
          <div className="animate-pulse">
            <svg className="w-8 h-8 text-yellow-300" viewBox="0 0 100 100" fill="currentColor">
              <path d="M50 50 L50 10 M50 50 L80 30 M50 50 L90 60 M50 50 L75 85 M50 50 L50 90 M50 50 L25 85 M50 50 L10 60 M50 50 L20 30" />
              <circle cx="50" cy="50" r="5" fill="#FFD700" />
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}
