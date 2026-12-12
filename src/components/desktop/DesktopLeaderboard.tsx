'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import {
  TrophyIcon,
  MessageCircleIcon,
  FlameIcon,
  RefreshIcon,
} from '@/components/icons';
import LevelBadge from '@/components/level-badge';
import AdBanner from '@/components/AdBanner';
import { ListSkeleton } from '@/components/loading';

interface LeaderboardEntry {
  id: number;
  username: string;
  email: string;
  avatar?: string;
  experience: number;
  post_count: number;
  level?: number;
}

interface DesktopLeaderboardProps {
  user: any;
  type: 'points' | 'posts';
  onTypeChange: (t: 'points' | 'posts') => void;
  leaders: LeaderboardEntry[];
  refreshing: boolean;
  onRefresh: () => void;
  loading: boolean;
}

export default function DesktopLeaderboard({
  user,
  type,
  onTypeChange,
  leaders,
  refreshing,
  onRefresh,
  loading,
}: DesktopLeaderboardProps) {
  const router = useRouter();

  const getRankStyle = (index: number) => {
    if (index === 0) return { bg: 'bg-amber-500/10', border: 'border-amber-500/25', badge: '🥇', text: 'text-amber-300' };
    if (index === 1) return { bg: 'bg-[#0f1117]', border: 'border-[#2d323c]', badge: '🥈', text: 'text-[#9ca3af]' };
    if (index === 2) return { bg: 'bg-orange-500/10', border: 'border-orange-500/25', badge: '🥉', text: 'text-orange-300' };
    return { bg: 'bg-[#181b22]', border: 'border-[#23272f]', badge: `${index + 1}`, text: 'text-[#f9fafb]' };
  };

  return (
    <div className="max-w-3xl mx-auto">
      {/* 排行榜顶部广告 */}
      <div className="mb-4">
        <AdBanner slotId="leaderboard_top" type="banner" className="rounded-xl overflow-hidden" />
      </div>

      {/* 类型切换 */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex p-1 bg-[#23272f] rounded-xl">
          <button
            onClick={() => onTypeChange('points')}
            className={`px-5 py-2.5 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${
              type === 'points' ? 'bg-[#181b22] text-[#f9fafb] shadow-sm' : 'text-[#9ca3af] hover:text-[#e5e7eb]'
            }`}
          >
            <TrophyIcon size={16} />
            贡献点排行
          </button>
          <button
            onClick={() => onTypeChange('posts')}
            className={`px-5 py-2.5 rounded-lg text-sm font-medium transition-all flex items-center gap-2 ${
              type === 'posts' ? 'bg-[#181b22] text-[#f9fafb] shadow-sm' : 'text-[#9ca3af] hover:text-[#e5e7eb]'
            }`}
          >
            <MessageCircleIcon size={16} />
            发帖数量
          </button>
        </div>
        <button
          onClick={onRefresh}
          disabled={refreshing}
          className="p-2 rounded-lg text-[#6b7280] hover:text-[#9ca3af] hover:bg-[#23272f] transition-colors"
        >
          <RefreshIcon size={16} className={refreshing ? 'animate-spin' : ''} />
        </button>
      </div>

      {/* 前三名突出展示 */}
      {leaders.length >= 3 && (
        <div className="grid grid-cols-3 gap-3 mb-6">
          {[1, 0, 2].map((pos) => {
            const leader = leaders[pos];
            if (!leader) return null;
            const style = getRankStyle(pos);
            return (
              <div
                key={leader.id}
                className={`${style.bg} ${style.border} border rounded-2xl p-4 text-center transition-all hover:shadow-md cursor-pointer ${pos === 0 ? 'pt-3' : 'pt-5'}`}
                onClick={() => router.push(`/users/${leader.id}`)}
              >
                <div className="text-2xl mb-2">{style.badge}</div>
                <div className="w-12 h-12 mx-auto mb-2 rounded-xl bg-[#181b22] flex items-center justify-center overflow-hidden">
                  {leader.avatar ? (
                    <img src={leader.avatar} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-lg font-semibold text-[#9ca3af]">
                      {leader.username?.[0]?.toUpperCase() || 'U'}
                    </span>
                  )}
                </div>
                <p className={`text-sm font-semibold ${style.text} truncate`}>{leader.username}</p>
                <p className="text-xs text-[#6b7280] mt-1">
                  {type === 'points' ? `${leader.experience} 分` : `${leader.post_count} 帖`}
                </p>
                {leader.experience !== undefined && (
                  <div className="mt-2">
                    <LevelBadge points={leader.experience} size="small" />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* 排行列表 */}
      <div className="lg-card rounded-2xl overflow-hidden">
        <div className="px-5 py-3 border-b border-[#23272f]">
          <span className="text-xs font-semibold text-[#6b7280] uppercase tracking-wider">
            {type === 'points' ? '贡献点排行' : '发帖排行'} · 完整榜单
          </span>
        </div>
        <div className="divide-y divide-[#23272f]">
          {loading ? (
            <ListSkeleton count={10} className="divide-y-0 space-y-0 [&>div]:rounded-none [&>div]:border-0" />
          ) : leaders.length === 0 ? (
            <div className="text-center py-16 text-[#6b7280]">
              <p className="text-sm">暂无排行数据</p>
            </div>
          ) : (
            leaders.map((leader, index) => {
              const style = getRankStyle(index);
              const isCurrentUser = user?.id === leader.id;
              return (
                <button
                  key={leader.id}
                  onClick={() => router.push(`/users/${leader.id}`)}
                  className={`w-full px-5 py-3.5 flex items-center gap-4 text-left transition-colors hover:bg-[#0f1117] ${
                    isCurrentUser ? 'bg-[#0f1117]/50' : ''
                  }`}
                >
                  <span className={`w-6 text-center text-sm font-medium ${
                    index < 3 ? style.text : 'text-[#6b7280]'
                  }`}>
                    {index < 3 ? style.badge : index + 1}
                  </span>
                  <div className="w-9 h-9 rounded-xl bg-[#23272f] flex items-center justify-center overflow-hidden flex-shrink-0">
                    {leader.avatar ? (
                      <img src={leader.avatar} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-sm font-medium text-[#9ca3af]">
                        {leader.username?.[0]?.toUpperCase() || 'U'}
                      </span>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-[#f9fafb] truncate">
                      {leader.username}
                      {isCurrentUser && <span className="text-xs text-[#6b7280] ml-1.5">(我)</span>}
                    </p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-sm font-semibold text-[#f9fafb]">
                      {type === 'points' ? leader.experience : leader.post_count}
                    </p>
                    <p className="text-xs text-[#6b7280]">
                      {type === 'points' ? '贡献点' : '帖子'}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
