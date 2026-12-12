'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getNewYearThemeConfig } from '@/lib/newyear-theme';
import NewYearDecoration from '@/components/newyear-decoration';
import NewYearFallingPetals from '@/components/newyear-falling-petals';

export default function NewYearIconClaimPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [themeConfig, setThemeConfig] = useState({ isActive: false });
  const [hasPermission, setHasPermission] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isClaiming, setIsClaiming] = useState(false);
  const [message, setMessage] = useState('');
  const [canClaim, setCanClaim] = useState(false);
  const [eventStartTime, setEventStartTime] = useState<Date | null>(null);
  const [countdown, setCountdown] = useState<string>('');
  const [autoRedirectCountdown, setAutoRedirectCountdown] = useState(0);

  useEffect(() => {
    // 获取用户信息
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/auth/signin');
      return;
    }
    const userData = JSON.parse(userStr);
    setUser(userData);

    // 设置主题配置
    const config = getNewYearThemeConfig();
    setThemeConfig(config);

    // 设置活动时间：2026年2月16日晚20点 - 2026年2月28日23:59
    const eventStartDate = new Date('2026-02-16T20:00:00+08:00');
    const eventEndDate = new Date('2026-02-28T23:59:59+08:00');
    setEventStartTime(eventStartDate);

    // 检查权限状态
    checkPermission(userData.id);

    // 检查活动状态并启动倒计时
    const now = new Date();
    if (now < eventStartDate) {
      // 活动未开始
      updateCountdown(eventStartDate, false);
    } else if (now > eventEndDate) {
      // 活动已结束
      setCanClaim(false);
      setCountdown('活动已结束');
      setIsLoading(false);
    } else {
      // 活动进行中
      setCanClaim(true);
      setCountdown('活动已开始！');
      setIsLoading(false);
    }

    // 定时更新倒计时
    const intervalId = setInterval(() => {
      const currentNow = new Date();
      if (currentNow < eventStartDate) {
        updateCountdown(eventStartDate, false);
      } else if (currentNow > eventEndDate) {
        setCanClaim(false);
        setCountdown('活动已结束');
      } else {
        setCanClaim(true);
        setCountdown('活动已开始！');
      }
    }, 1000);

    return () => clearInterval(intervalId);
  }, [router]);

  const updateCountdown = (eventDate: Date, canClaimNow: boolean) => {
    if (canClaimNow) {
      setCanClaim(true);
      setCountdown('活动已开始！');
      return;
    }

    const now = new Date();
    const diff = eventDate.getTime() - now.getTime();

    if (diff <= 0) {
      setCanClaim(true);
      setCountdown('活动已开始！');
      return;
    }

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((diff % (1000 * 60)) / 1000);

    let timeString = '';
    if (days > 0) {
      timeString += `${days}天 `;
    }
    timeString += `${hours}小时 ${minutes}分 ${seconds}秒`;

    setCountdown(`距离活动开始还有：${timeString}`);
  };

  const checkPermission = async (userId: number) => {
    try {
      const response = await fetch('/api/newyear-icon/claim', {
        headers: {
          'Authorization': `Bearer ${userId}`,
        },
      });
      const data = await response.json();
      setHasPermission(data.hasPermission || false);
      setIsLoading(false);
    } catch (error) {
      console.error('检查权限失败:', error);
      setIsLoading(false);
    }
  };

  const handleClaim = async () => {
    if (!user) {
      router.push('/auth/signin');
      return;
    }

    if (!canClaim) {
      setMessage('活动尚未开始或已结束，请留意活动时间！');
      return;
    }

    setIsClaiming(true);
    setMessage('');

    try {
      const response = await fetch('/api/newyear-icon/claim', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${user.id}`,
        },
      });

      const data = await response.json();

      if (data.success) {
        setHasPermission(true);
        setMessage(data.message || '领取成功！已获得新春图标、新春主题和开场动画使用权');

        // 激活新春主题（设置永久权限）
        const now = new Date();
        localStorage.setItem('newYearStartDate', now.toISOString());
        localStorage.setItem('newYearIsPermanent', 'true');
        localStorage.setItem('newYearIconPermanentPermission', 'true');

        // 自动设置新春开场动画
        const userSettings = {
          splashType: 'newyear',
          splashEnabled: true,
        };
        localStorage.setItem('user_settings', JSON.stringify(userSettings));

        // 启动自动返回倒计时
        setAutoRedirectCountdown(3);
        let countdown = 3;
        const timer = setInterval(() => {
          countdown--;
          setAutoRedirectCountdown(countdown);
          if (countdown <= 0) {
            clearInterval(timer);
            router.push('/theme-store');
          }
        }, 1000);
      } else {
        setMessage(data.message || data.error || '领取失败');
      }
    } catch (error) {
      console.error('领取失败:', error);
      setMessage('领取失败，请稍后重试');
    } finally {
      setIsClaiming(false);
    }
  };

  const formatTime = (date: Date) => {
    return date.toLocaleString('zh-CN', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-red-50 to-orange-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-500 mx-auto"></div>
          <p className="mt-4 text-[#9ca3af]">加载中...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* 新春装饰 */}
      {themeConfig.isActive && (
        <>
          <NewYearDecoration type="lantern-left" />
          <NewYearDecoration type="lantern-right" />
          <NewYearDecoration type="firework" />
          <NewYearFallingPetals />
        </>
      )}

      {/* 页面容器 */}
      <div className="min-h-screen bg-gradient-to-br from-red-50 via-white to-orange-50/30 pb-24">
        {/* 顶部导航 */}
        <div className="sticky top-0 z-40 lg-topbar">
          <div className="max-w-4xl mx-auto px-4">
            <div className="flex items-center justify-between h-14">
              <button
                onClick={() => router.back()}
                className="p-2 rounded-full hover:bg-red-500/10 transition-colors"
              >
                <svg className="w-6 h-6 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <h1 className="text-lg font-semibold text-red-400">新春图标领取</h1>
              <div className="w-10" />
            </div>
          </div>
        </div>

        {/* 主要内容 */}
        <div className="max-w-4xl mx-auto px-4 py-8">
          {/* 活动介绍卡片 */}
          <div className="lg-modal p-6 mb-6">
            <div className="text-center mb-6">
              <div className="text-6xl mb-4">🎁</div>
              <h2 className="text-2xl font-bold text-red-400 mb-2">新春三重礼</h2>
              <p className="text-[#9ca3af]">新春图标 + 新春主题 + 开场动画权限</p>
            </div>

            {/* 活动规则 */}
            <div className="bg-red-500/10 rounded-xl p-4 mb-6">
              <h3 className="font-semibold text-red-300 mb-3 flex items-center">
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                活动规则
              </h3>
              <ul className="space-y-2 text-sm text-[#e5e7eb]">
                <li className="flex items-start">
                  <span className="text-red-500 mr-2">•</span>
                  <span>活动时间：2026年2月16日20:00 - 2026年2月28日23:59</span>
                </li>
                <li className="flex items-start">
                  <span className="text-red-500 mr-2">•</span>
                  <span>用户在活动时间内登录即可免费领取</span>
                </li>
                <li className="flex items-start">
                  <span className="text-red-500 mr-2">🎁</span>
                  <span className="font-semibold text-red-400">新春图标：可在主题商店装备使用</span>
                </li>
                <li className="flex items-start">
                  <span className="text-red-500 mr-2">🎨</span>
                  <span className="font-semibold text-red-400">新春主题：可在主题商店装备/卸下使用</span>
                </li>
                <li className="flex items-start">
                  <span className="text-red-500 mr-2">🎬</span>
                  <span className="font-semibold text-red-400">新春动画：自动设置为开场动画（可手动更改）</span>
                </li>
                <li className="flex items-start">
                  <span className="text-red-500 mr-2">•</span>
                  <span>权限永久有效，随时可以使用</span>
                </li>
              </ul>
            </div>

            {/* 实时倒计时 */}
            {!hasPermission && (
              <div className={`rounded-xl p-4 mb-6 ${canClaim ? 'bg-green-500/10 border-2 border-green-500/25' : 'bg-yellow-500/10 border-2 border-yellow-500/25'}`}>
                <div className="text-center">
                  <div className={`text-2xl font-bold mb-2 ${canClaim ? 'text-green-300' : 'text-yellow-300'}`}>
                    {canClaim ? '🎉 活动已开始！' : '⏰'}
                  </div>
                  <div className={`text-lg ${canClaim ? 'text-green-400' : 'text-yellow-400'}`}>
                    {countdown}
                  </div>
                </div>
              </div>
            )}

            {/* 权限状态 */}
            <div className={`rounded-xl p-4 mb-6 ${hasPermission ? 'bg-green-500/10 border-2 border-green-500/25' : 'bg-orange-500/10 border-2 border-orange-500/25'}`}>
              <div className="flex items-center justify-center">
                {hasPermission ? (
                  <>
                    <span className="text-2xl mr-2">✅</span>
                    <span className="text-green-300 font-semibold">您已获得新春三重礼（图标、主题、动画）</span>
                  </>
                ) : (
                  <>
                    <span className="text-2xl mr-2">🎁</span>
                    <span className="text-orange-300 font-semibold">等待领取新春三重礼</span>
                  </>
                )}
              </div>
            </div>

            {/* 消息提示 */}
            {message && (
              <div className="bg-blue-500/10 border-2 border-blue-500/25 rounded-xl p-4 mb-6">
                <p className="text-blue-300 text-center font-medium">{message}</p>
                {hasPermission && autoRedirectCountdown > 0 && (
                  <p className="text-blue-400 text-center text-sm mt-2">
                    🎉 即将自动返回主题商店... ({autoRedirectCountdown}秒)
                  </p>
                )}
              </div>
            )}

            {/* 领取按钮 */}
            {!hasPermission && (
              <button
                onClick={handleClaim}
                disabled={isClaiming || !canClaim}
                className={`w-full py-4 rounded-xl font-semibold text-lg transition-all ${
                  canClaim
                    ? 'bg-gradient-to-r from-red-500 to-orange-500 text-white hover:shadow-lg hover:scale-105'
                    : 'bg-gray-300 text-[#9ca3af] cursor-not-allowed'
                }`}
              >
                {isClaiming ? (
                  <span className="flex items-center justify-center">
                    <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                    </svg>
                    领取中...
                  </span>
                ) : !canClaim ? (
                  '活动尚未开始，请等待'
                ) : !user ? (
                  '请先登录'
                ) : (
                  '🎁 立即领取'
                )}
              </button>
            )}

            {/* 去主题商店按钮 */}
            {hasPermission && (
              <button
                onClick={() => router.push('/theme-store')}
                className="w-full py-4 rounded-xl font-semibold text-lg bg-gradient-to-r from-red-500 to-orange-500 text-white hover:shadow-lg hover:scale-105 transition-all"
              >
                前往主题商店装备
              </button>
            )}
          </div>

          {/* 预览图 */}
          <div className="lg-modal p-6">
            <h3 className="font-semibold text-red-300 mb-4 text-center">效果预览</h3>
            <div className="grid grid-cols-5 gap-2">
              <div className="flex flex-col items-center p-2 bg-red-500/10 rounded-lg">
                <div className="w-16 h-16 mb-2 bg-red-500 rounded-lg flex items-center justify-center text-white text-2xl">
                  🏠
                </div>
                <span className="text-xs text-[#9ca3af]">首页</span>
              </div>
              <div className="flex flex-col items-center p-2 bg-red-500/10 rounded-lg">
                <div className="w-16 h-16 mb-2 bg-red-500 rounded-lg flex items-center justify-center text-white text-2xl">
                  📋
                </div>
                <span className="text-xs text-[#9ca3af]">全部</span>
              </div>
              <div className="flex flex-col items-center p-2 bg-red-500/10 rounded-lg">
                <div className="w-20 h-20 mb-2 -mt-4 bg-gradient-to-r from-red-500 to-orange-500 rounded-lg flex items-center justify-center text-white text-2xl">
                  ➕
                </div>
                <span className="text-xs text-[#9ca3af]">发布</span>
              </div>
              <div className="flex flex-col items-center p-2 bg-red-500/10 rounded-lg">
                <div className="w-16 h-16 mb-2 bg-red-500 rounded-lg flex items-center justify-center text-white text-2xl">
                  🛒
                </div>
                <span className="text-xs text-[#9ca3af]">商店</span>
              </div>
              <div className="flex flex-col items-center p-2 bg-red-500/10 rounded-lg">
                <div className="w-16 h-16 mb-2 bg-red-500 rounded-lg flex items-center justify-center text-white text-2xl">
                  👤
                </div>
                <span className="text-xs text-[#9ca3af]">我的</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
