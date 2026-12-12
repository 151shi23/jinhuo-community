'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Gift, Coins, Clock, Info } from 'lucide-react';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

interface ActivityStatus {
  totalFragments: number;
  remainingFragments: number;
  maxPerUser: number;
  isDepleted: boolean;
}

interface UserStatus {
  fragmentBalance: number;
  lastClaimDate: string | null;
  canClaim: boolean;
  nextResetTime: string;
}

export default function FireCoinPacketsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<number | null>(null);
  const [activityStatus, setActivityStatus] = useState<ActivityStatus | null>(null);
  const [userStatus, setUserStatus] = useState<UserStatus | null>(null);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [countdown, setCountdown] = useState('');
  const [opening, setOpening] = useState(false);
  const [exchanging, setExchanging] = useState(false);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/login');
      return;
    }

    const userData = JSON.parse(userStr);
    setUserId(userData.id);
    fetchActivityStatus(userData.id);
    setLoading(false);
  }, [router]);

  // 倒计时
  useEffect(() => {
    if (!userStatus?.nextResetTime) return;

    const updateCountdown = () => {
      const now = new Date().getTime();
      const target = new Date(userStatus.nextResetTime).getTime();
      const diff = target - now;

      if (diff <= 0) {
        setCountdown('00:00:00');
        return;
      }

      const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
      const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
      const seconds = Math.floor((diff % (1000 * 60)) / 1000);

      setCountdown(`${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`);
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);

    return () => clearInterval(interval);
  }, [userStatus]);

  const fetchActivityStatus = async (uid: number) => {
    try {
      const response = await fetch(`/api/activities/fire-coin-packets/status?userId=${uid}`);
      const data = await response.json();
      if (data.success) {
        setActivityStatus(data.activity);
        setUserStatus(data.user);
      }
    } catch (error) {
      console.error('获取活动状态失败:', error);
    }
  };

  const handleOpenPacket = async () => {
    if (!userId || opening) return;

    setOpening(true);
    try {
      const response = await fetch('/api/activities/fire-coin-packets/open', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ userId }),
      });

      const data = await response.json();
      if (data.success) {
        showMessage('success', data.message);
        fetchActivityStatus(userId);
      } else {
        showMessage('error', data.error);
      }
    } catch (error) {
      console.error('开福袋失败:', error);
      showMessage('error', '开福袋失败，请重试');
    } finally {
      setOpening(false);
    }
  };

  const handleExchange = async () => {
    if (!userId || exchanging) return;

    if (!userStatus || userStatus.fragmentBalance < 1000) {
      showMessage('error', '碎片不足1000个，无法兑换');
      return;
    }

    setExchanging(true);
    try {
      const response = await fetch('/api/activities/fire-coin-packets/exchange', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ userId }),
      });

      const data = await response.json();
      if (data.success) {
        showMessage('success', data.message);
        fetchActivityStatus(userId);
      } else {
        showMessage('error', data.error);
      }
    } catch (error) {
      console.error('兑换失败:', error);
      showMessage('error', '兑换失败，请重试');
    } finally {
      setExchanging(false);
    }
  };

  const showMessage = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 3000);
  };

  // 计算进度百分比
  const progressPercentage = activityStatus 
    ? ((activityStatus.totalFragments - activityStatus.remainingFragments) / activityStatus.totalFragments) * 100
    : 0;

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-orange-50 via-white to-rose-50 flex items-center justify-center">
        <div className="text-[#6b7280]">加载中...</div>
      </div>
    );
  }

  return (
    <ResponsiveLayout title="火币红包" showRightPanel={false}>
    <div className="min-h-screen bg-gradient-to-br from-orange-50 via-white to-rose-50">
      {/* 顶部导航 */}
      <div className="sticky top-0 z-10 lg-topbar">
        <div className="max-w-md mx-auto px-4 py-4 flex items-center">
          <button
            onClick={() => router.back()}
            className="p-2 -ml-2 hover:bg-[#23272f] rounded-full transition-all duration-200"
          >
            <ArrowLeft className="w-5 h-5 text-[#e5e7eb]" />
          </button>
          <h1 className="flex-1 text-center text-lg font-semibold text-[#f9fafb]">瓜分万把🔥币</h1>
          <div className="w-10" /> {/* 占位保持标题居中 */}
        </div>
      </div>

      {/* 主要内容 */}
      <div className="max-w-md mx-auto px-4 py-6 space-y-4">
        {/* 活动进度 */}
        {activityStatus && (
          <div className="lg-card rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 text-sm text-[#9ca3af]">
                <Info className="w-4 h-4" />
                <span>今日进度</span>
              </div>
              <div className="text-sm font-medium text-[#f9fafb]">
                {activityStatus.totalFragments - activityStatus.remainingFragments} / {activityStatus.totalFragments}
              </div>
            </div>
            <div className="h-2 bg-[#23272f] rounded-full overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-orange-400 to-rose-400 rounded-full transition-all duration-500 ease-out"
                style={{ width: `${progressPercentage}%` }}
              />
            </div>
            <div className="flex items-center justify-between mt-2 text-xs text-[#9ca3af]">
              <span>剩余 {activityStatus.remainingFragments} 碎片</span>
              {activityStatus.isDepleted && (
                <span className="text-rose-500 font-medium">已发完</span>
              )}
            </div>
          </div>
        )}

        {/* 我的碎片 */}
        {userStatus && (
          <div className="bg-gradient-to-br from-orange-400 to-rose-500 rounded-2xl p-6 text-white shadow-lg shadow-orange-200">
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2 bg-[#181b22]/20 rounded-lg backdrop-blur-sm">
                <Coins className="w-6 h-6" />
              </div>
              <span className="text-sm font-medium opacity-90">我的碎片</span>
            </div>
            <div className="text-4xl font-bold mb-1">{userStatus.fragmentBalance}</div>
            <div className="text-xs opacity-80">
              {userStatus.fragmentBalance >= 1000 
                ? `可兑换 ${Math.floor(userStatus.fragmentBalance / 1000) * 2} 个🔥币`
                : `还需 ${1000 - userStatus.fragmentBalance} 个碎片可兑换`
              }
            </div>
          </div>
        )}

        {/* 操作按钮 */}
        <div className="space-y-3">
          {/* 开福袋 */}
          <button
            onClick={handleOpenPacket}
            disabled={!userStatus?.canClaim || activityStatus?.isDepleted || opening}
            className={`w-full py-4 px-6 rounded-2xl font-semibold text-base transition-all duration-200 ${
              !userStatus?.canClaim || activityStatus?.isDepleted || opening
                ? 'bg-[#23272f] text-[#6b7280] cursor-not-allowed'
                : 'bg-[#181b22] text-[#f9fafb] border-2 border-orange-500/25 hover:border-orange-300 hover:shadow-md active:scale-[0.98]'
            }`}
          >
            {opening ? (
              <span className="flex items-center justify-center gap-2">
                <div className="w-4 h-4 border-2 border-orange-400 border-t-transparent rounded-full animate-spin" />
                开福袋中...
              </span>
            ) : !userStatus?.canClaim ? (
              <span className="flex items-center justify-center gap-2">
                <Clock className="w-4 h-4" />
                {countdown} 后可领取
              </span>
            ) : activityStatus?.isDepleted ? (
              <span className="flex items-center justify-center gap-2">
                <Gift className="w-4 h-4" />
                今日福袋已发完
              </span>
            ) : (
              <span className="flex items-center justify-center gap-2">
                <Gift className="w-5 h-5 text-orange-500" />
                开福袋
              </span>
            )}
          </button>

          {/* 兑换按钮 */}
          <button
            onClick={handleExchange}
            disabled={(userStatus?.fragmentBalance || 0) < 1000 || exchanging}
            className={`w-full py-4 px-6 rounded-2xl font-semibold text-base transition-all duration-200 ${
              (userStatus?.fragmentBalance || 0) < 1000 || exchanging
                ? 'bg-[#23272f] text-[#6b7280] cursor-not-allowed'
                : 'bg-gradient-to-r from-orange-400 to-rose-500 text-white shadow-lg shadow-orange-200 hover:shadow-xl hover:scale-[1.02] active:scale-[0.98]'
            }`}
          >
            {exchanging ? (
              <span className="flex items-center justify-center gap-2">
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                兑换中...
              </span>
            ) : (
              <span className="flex items-center justify-center gap-2">
                <Coins className="w-5 h-5" />
                兑换🔥币
              </span>
            )}
          </button>

          {/* 兑换说明 */}
          <div className="text-center text-xs text-[#9ca3af] px-4">
            兑换比例：1000 碎片 = 2 🔥币
          </div>
        </div>

        {/* 活动规则 */}
        <div className="lg-soft rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-[#f9fafb] mb-3 flex items-center gap-2">
            <Info className="w-4 h-4 text-[#6b7280]" />
            活动规则
          </h3>
          <ul className="space-y-2 text-sm text-[#9ca3af]">
            <li className="flex items-start gap-2">
              <span className="text-orange-400 mt-0.5">•</span>
              <span>每人每天可领取一次福袋</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-orange-400 mt-0.5">•</span>
              <span>每日🔥币碎片总共10000个</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-orange-400 mt-0.5">•</span>
              <span>1000个碎片可兑换2个🔥币</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-orange-400 mt-0.5">•</span>
              <span>每天0点刷新，可重新领取</span>
            </li>
          </ul>
        </div>
      </div>

      {/* 消息提示 */}
      {message && (
        <div className={`fixed bottom-24 left-1/2 -translate-x-1/2 px-6 py-3 rounded-full shadow-lg z-50 transition-all duration-300 ${
          message.type === 'success'
            ? 'bg-gray-900 text-white'
            : 'bg-red-500 text-white'
        }`}>
          {message.text}
        </div>
      )}
    </div>
    </ResponsiveLayout>
  );
}
