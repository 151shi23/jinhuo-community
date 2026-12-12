'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CARDS, COLLECTIONS } from '@/lib/fortune-cards';
import { getNewYearThemeConfig } from '@/lib/newyear-theme';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

interface Card {
  type: string;
  name: string;
  rarity: string;
  probability: number;
  emoji: string;
  description: string;
}

interface CollectionProgress {
  name: string;
  cards: string[];
  rewardType: string;
  contributionPoints: number;
  fireCoins: number;
  emoji: string;
  description: string;
  progress: Array<Card & { needed: number; have: number; completed: boolean }>;
  isCompleted: boolean;
  isRedeemable: boolean;
}

interface User {
  id: number;
  email: string;
  contribution_points?: number;
  fire_coins?: number;
}

export default function FortuneCardsPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [userCards, setUserCards] = useState<Record<string, number>>({});
  const [hasClaimedToday, setHasClaimedToday] = useState(false);
  const [todayCard, setTodayCard] = useState<Card | null>(null);
  const [collectionProgress, setCollectionProgress] = useState<CollectionProgress[]>([]);
  const [claiming, setClaiming] = useState(false);
  const [redeeming, setRedeeming] = useState<string | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [themeConfig, setThemeConfig] = useState({ isActive: false, colors: { primary: '#3B82F6', accent: '#8B5CF6' } });
  const [loading, setLoading] = useState(true);
  const [claimsCount, setClaimsCount] = useState(0);
  const [maxClaimsPerDay, setMaxClaimsPerDay] = useState(2);
  const [remainingClaims, setRemainingClaims] = useState(2);
  const [nextClaimTime, setNextClaimTime] = useState<string | null>(null);
  const [countdown, setCountdown] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });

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
    loadCardData(userData.id);
  }, [router]);

  const loadCardData = async (userId: number) => {
    setLoading(true);
    try {
      const response = await fetch(`/api/fortune-cards?userId=${userId}`);
      const data = await response.json();

      if (response.ok) {
        setUserCards(data.userCards || {});
        setHasClaimedToday(data.hasClaimedToday || false);
        setTodayCard(data.todayCard || null);
        setCollectionProgress(data.collectionProgress || []);
        setClaimsCount(data.claimsCount || 0);
        setMaxClaimsPerDay(data.maxClaimsPerDay || 2);
        setRemainingClaims(data.remainingClaims || 0);
        setNextClaimTime(data.nextClaimTime || null);
        console.log('[集福卡] 数据加载成功:', {
          claimsCount: data.claimsCount,
          remainingClaims: data.remainingClaims,
          nextClaimTime: data.nextClaimTime
        });
      }
    } catch (error) {
      console.error('加载卡牌数据失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const showMessage = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 3000);
  };

  // 倒计时逻辑
  useEffect(() => {
    if (!nextClaimTime) {
      setCountdown({ days: 0, hours: 0, minutes: 0, seconds: 0 });
      return;
    }

    const updateCountdown = () => {
      const now = new Date().getTime();
      const nextTime = new Date(nextClaimTime).getTime();
      const diff = nextTime - now;

      if (diff <= 0) {
        // 已到达领取时间
        setCountdown({ days: 0, hours: 0, minutes: 0, seconds: 0 });
        if (user) {
          loadCardData(user.id);
        }
        return;
      }

      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      setCountdown({ days, hours, minutes, seconds });
    };

    // 立即更新一次
    updateCountdown();

    // 每秒更新一次
    const interval = setInterval(updateCountdown, 1000);

    return () => clearInterval(interval);
  }, [nextClaimTime, user]);

  const handleClaimCard = async () => {
    if (!user || claiming) return;

    setClaiming(true);
    try {
      const response = await fetch('/api/fortune-cards/claim', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id }),
      });

      const data = await response.json();

      if (response.ok) {
        if (data.alreadyClaimed) {
          showMessage('success', data.message);
          setTodayCard(data.card);
          setClaimsCount(data.claimsCount || 0);
          setRemainingClaims(data.remainingClaims || 0);
          setNextClaimTime(data.nextClaimTime || null);
        } else {
          showMessage('success', `恭喜获得：${data.card.emoji} ${data.card.name}`);
          setUserCards(data.userCards || {});
          setHasClaimedToday(true);
          setTodayCard(data.card);
          setClaimsCount(data.claimsCount || 0);
          setRemainingClaims(data.remainingClaims || 0);
        }
        console.log('[集福卡] 领取成功，当前状态:', {
          claimsCount: data.claimsCount,
          remainingClaims: data.remainingClaims,
          alreadyClaimed: data.alreadyClaimed
        });
        // 重新加载数据以更新收集进度
        loadCardData(user.id);
      } else {
        showMessage('error', data.error || '领取失败');
      }
    } catch (error) {
      showMessage('error', '网络错误，请重试');
    } finally {
      setClaiming(false);
    }
  };

  const handleRedeem = async (collectionName: string) => {
    if (!user || redeeming) return;

    setRedeeming(collectionName);
    try {
      const response = await fetch('/api/fortune-cards/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, collectionName }),
      });

      const data = await response.json();

      if (response.ok) {
        const rewardText = [];
        if (data.collection.contributionPoints > 0) {
          rewardText.push(`${data.collection.contributionPoints} 贡献点`);
        }
        if (data.collection.fireCoins > 0) {
          rewardText.push(`${data.collection.fireCoins} 🔥币`);
        }

        showMessage('success', `兑换成功！获得 ${rewardText.join(' 和 ')}`);

        // 更新用户信息
        setUser({ ...user, ...data.user });
        localStorage.setItem('user', JSON.stringify({ ...user, ...data.user }));

        // 更新卡牌数据
        setUserCards(data.userCards || {});

        // 重新加载收集进度
        loadCardData(user.id);
      } else {
        showMessage('error', data.error || '兑换失败');
      }
    } catch (error) {
      showMessage('error', '网络错误，请重试');
    } finally {
      setRedeeming(null);
    }
  };

  const getRarityColor = (rarity: string) => {
    switch (rarity) {
      case 'common': return 'from-gray-100 to-gray-200 border-[#2d323c]';
      case 'rare': return 'from-blue-100 to-blue-200 border-blue-400';
      case 'epic': return 'from-purple-100 to-purple-200 border-purple-400';
      case 'legendary': return 'from-yellow-100 to-yellow-200 border-yellow-500';
      case 'mythic': return 'from-red-100 to-orange-200 border-red-500';
      default: return 'from-gray-100 to-gray-200 border-[#2d323c]';
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0f1117]">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-[#9ca3af]">加载中...</p>
        </div>
      </div>
    );
  }

  const totalCards = Object.values(userCards).reduce((sum, count) => sum + count, 0);

  return (
    <ResponsiveLayout user={user} title="福卡" showRightPanel={false}>
    <div className={`min-h-screen bg-[#0f1117] ${themeConfig.isActive ? 'pb-24' : ''}`}>
      {/* 顶部导航 */}
      <nav className={`sticky top-0 z-50 border-b transition-colors duration-500 ${
        themeConfig.isActive ? 'bg-[#181b22] border-red-400' : 'bg-[#181b22] border-[#2d323c]'
      }`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <h1 className={`text-xl font-bold ${
              themeConfig.isActive ? 'text-red-200' : 'text-[#f9fafb]'
            }`}>
              🧧 集福卡领好礼
            </h1>
            {user && (
              <div className="flex items-center space-x-4">
                <div className={`flex items-center space-x-2 px-3 py-1 rounded-full ${
                  themeConfig.isActive
                    ? 'bg-red-500/15 border border-red-300'
                    : 'bg-blue-500/10 border border-blue-500/20'
                }`}>
                  <span className="text-sm font-semibold">
                    {user.contribution_points || 0} 贡献点
                  </span>
                </div>
                <div className="flex items-center space-x-2 px-3 py-1 rounded-full bg-orange-500/15 border border-orange-300">
                  <span className="text-sm font-semibold">
                    {user.fire_coins || 0} 🔥币
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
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

        {/* 每日领取卡片 */}
        <div className={`bg-[#181b22] rounded-2xl shadow-sm overflow-hidden mb-8 ${
          themeConfig.isActive ? 'border-2 border-red-300' : ''
        }`}>
          <div className={`p-6 ${themeConfig.isActive ? 'bg-gradient-to-r from-red-50 to-orange-50' : 'bg-gradient-to-r from-blue-50 to-purple-50'}`}>
            <div className="flex items-center justify-between">
              <div>
                <h2 className={`text-2xl font-bold mb-2 ${
                  themeConfig.isActive ? 'text-red-200' : 'text-[#f9fafb]'
                }`}>
                  每日领卡
                </h2>
                <p className={`text-sm ${
                  themeConfig.isActive ? 'text-red-300' : 'text-[#9ca3af]'
                }`}>
                  每天登录即可免费领取两张福卡
                </p>

                {/* 剩余次数和倒计时 */}
                <div className={`mt-3 flex items-center gap-4 ${
                  themeConfig.isActive ? 'text-red-300' : 'text-[#9ca3af]'
                }`}>
                  <div className="flex items-center gap-2">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span className="text-sm font-semibold">
                      今日已领: {claimsCount}/{maxClaimsPerDay}
                    </span>
                  </div>
                  {remainingClaims === 0 && nextClaimTime && (
                    <div className="flex items-center gap-2">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <span className="text-sm font-semibold">
                        {countdown.days > 0 && `${countdown.days}天`}
                        {countdown.hours > 0 && ` ${countdown.hours}小时`}
                        {countdown.minutes > 0 && ` ${countdown.minutes}分钟`}
                        {countdown.seconds >= 0 && ` ${countdown.seconds}秒`}
                      </span>
                    </div>
                  )}
                </div>
              </div>
              <button
                onClick={handleClaimCard}
                disabled={remainingClaims === 0 || claiming}
                className={`px-8 py-4 rounded-xl text-lg font-semibold transition-all hover:scale-105 active:scale-95 shadow-lg ${
                  remainingClaims === 0 || claiming
                    ? 'bg-gray-300 text-[#9ca3af] cursor-not-allowed'
                    : themeConfig.isActive
                    ? 'bg-gradient-to-r from-red-600 to-orange-500 text-white hover:from-red-700 hover:to-orange-600'
                    : 'bg-gradient-to-r from-blue-600 to-purple-600 text-white hover:from-blue-700 hover:to-purple-700'
                }`}
              >
                {claiming ? (
                  <div className="flex items-center gap-2">
                    <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                    <span>领取中...</span>
                  </div>
                ) : remainingClaims === 0 ? (
                  '今日已领完'
                ) : (
                  `${themeConfig.isActive ? '🧧 ' : ''}立即领取 (${remainingClaims})`
                )}
              </button>
            </div>

            {/* 今日获得的卡牌 */}
            {todayCard && (
              <div className="mt-6 p-4 bg-[#181b22] rounded-xl border-2 border-dashed">
                <div className="flex items-center gap-4">
                  <div className={`w-20 h-20 rounded-lg flex items-center justify-center text-5xl bg-gradient-to-br ${getRarityColor(todayCard.rarity)} border-2`}>
                    {todayCard.emoji}
                  </div>
                  <div>
                    <p className="text-sm text-[#9ca3af] mb-1">今日获得</p>
                    <p className="text-xl font-bold text-[#f9fafb]">
                      {todayCard.emoji} {todayCard.name}
                    </p>
                    <p className="text-sm text-[#9ca3af]">{todayCard.description}</p>
                    <p className="text-xs text-[#9ca3af] mt-1">稀有度: {todayCard.rarity}</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 我的卡牌 */}
        <div className="lg-card rounded-2xl p-6 mb-8">
          <div className="flex items-center justify-between mb-6">
            <h2 className={`text-2xl font-bold ${
              themeConfig.isActive ? 'text-red-200' : 'text-[#f9fafb]'
            }`}>
              我的福卡
            </h2>
            <span className="text-sm text-[#9ca3af]">
              共 {totalCards} 张
            </span>
          </div>

          {Object.keys(userCards).length === 0 ? (
            <div className="text-center py-12">
              <p className="text-[#9ca3af]">还没有卡牌，快去领取吧！</p>
            </div>
          ) : (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-4">
              {Object.entries(userCards).map(([cardType, count]) => {
                const card = CARDS[cardType];
                if (!card) return null;

                return (
                  <div
                    key={cardType}
                    className={`rounded-xl p-4 text-center border-2 bg-gradient-to-br ${getRarityColor(card.rarity)}`}
                  >
                    <div className="text-4xl mb-2">{card.emoji}</div>
                    <p className="font-bold text-[#f9fafb] text-sm mb-1">{card.name}</p>
                    <p className="text-lg font-bold text-[#e5e7eb]">x{count}</p>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* 收集兑换 */}
        <div className="lg-card rounded-2xl p-6">
          <h2 className={`text-2xl font-bold mb-6 ${
            themeConfig.isActive ? 'text-red-200' : 'text-[#f9fafb]'
          }`}>
            集齐兑换
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {collectionProgress.map((collection) => (
              <div
                key={collection.name}
                className={`rounded-xl p-6 border-2 ${
                  collection.isRedeemable
                    ? 'bg-gradient-to-br from-green-50 to-emerald-50 border-green-300'
                    : collection.isCompleted
                    ? 'bg-gradient-to-br from-blue-50 to-purple-50 border-blue-300'
                    : 'bg-[#0f1117] border-[#2d323c]'
                }`}
              >
                <div className="flex items-center gap-4 mb-4">
                  <span className="text-4xl">{collection.emoji}</span>
                  <div>
                    <h3 className="text-xl font-bold text-[#f9fafb]">
                      {collection.name}
                    </h3>
                    <p className="text-sm text-[#9ca3af]">{collection.description}</p>
                  </div>
                </div>

                {/* 奖励展示 */}
                <div className="mb-4 p-3 bg-[#181b22] rounded-lg">
                  <p className="text-sm font-semibold text-[#e5e7eb] mb-1">奖励</p>
                  {collection.contributionPoints > 0 && (
                    <p className="text-sm text-[#9ca3af]">
                      💎 {collection.contributionPoints} 贡献点
                    </p>
                  )}
                  {collection.fireCoins > 0 && (
                    <p className="text-sm text-[#9ca3af]">
                      🔥 {collection.fireCoins} 🔥币
                    </p>
                  )}
                </div>

                {/* 进度展示 */}
                <div className="mb-4 space-y-2">
                  {collection.progress.map((card, index) => (
                    <div
                      key={`${collection.name}-${card.type}-${index}`}
                      className="flex items-center justify-between p-2 rounded-lg bg-[#181b22]"
                    >
                      <div className="flex items-center gap-2">
                        <span className="text-xl">{card.emoji}</span>
                        <span className="text-sm font-medium text-[#e5e7eb]">{card.name}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`text-sm font-bold ${
                          card.completed ? 'text-green-400' : 'text-[#9ca3af]'
                        }`}>
                          {card.have}/{card.needed}
                        </span>
                        {card.completed && (
                          <span className="text-green-400">✓</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* 兑换按钮 */}
                <button
                  onClick={() => handleRedeem(collection.name)}
                  disabled={!collection.isRedeemable || redeeming !== null}
                  className={`w-full py-3 px-4 rounded-lg font-semibold transition-all ${
                    !collection.isRedeemable || redeeming !== null
                      ? 'bg-[#2d323c] text-[#9ca3af] cursor-not-allowed'
                      : 'bg-gradient-to-r from-green-500 to-emerald-600 text-white hover:from-green-600 hover:to-emerald-700 shadow-lg'
                  }`}
                >
                  {redeeming === collection.name ? (
                    <div className="flex items-center justify-center gap-2">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                      <span>兑换中...</span>
                    </div>
                  ) : collection.isRedeemable ? (
                    '立即兑换'
                  ) : collection.isCompleted ? (
                    '已兑换'
                  ) : (
                    '集齐后兑换'
                  )}
                </button>
              </div>
            ))}
          </div>
        </div>
      </main>

      {themeConfig.isActive && <BottomNavigation />}
    </div>
    </ResponsiveLayout>
  );
}
