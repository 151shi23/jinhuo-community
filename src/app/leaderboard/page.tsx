'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { 
  RefreshIcon,
  TrophyIcon,
  StarIcon,
  ChevronRightIcon,
  UserIcon,
  TargetIcon,
  ZapIcon,
  MessageCircleIcon,
} from '@/components/icons';
import AdBanner from '@/components/AdBanner';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import DesktopLeaderboard from '@/components/desktop/DesktopLeaderboard';
import { useIsDesktop } from '@/hooks/use-device';

interface User {
  id: number;
  email: string;
  contribution_points?: number;
  email_display?: string;
}

interface LeaderboardUser {
  id: number;
  email: string;
  contribution_points: number;
  post_count: number;
  created_at: string;
}

export default function LeaderboardPage() {
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const [user, setUser] = useState<User | null>(null);
  const [leaderboard, setLeaderboard] = useState<LeaderboardUser[]>([]);
  const [userRank, setUserRank] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [type, setType] = useState<'points' | 'posts'>('points');

  useEffect(() => {
    const initPage = async () => {
      const userStr = localStorage.getItem('user');
      const guestMode = localStorage.getItem('guest_mode');
      if (!userStr && guestMode !== 'true') {
        router.push('/login');
        return;
      }
      if (userStr) {
        const userData = JSON.parse(userStr);
        setUser(userData);
        await fetchUserData(userData.id);
      }

      await fetchLeaderboard();
      setLoading(false);
    };

    initPage();
  }, [router, type]);

  const fetchLeaderboard = async () => {
    try {
      const response = await fetch(`/api/leaderboard?type=${type}&limit=50`);
      const data = await response.json();
      if (data.success) {
        setLeaderboard(data.leaderboard);
        // 计算用户排名
        if (user) {
          const index = data.leaderboard.findIndex((u: LeaderboardUser) => u.id === user.id);
          setUserRank(index >= 0 ? index + 1 : null);
        }
      }
    } catch (error) {
      console.error('获取排行榜失败:', error);
    }
  };

  const fetchUserData = async (userId: number) => {
    try {
      const response = await fetch(`/api/users/me`);
      const data = await response.json();
      if (data.success && data.user) {
        setUser(data.user);
        localStorage.setItem('user', JSON.stringify(data.user));
      }
    } catch (error) {
      console.error('获取用户数据失败:', error);
    }
  };

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    if (user) {
      await fetchUserData(user.id);
      await fetchLeaderboard();
    }
    setRefreshing(false);
  }, [user]);

  const getRankBadge = (rank: number) => {
    if (rank === 1) {
      return (
        <div className="w-10 h-10 bg-gradient-to-br from-yellow-400 to-yellow-600 rounded-full flex items-center justify-center text-white shadow-lg">
          <span className="text-lg font-bold">1</span>
        </div>
      );
    }
    if (rank === 2) {
      return (
        <div className="w-10 h-10 bg-gradient-to-br from-gray-300 to-gray-500 rounded-full flex items-center justify-center text-white shadow-lg">
          <span className="text-lg font-bold">2</span>
        </div>
      );
    }
    if (rank === 3) {
      return (
        <div className="w-10 h-10 bg-gradient-to-br from-orange-300 to-orange-500 rounded-full flex items-center justify-center text-white shadow-lg">
          <span className="text-lg font-bold">3</span>
        </div>
      );
    }
    return (
      <div className="w-10 h-10 bg-[#23272f] rounded-full flex items-center justify-center text-[#9ca3af]">
        <span className="text-sm font-semibold">{rank}</span>
      </div>
    );
  };

  const formatEmail = (email: string) => {
    const parts = email.split('@');
    if (parts.length === 2) {
      const name = parts[0];
      const masked = name.length > 3 
        ? name.substring(0, 3) + '***' 
        : name;
      return masked + '@' + parts[1];
    }
    return email;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#181b22] flex items-center justify-center">
        <div className="w-12 h-12 border-2 border-[#2d323c] border-t-gray-900 rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <ResponsiveLayout user={user} title="排行榜" showRightPanel={false}>
    {isDesktop ? (
      <DesktopLeaderboard
        user={user}
        type={type}
        onTypeChange={setType}
        leaders={leaderboard.map((u, i) => ({
          id: u.id,
          username: formatEmail(u.email),
          email: u.email,
          experience: u.contribution_points,
          post_count: u.post_count,
        }))}
        refreshing={refreshing}
        onRefresh={handleRefresh}
        loading={loading}
      />
    ) : (
    <div className="min-h-screen bg-[#181b22]">
      {/* 顶部导航栏 */}
      <header className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-2xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-[#f9fafb]">排行榜</span>
            </div>
            
            <div className="flex items-center gap-1">
              <button
                onClick={handleRefresh}
                disabled={refreshing}
                className="p-2 text-[#6b7280] active:text-[#9ca3af]"
              >
                <RefreshIcon size={18} className={refreshing ? 'animate-spin' : ''} />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* 主内容区域 */}
      <div className="max-w-2xl mx-auto px-4 pt-4 pb-8">
        {/* 切换按钮 */}
        <div className="mb-4 p-1 bg-[#23272f] rounded-xl flex">
          <button
            onClick={() => setType('points')}
            className={`flex-1 py-2.5 rounded-lg text-sm font-medium transition-all ${
              type === 'points'
                ? 'bg-[#181b22] text-[#f9fafb] shadow-sm'
                : 'text-[#9ca3af]'
            }`}
          >
            <div className="flex items-center justify-center gap-2">
              <TrophyIcon size={16} />
              <span>贡献点排行</span>
            </div>
          </button>
          <button
            onClick={() => setType('posts')}
            className={`flex-1 py-2.5 rounded-lg text-sm font-medium transition-all ${
              type === 'posts'
                ? 'bg-[#181b22] text-[#f9fafb] shadow-sm'
                : 'text-[#9ca3af]'
            }`}
          >
            <div className="flex items-center justify-center gap-2">
              <MessageCircleIcon size={16} />
              <span>发帖数量</span>
            </div>
          </button>
        </div>

        {/* 前三名展示 */}
        {leaderboard.length >= 3 && (
          <div className="mb-6 flex items-end justify-center gap-4 py-6">
            {/* 第二名 */}
            <div className="flex flex-col items-center">
              <div className="relative mb-2">
                <div className="w-16 h-16 bg-gradient-to-br from-gray-300 to-gray-500 rounded-full flex items-center justify-center text-white shadow-lg">
                  <UserIcon size={28} />
                </div>
                <div className="absolute -bottom-1 -right-1 w-6 h-6 bg-[#181b22] border-2 border-[#2d323c] rounded-full flex items-center justify-center">
                  <span className="text-xs font-bold text-[#9ca3af]">2</span>
                </div>
              </div>
              <p className="text-xs text-[#9ca3af] mb-1 line-clamp-1 w-16 text-center">
                {formatEmail(leaderboard[1].email)}
              </p>
              <div className="flex items-baseline gap-0.5">
                <span className="text-lg font-bold text-[#f9fafb]">
                  {type === 'points' ? leaderboard[1].contribution_points : leaderboard[1].post_count}
                </span>
                <span className="text-xs text-[#6b7280]">
                  {type === 'points' ? '点' : '帖'}
                </span>
              </div>
              <div className="w-14 h-20 bg-gradient-to-t from-gray-200 to-gray-100 rounded-t-lg mt-2" />
            </div>

            {/* 第一名 */}
            <div className="flex flex-col items-center">
              <div className="relative mb-2">
                <div className="w-20 h-20 bg-gradient-to-br from-yellow-400 to-yellow-600 rounded-full flex items-center justify-center text-white shadow-xl">
                  <TrophyIcon size={36} />
                </div>
                <div className="absolute -top-3 -right-1">
                  <StarIcon size={24} className="text-yellow-400" />
                </div>
              </div>
              <p className="text-sm font-semibold text-[#f9fafb] mb-1 line-clamp-1 w-20 text-center">
                {formatEmail(leaderboard[0].email)}
              </p>
              <div className="flex items-baseline gap-0.5">
                <span className="text-2xl font-bold text-[#f9fafb]">
                  {type === 'points' ? leaderboard[0].contribution_points : leaderboard[0].post_count}
                </span>
                <span className="text-xs text-[#6b7280]">
                  {type === 'points' ? '点' : '帖'}
                </span>
              </div>
              <div className="w-16 h-28 bg-gradient-to-t from-yellow-200 to-yellow-100 rounded-t-lg mt-2" />
            </div>

            {/* 第三名 */}
            <div className="flex flex-col items-center">
              <div className="relative mb-2">
                <div className="w-16 h-16 bg-gradient-to-br from-orange-300 to-orange-500 rounded-full flex items-center justify-center text-white shadow-lg">
                  <UserIcon size={28} />
                </div>
                <div className="absolute -bottom-1 -right-1 w-6 h-6 bg-[#181b22] border-2 border-orange-300 rounded-full flex items-center justify-center">
                  <span className="text-xs font-bold text-orange-400">3</span>
                </div>
              </div>
              <p className="text-xs text-[#9ca3af] mb-1 line-clamp-1 w-16 text-center">
                {formatEmail(leaderboard[2].email)}
              </p>
              <div className="flex items-baseline gap-0.5">
                <span className="text-lg font-bold text-[#f9fafb]">
                  {type === 'points' ? leaderboard[2].contribution_points : leaderboard[2].post_count}
                </span>
                <span className="text-xs text-[#6b7280]">
                  {type === 'points' ? '点' : '帖'}
                </span>
              </div>
              <div className="w-14 h-16 bg-gradient-to-t from-orange-200 to-orange-100 rounded-t-lg mt-2" />
            </div>
          </div>
        )}

        {/* 广告位 */}
        <div className="mb-4">
          <AdBanner slotId="leaderboard_top" type="banner" className="rounded-xl overflow-hidden" />
        </div>

        {/* 用户排名 */}
        {user && userRank && (
          <div className="mb-4 p-4 bg-[#0f1117] rounded-xl">
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 bg-gray-900 rounded-full flex items-center justify-center text-white">
                <span className="text-sm font-bold">{userRank}</span>
              </div>
              <div className="flex-1">
                <p className="text-sm font-semibold text-[#f9fafb]">我的排名</p>
                <p className="text-xs text-[#9ca3af]">
                  {type === 'points' ? user.contribution_points : 0} {type === 'points' ? '贡献点' : '帖子'}
                </p>
              </div>
              <div className="flex items-baseline gap-0.5">
                <span className="text-xl font-bold text-[#f9fafb]">
                  {type === 'points' ? user.contribution_points : 0}
                </span>
                <span className="text-xs text-[#6b7280]">
                  {type === 'points' ? '点' : '帖'}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* 排行榜列表 */}
        <div className="space-y-2">
          {leaderboard.map((item, index) => {
            const isCurrentUser = user && item.id === user.id;
            return (
              <div
                key={item.id}
                className={`p-4 rounded-xl flex items-center gap-4 ${
                  isCurrentUser ? 'lg-input' : 'bg-[#181b22] border border-[#23272f]'
                }`}
              >
                {getRankBadge(index + 1)}
                
                <div className="w-12 h-12 bg-[#23272f] rounded-full flex items-center justify-center flex-shrink-0">
                  <UserIcon size={24} className="text-[#6b7280]" />
                </div>
                
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-[#f9fafb] truncate">
                    {formatEmail(item.email)}
                  </p>
                  {isCurrentUser && (
                    <p className="text-xs text-[#9ca3af]">我</p>
                  )}
                </div>
                
                <div className="flex items-baseline gap-0.5">
                  <span className={`font-bold ${isCurrentUser ? 'text-[#f9fafb]' : 'text-[#e5e7eb]'}`}>
                    {type === 'points' ? item.contribution_points : item.post_count}
                  </span>
                  <span className="text-xs text-[#6b7280]">
                    {type === 'points' ? '点' : '帖'}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {leaderboard.length === 0 && (
          <div className="p-6 bg-[#0f1117] rounded-xl text-center">
            <div className="w-10 h-10 mx-auto mb-2 text-[#6b7280]">
              <TrophyIcon size={24} />
            </div>
            <p className="text-sm text-[#6b7280]">暂无排行数据</p>
          </div>
        )}
      </div>
    </div>
    )}
    </ResponsiveLayout>
  );
}
