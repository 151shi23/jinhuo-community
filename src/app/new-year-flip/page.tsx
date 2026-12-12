'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getNewYearThemeConfig } from '@/lib/newyear-theme';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

interface Reward {
  type: 'contribution_points' | 'fire_coins' | 'theme' | 'cash';
  value: number;
  name: string;
  emoji: string;
}

interface User {
  id: number;
  email: string;
  contributionPoints?: number;
  fireCoins?: number;
}

interface ActivityData {
  user: User;
  activity: {
    maxFlipsPerDay: number;
    maxTotalFlips: number;
    todayFlipCount: number;
    totalFlipCount: number;
    remainingTodayFlips: number;
    remainingTotalFlips: number;
    nextRefreshTime: string | null;
    isFinished: boolean;
  };
  flipRecords: Array<{
    cost: number;
    rewardType: string;
    rewardValue: number;
    rewardName: string;
    createdAt: string;
  }>;
  userCashWinners: Array<{
    amount: number;
    winId: string;
    createdAt: string;
  }>;
  userTotalCash: number;
  hasTheme: boolean;
  overview: {
    remainingCashPool: number;
    totalCashDistributed: number;
    remainingThemeSlots: number;
    themeWinnersCount: number;
  };
  allCashWinners: Array<{
    userId: number;
    userEmail: string;
    amount: number;
    winId: string;
    createdAt: string;
  }>;
}

export default function NewYearFlipPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [activityData, setActivityData] = useState<ActivityData | null>(null);
  const [selectedCost, setSelectedCost] = useState<number>(1);
  const [flipping, setFlipping] = useState(false);
  const [currentReward, setCurrentReward] = useState<Reward | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [resultModalVisible, setResultModalVisible] = useState(false);
  const [countdown, setCountdown] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [themeConfig, setThemeConfig] = useState({ isActive: false, colors: { primary: '#3B82F6', accent: '#8B5CF6' } });
  const [loading, setLoading] = useState(true);

  const COST_OPTIONS = [1, 5, 8, 12, 16];

  useEffect(() => {
    setThemeConfig(getNewYearThemeConfig());
  }, []);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/login');
      return;
    }
    const userData = JSON.parse(userStr);
    setUser(userData);
    loadActivityData(userData.id);
  }, [router]);

  useEffect(() => {
    if (activityData?.activity.nextRefreshTime) {
      const interval = setInterval(() => {
        const now = new Date().getTime();
        const nextRefresh = new Date(activityData!.activity.nextRefreshTime!).getTime();
        const distance = nextRefresh - now;

        if (distance > 0) {
          setCountdown({
            days: Math.floor(distance / (1000 * 60 * 60 * 24)),
            hours: Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
            minutes: Math.floor((distance % (1000 * 60 * 60)) / (1000 * 60)),
            seconds: Math.floor((distance % (1000 * 60)) / 1000)
          });
        }
      }, 1000);

      return () => clearInterval(interval);
    }
  }, [activityData]);

  // 根据今天翻牌次数自动选择对应的花费
  useEffect(() => {
    if (activityData?.activity) {
      const todayFlipCount = activityData.activity.todayFlipCount;
      if (todayFlipCount < COST_OPTIONS.length) {
        setSelectedCost(COST_OPTIONS[todayFlipCount]);
      }
    }
  }, [activityData]);

  const loadActivityData = async (userId: number) => {
    setLoading(true);
    try {
      const response = await fetch(`/api/new-year-flip?userId=${userId}`);
      const data = await response.json();

      if (response.ok) {
        setActivityData(data);
        // 更新用户信息为API返回的最新数据
        setUser(data.user);
        // 同步更新localStorage
        localStorage.setItem('user', JSON.stringify(data.user));
      } else {
        showMessage('error', data.error || '加载数据失败');
      }
    } catch (error) {
      console.error('加载数据失败:', error);
      showMessage('error', '网络错误，请重试');
    } finally {
      setLoading(false);
    }
  };

  const handleFlip = async () => {
    if (!user || flipping || !activityData) return;

    const { remainingTodayFlips, remainingTotalFlips, todayFlipCount } = activityData.activity;

    if (remainingTodayFlips <= 0) {
      showMessage('error', '今日翻牌次数已用完');
      return;
    }

    if (remainingTotalFlips <= 0) {
      showMessage('error', '活动翻牌次数已用完');
      return;
    }

    // 验证用户选择的花费是否正确
    const expectedCost = COST_OPTIONS[todayFlipCount];
    if (selectedCost !== expectedCost) {
      showMessage('error', `本次翻牌必须花费 ${expectedCost} 🔥币`);
      setSelectedCost(expectedCost);
      return;
    }

    if ((user.fireCoins || 0) < selectedCost) {
      showMessage('error', `🔥币余额不足，需要 ${selectedCost} 🔥币`);
      return;
    }

    setFlipping(true);
    setShowResult(false);
    setCurrentReward(null);

    try {
      const response = await fetch('/api/new-year-flip/flip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          userEmail: user.email,
          cost: selectedCost
        }),
      });

      const data = await response.json();

      if (response.ok) {
        setCurrentReward(data.reward);
        // 直接使用API返回的最新用户数据
        setUser(data.user);
        localStorage.setItem('user', JSON.stringify(data.user));

        // 模拟翻牌动画延迟后显示结果
        setTimeout(() => {
          setShowResult(true);
          setResultModalVisible(true);
          showMessage('success', `恭喜获得：${data.reward.emoji} ${data.reward.name}`);
        }, 1500);

        // 重新加载数据（在后台进行）
        setTimeout(() => {
          loadActivityData(user.id);
        }, 2000);
      } else {
        showMessage('error', data.error || '翻牌失败');
        setFlipping(false);
      }
    } catch (error) {
      showMessage('error', '网络错误，请重试');
      setFlipping(false);
    }
  };

  const handleConfirmResult = () => {
    // 先开始翻转回背面
    setFlipping(false);
    
    // 等待翻转动画完成后（700ms），再清除结果状态
    setTimeout(() => {
      setShowResult(false);
      setResultModalVisible(false);
      setCurrentReward(null);
    }, 700); // 与 CSS transition-duration-700 一致
  };

  const showMessage = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 5000);
  };

  const formatWinTime = (dateStr: string) => {
    const date = new Date(dateStr);
    const beijingTime = new Date(date.getTime() + 8 * 60 * 60 * 1000);
    return beijingTime.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0f1117]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-red-600 mx-auto mb-4"></div>
          <p className="text-[#9ca3af]">加载中...</p>
        </div>
      </div>
    );
  }

  if (!activityData) {
    return null;
  }

  const { activity, overview, allCashWinners } = activityData;
  const canFlip = activity.remainingTodayFlips > 0 && activity.remainingTotalFlips > 0;

  return (
    <ResponsiveLayout user={user} title="new-year-flip" showRightPanel={false}>
    <div className={`min-h-screen bg-gradient-to-b from-red-50 to-orange-50 ${themeConfig.isActive ? 'pb-24' : ''}`}>
      {/* 顶部导航 */}
      <nav className="sticky top-0 z-50 lg-topbar">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <h1 className="text-xl font-bold text-white flex items-center gap-2">
              🎴 新春翻牌活动
            </h1>
            {user && (
              <div className="flex items-center space-x-3">
                <div className="flex items-center space-x-2 px-3 py-1 rounded-full bg-yellow-500/15 border border-yellow-300">
                  <span className="text-sm font-semibold text-yellow-300">
                    {user.fireCoins || 0} 🔥币
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </nav>

      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* 消息提示 */}
        {message && (
          <div
            className={`mb-6 rounded-lg p-4 text-sm ${
              message.type === 'success'
                ? 'bg-green-500/10 text-green-300 border border-green-500/25'
                : 'bg-red-500/10 text-red-300 border border-red-500/25'
            }`}
          >
            {message.text}
          </div>
        )}

        {/* 活动信息卡片 */}
        <div className="lg-card rounded-xl p-6 mb-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div className="text-center p-3 bg-red-500/10 rounded-lg">
              <div className="text-2xl font-bold text-red-400">{activity.remainingTodayFlips}</div>
              <div className="text-sm text-[#9ca3af]">今日剩余</div>
            </div>
            <div className="text-center p-3 bg-orange-500/10 rounded-lg">
              <div className="text-2xl font-bold text-orange-400">{activity.remainingTotalFlips}</div>
              <div className="text-sm text-[#9ca3af]">总计剩余</div>
            </div>
            <div className="text-center p-3 bg-yellow-500/10 rounded-lg">
              <div className="text-2xl font-bold text-yellow-400">¥{overview.remainingCashPool.toFixed(1)}</div>
              <div className="text-sm text-[#9ca3af]">剩余现金池</div>
            </div>
            <div className="text-center p-3 bg-purple-500/10 rounded-lg">
              <div className="text-2xl font-bold text-purple-400">{overview.remainingThemeSlots}</div>
              <div className="text-sm text-[#9ca3af]">主题名额</div>
            </div>
          </div>

          {/* 刷新倒计时 */}
          {activity.nextRefreshTime && !activity.isFinished && (
            <div className="text-center p-4 bg-gradient-to-r from-red-100 to-orange-100 rounded-lg border border-red-500/25">
              <div className="text-sm text-[#e5e7eb] mb-2">🕐 距离刷新还有</div>
              <div className="flex justify-center gap-3">
                {countdown.days > 0 && (
                  <div className="text-center">
                    <div className="text-2xl font-bold text-red-400">{countdown.days}</div>
                    <div className="text-xs text-[#9ca3af]">天</div>
                  </div>
                )}
                <div className="text-center">
                  <div className="text-2xl font-bold text-red-400">{String(countdown.hours).padStart(2, '0')}</div>
                  <div className="text-xs text-[#9ca3af]">时</div>
                </div>
                <div className="text-2xl font-bold text-red-400">:</div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-red-400">{String(countdown.minutes).padStart(2, '0')}</div>
                  <div className="text-xs text-[#9ca3af]">分</div>
                </div>
                <div className="text-2xl font-bold text-red-400">:</div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-red-400">{String(countdown.seconds).padStart(2, '0')}</div>
                  <div className="text-xs text-[#9ca3af]">秒</div>
                </div>
              </div>
            </div>
          )}

          {activity.isFinished && (
            <div className="text-center p-4 bg-[#23272f] rounded-lg border border-[#2d323c]">
              <div className="text-lg font-semibold text-[#9ca3af]">🎉 活动已结束</div>
              <div className="text-sm text-[#9ca3af] mt-2">感谢您的参与！</div>
            </div>
          )}
        </div>

        {/* 翻牌区域 */}
        {canFlip && (
          <div className="lg-card rounded-xl p-6 mb-6">
            <div className="mb-4 p-3 bg-blue-500/10 rounded-lg border border-blue-500/25">
              <h3 className="text-sm font-semibold text-blue-300 mb-1">📜 翻牌规则</h3>
              <p className="text-xs text-blue-300">
                每天依次翻牌，按顺序花费：1 → 5 → 8 → 12 → 16 🔥币
              </p>
              <p className="text-xs text-blue-400 mt-1">
                已完成 {activity.todayFlipCount}/{COST_OPTIONS.length} 次翻牌
              </p>
            </div>

            <div className="mb-6">
              <h2 className="text-lg font-semibold text-[#e5e7eb] mb-3">翻牌进度</h2>
              <div className="grid grid-cols-5 gap-3">
                {COST_OPTIONS.map((cost, index) => {
                  const isFlipped = index < activity.todayFlipCount;
                  const isNext = index === activity.todayFlipCount;
                  return (
                    <button
                      key={cost}
                      onClick={() => setSelectedCost(cost)}
                      disabled={flipping || resultModalVisible || isFlipped || !isNext}
                      className={`py-3 px-4 rounded-lg font-semibold transition-all ${
                        isFlipped
                          ? 'bg-green-500/15 text-green-400 cursor-not-allowed opacity-50'
                          : isNext
                          ? 'bg-gradient-to-r from-red-500 to-orange-500 text-white shadow-lg'
                          : 'bg-[#23272f] text-[#e5e7eb] opacity-50 cursor-not-allowed'
                      } ${flipping || resultModalVisible ? 'opacity-50' : ''}`}
                    >
                      <div className="text-lg">{cost}</div>
                      <div className="text-sm">🔥币</div>
                      {isFlipped && (
                        <div className="text-xs mt-1 text-green-400">✓ 已翻</div>
                      )}
                      {isNext && !flipping && (
                        <div className="text-xs mt-1 text-white">进行中</div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 卡片区域 */}
            <div className="flex justify-center mb-6">
              <div className="relative w-64 h-80 perspective-1000">
                <div
                  className={`relative w-full h-full transition-transform duration-700 transform-style-3d ${
                    flipping ? 'rotate-y-180' : ''
                  }`}
                  style={{ transformStyle: 'preserve-3d' }}
                >
                  {/* 卡片背面 */}
                  <div
                    className={`absolute inset-0 backface-hidden rounded-xl shadow-xl ${
                      flipping ? 'rotate-y-180' : ''
                    } bg-gradient-to-br from-red-500 to-red-700 flex items-center justify-center`}
                    style={{ backfaceVisibility: 'hidden' }}
                  >
                    <div className="text-center text-white">
                      <div className="text-6xl mb-4">🎴</div>
                      <div className="text-xl font-bold">点击翻牌</div>
                      <div className="text-sm mt-2 opacity-80">花费 {selectedCost} 🔥币</div>
                    </div>
                  </div>

                  {/* 卡片正面 */}
                  <div
                    className={`absolute inset-0 backface-hidden rounded-xl shadow-xl ${
                      flipping ? 'rotate-y-180' : ''
                    } bg-gradient-to-br from-yellow-400 to-orange-500 flex items-center justify-center`}
                    style={{
                      backfaceVisibility: 'hidden',
                      transform: 'rotateY(180deg)'
                    }}
                  >
                    {showResult && currentReward && resultModalVisible ? (
                      <div className="text-center text-white p-4">
                        <div className="text-6xl mb-4">{currentReward.emoji}</div>
                        <div className="text-2xl font-bold mb-2">{currentReward.name}</div>
                        {currentReward.type === 'cash' && (
                          <div className="text-sm mt-4 bg-[#181b22] bg-opacity-20 rounded-lg p-3">
                            <div className="font-bold">🎉 恭喜中奖！</div>
                            <div className="text-xs mt-2">中奖ID: {/* 需要从后端获取 */}</div>
                            <div className="text-xs">请联系 QQ: 123456789</div>
                            <div className="text-xs mt-1">请提供完整的中奖截图</div>
                          </div>
                        )}
                        {currentReward.type === 'theme' && (
                          <div className="text-sm mt-4 bg-[#181b22] bg-opacity-20 rounded-lg p-3">
                            <div className="font-bold">🎉 恭喜获得主题！</div>
                            <div className="text-xs mt-2">请联系管理员领取</div>
                          </div>
                        )}
                        <button
                          onClick={handleConfirmResult}
                          className="mt-4 px-6 py-2 bg-[#181b22] text-red-400 font-bold rounded-full hover:bg-[#23272f] transition-all"
                        >
                          确认
                        </button>
                      </div>
                    ) : (
                      <div className="text-center text-white">
                        <div className="text-6xl mb-4">✨</div>
                        <div className="text-xl font-bold">翻牌中...</div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            <button
              onClick={handleFlip}
              disabled={flipping || resultModalVisible}
              className={`w-full py-4 rounded-xl font-bold text-white text-lg transition-all ${
                flipping || resultModalVisible
                  ? 'bg-gray-400 cursor-not-allowed'
                  : 'bg-gradient-to-r from-red-500 to-orange-500 hover:from-red-600 hover:to-orange-600 shadow-lg hover:shadow-xl'
              }`}
            >
              {resultModalVisible ? '请先确认结果' : (flipping ? '翻牌中...' : '开始翻牌')}
            </button>

            {flipping && (
              <div className="mt-4 text-center">
                <button
                  onClick={() => {
                    setFlipping(false);
                    setShowResult(false);
                    setCurrentReward(null);
                  }}
                  className="text-sm text-[#9ca3af] hover:text-[#e5e7eb]"
                >
                  取消翻牌
                </button>
              </div>
            )}
          </div>
        )}

        {/* 翻牌记录 */}
        {activityData.flipRecords.length > 0 && (
          <div className="lg-card rounded-xl p-6 mb-6">
            <h2 className="text-lg font-semibold text-[#e5e7eb] mb-4">📜 我的翻牌记录</h2>
            <div className="space-y-2">
              {activityData.flipRecords.map((record, index) => (
                <div
                  key={index}
                  className="flex justify-between items-center p-3 bg-[#0f1117] rounded-lg"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">
                      {record.rewardType === 'contribution_points' && '🎯'}
                      {record.rewardType === 'fire_coins' && '🔥'}
                      {record.rewardType === 'theme' && '🧧'}
                      {record.rewardType === 'cash' && '💰'}
                    </span>
                    <div>
                      <div className="font-medium text-[#e5e7eb]">{record.rewardName}</div>
                      <div className="text-xs text-[#9ca3af]">
                        花费 {record.cost} 🔥币 · {formatWinTime(record.createdAt)}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 现金中奖者 */}
        {allCashWinners.length > 0 && (
          <div className="lg-card rounded-xl p-6 mb-6">
            <h2 className="text-lg font-semibold text-[#e5e7eb] mb-4">💰 现金中奖者</h2>
            <div className="space-y-2">
              {allCashWinners.map((winner, index) => (
                <div
                  key={index}
                  className="flex justify-between items-center p-3 bg-yellow-500/10 rounded-lg border border-yellow-500/25"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">💰</span>
                    <div>
                      <div className="font-medium text-[#e5e7eb]">
                        {winner.userEmail.substring(0, 3)}***{winner.userEmail.substring(winner.userEmail.indexOf('@'))}
                      </div>
                      <div className="text-xs text-[#9ca3af]">
                        {winner.winId} · {formatWinTime(winner.createdAt)}
                      </div>
                    </div>
                  </div>
                  <div className="text-lg font-bold text-yellow-400">
                    +¥{winner.amount.toFixed(2)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 活动规则 */}
        <div className="lg-card rounded-xl p-6">
          <h2 className="text-lg font-semibold text-[#e5e7eb] mb-4">📋 活动规则</h2>
          <div className="space-y-3 text-sm text-[#9ca3af]">
            <div className="flex items-start gap-2">
              <span className="text-red-500">•</span>
              <span>活动期间每天可翻牌5次，总共刷新2天（10次）</span>
            </div>
            <div className="flex items-start gap-2">
              <span className="text-red-500">•</span>
              <span>花费1、5、8、12、16🔥币进行翻牌，花费越高，奖品越好</span>
            </div>
            <div className="flex items-start gap-2">
              <span className="text-red-500">•</span>
              <span>奖品包括贡献点、🔥币、新春主题永久使用权、现金</span>
            </div>
            <div className="flex items-start gap-2">
              <span className="text-red-500">•</span>
              <span>现金仅限花费16🔥币翻牌时获得，单用户现金上限8元，10次翻牌保底3元</span>
            </div>
            <div className="flex items-start gap-2">
              <span className="text-red-500">•</span>
              <span>新春主题永久使用权共2个名额，仅限非管理员用户在花费≥8🔥币时爆出</span>
            </div>
            <div className="flex items-start gap-2">
              <span className="text-red-500">•</span>
              <span>现金中奖后请联系 QQ: 123456789（备注来意），提供完整的中奖截图</span>
            </div>
          </div>
        </div>
      </main>

      {themeConfig.isActive && <BottomNavigation />}
    </div>
    </ResponsiveLayout>
  );
}
