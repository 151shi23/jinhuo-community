'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  FlameIcon,
  StarIcon,
  MessageCircleIcon,
  HeartIcon,
  CoinIcon,
  CalendarIcon,
  GiftIcon,
  UsersIcon,
  AwardIcon,
  PaletteIcon,
  BookOpenIcon,
  MegaphoneIcon,
  GamepadIcon,
} from '@/components/icons';
import LevelBadge from '@/components/level-badge';
import OnlineUsers from '@/components/OnlineUsers';
import AdBanner from '@/components/AdBanner';
import KLPBBSLatest from '@/components/KLPBBSLatest';
import { getLevelByExperience, getLevelProgress, getExperienceToNextLevel } from '@/lib/level-system';
import { useZhongkaoTheme } from '@/hooks/use-zhongkao-theme';
import { ZhongkaoDesktopQuote } from '@/components/zhongkao/ZhongkaoTheme';

interface RightPanelProps {
  user?: any;
}

interface TrendingPost {
  id: number;
  title: string;
  likes: number;
  comments: number;
  category: string;
}

interface ActiveUser {
  id: number;
  username: string;
  experience: number;
}

interface ForumStats {
  totalPosts: number;
  totalUsers: number;
  todayPosts: number;
  onlineUsers: number;
}

export default function DesktopRightPanel({ user }: RightPanelProps) {
  const router = useRouter();
  const zhongkao = useZhongkaoTheme();
  const [trendingPosts, setTrendingPosts] = useState<TrendingPost[]>([]);
  const [activeUsers, setActiveUsers] = useState<ActiveUser[]>([]);
  const [hasSignedIn, setHasSignedIn] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [signMessage, setSignMessage] = useState<string | null>(null);
  const [forumStats, setForumStats] = useState<ForumStats>({
    totalPosts: 0,
    totalUsers: 0,
    todayPosts: 0,
    onlineUsers: 0,
  });
  const [announcements, setAnnouncements] = useState<any[]>([]);

  // 加载论坛统计
  useEffect(() => {
    const loadStats = async () => {
      try {
        const response = await fetch('/api/forum-stats');
        const data = await response.json();
        if (data.success) {
          setForumStats({
            totalPosts: data.stats?.totalPosts || 0,
            totalUsers: data.stats?.totalUsers || 0,
            todayPosts: data.stats?.todayPosts || 0,
            onlineUsers: data.stats?.onlineUsers || 0,
          });
        }
      } catch (error) {
        // 静默处理
      }
    };
    loadStats();
  }, []);

  // 加载公告
  useEffect(() => {
    const loadAnnouncements = async () => {
      try {
        const response = await fetch('/api/announcements?limit=3');
        const data = await response.json();
        if (data.success && data.announcements) {
          setAnnouncements(data.announcements.slice(0, 3));
        }
      } catch (error) {
        // 静默处理
      }
    };
    loadAnnouncements();
  }, []);

  // 加载热门帖子
  useEffect(() => {
    const controller = new AbortController();
    const loadTrending = async () => {
      try {
        const response = await fetch('/api/posts/featured?limit=5', { signal: controller.signal });
        const data = await response.json();
        if (data.success && data.posts) {
          setTrendingPosts(data.posts.slice(0, 5).map((p: any) => ({
            id: p.id,
            title: p.title,
            likes: p.likes,
            comments: p.comments,
            category: p.category,
          })));
        }
      } catch (error) {
        // 页面导航导致的主动中止不算加载失败
        if ((error as Error)?.name === 'AbortError') return;
        // 整页导航时浏览器直接中止在途请求（TypeError: Failed to fetch），与真实故障不可区分；
        // 热门帖子为增强内容且有 UI 兜底，降级为 warn
        console.warn('加载热门帖子失败（增强内容，不阻塞页面）:', error);
      }
    };
    loadTrending();
    return () => controller.abort();
  }, []);

  // 加载在线用户
  useEffect(() => {
    const loadActiveUsers = async () => {
      try {
        const response = await fetch('/api/online-users');
        const data = await response.json();
        if (data.success && data.onlineUsers) {
          setActiveUsers(data.onlineUsers.slice(0, 5));
        }
      } catch (error) {
        // 静默处理
      }
    };
    loadActiveUsers();
  }, []);

  // 检查签到状态
  useEffect(() => {
    if (!user?.id) return;
    const checkSignIn = async () => {
      try {
        const response = await fetch('/api/user/sign-in', {
          headers: { 'Authorization': `Bearer ${user.id}` },
        });
        const data = await response.json();
        if (data.success) setHasSignedIn(data.hasSignedInToday);
      } catch (error) {
        // 静默处理
      }
    };
    checkSignIn();
  }, [user?.id]);

  const handleSignIn = async () => {
    if (signingIn || hasSignedIn || !user) return;
    setSigningIn(true);
    try {
      const response = await fetch('/api/user/sign-in', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${user.id}` },
      });
      const data = await response.json();
      if (data.success) {
        setHasSignedIn(true);
        setSignMessage(`+${data.experienceGained} 经验值`);
        setTimeout(() => setSignMessage(null), 3000);
      }
    } catch (error) {
      setSignMessage('签到失败');
      setTimeout(() => setSignMessage(null), 3000);
    } finally {
      setSigningIn(false);
    }
  };

  // 获取用户首字母颜色
  const getAvatarColor = (name: string) => {
    const colors = ['#6aaa90', '#c89b5c', '#c8805a', '#7ab882', '#c85c4a'];
    const idx = name.charCodeAt(0) % colors.length;
    return colors[idx];
  };

  // 获取排名颜色
  const getRankColor = (rank: number) => {
    if (rank === 1) return 'text-[#d4a84a]';
    if (rank === 2) return 'text-[#504a42]';
    if (rank === 3) return 'text-[#c8805a]';
    return 'text-[#38342e]';
  };

  return (
    <aside className="w-[280px] flex-shrink-0 flex flex-col gap-4">
      {/* 中考主题每日一言 */}
      {zhongkao.isActive && (
        <ZhongkaoDesktopQuote
          days={zhongkao.daysUntilExam}
          isInProgress={zhongkao.isExamInProgress}
          isPost={zhongkao.isPostExam}
        />
      )}

      {/* 新手引导卡片 */}
      <div className="lg-card rounded-xl p-4">
        <div className="flex items-center justify-between">
          <div>
            <div className="text-[13.5px] font-medium text-[#e0dcd4] mb-1">新手引导</div>
            <div className="text-[11.5px] text-[#504a42] mb-2.5">了解社区规则，快速融入</div>
            <button 
              onClick={() => router.push('/guide')}
              className="text-[11px] text-[#c89b5c] font-medium hover:opacity-80 transition-opacity"
            >
              查看指南
            </button>
          </div>
          <svg className="w-[52px] h-[52px] opacity-[0.12] text-[#c89b5c] flex-shrink-0" viewBox="0 0 80 80" fill="none" stroke="currentColor" strokeWidth="1.2">
            <rect x="10" y="8" width="50" height="64" rx="6"/>
            <line x1="22" y1="24" x2="50" y2="24"/>
            <line x1="22" y1="34" x2="46" y2="34"/>
            <line x1="22" y1="44" x2="42" y2="44"/>
            <polyline points="52 48 62 58 52 68" strokeWidth="2"/>
          </svg>
        </div>
      </div>

      {/* 侧边栏广告位 */}
      <AdBanner slotId="sidebar" variant="sidebar" showFallback={false} />

      {/* 签到卡片 */}
      {user && (
        <div className="lg-accent-tint rounded-xl p-4">
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[13.5px] font-medium text-[#e0dcd4]">每日签到</span>
            <div className="w-10 h-10 bg-[rgba(200,155,92,0.12)] rounded-[10px] flex items-center justify-center text-[#c89b5c]">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <rect x="3" y="4" width="18" height="18" rx="2"/>
                <line x1="16" y1="2" x2="16" y2="6"/>
                <line x1="8" y1="2" x2="8" y2="6"/>
                <line x1="3" y1="10" x2="21" y2="10"/>
                <polyline points="9 16 11 18 15 14"/>
              </svg>
            </div>
          </div>
          {hasSignedIn ? (
            <div className="flex items-center gap-1.5 text-[#7ab882] text-[11.5px]">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              今日已签到
            </div>
          ) : (
            <>
              <div className="text-[11.5px] text-[#504a42]">签到可获得经验值</div>
              <button
                onClick={handleSignIn}
                disabled={signingIn}
                className="mt-2 text-xs text-[#c89b5c] font-medium hover:opacity-80 transition-opacity disabled:opacity-50"
              >
                {signingIn ? '签到中...' : '立即签到 +3exp'}
              </button>
            </>
          )}
          {signMessage && (
            <div className="mt-2 text-xs text-[#c89b5c] animate-bounce">
              {signMessage}
            </div>
          )}
        </div>
      )}

      {/* 活跃用户 */}
      <div className="lg-card rounded-xl p-4">
        <div className="flex items-center justify-between mb-3">
          <span className="text-[13px] font-medium text-[#e0dcd4]">活跃用户</span>
          <button 
            onClick={() => router.push('/leaderboard')}
            className="text-[11px] text-[#38342e] hover:text-[#8a8278] transition-colors"
          >
            更多 ›
          </button>
        </div>
        {activeUsers.length > 0 ? (
          <div className="space-y-0">
            {activeUsers.map((u, idx) => (
              <div 
                key={u.id} 
                className={`flex items-center gap-2 py-1.5 ${idx > 0 ? 'border-t border-[#252218]' : ''}`}
              >
                <span className={`w-4 text-center text-[11px] font-semibold font-mono flex-shrink-0 ${getRankColor(idx + 1)}`}>
                  {idx + 1}
                </span>
                <div 
                  className="w-7 h-7 rounded-full flex items-center justify-center text-[10.5px] text-[#080706] font-medium flex-shrink-0"
                  style={{ background: getAvatarColor(u.username || 'U') }}
                >
                  {(u.username || 'U')[0].toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs text-[#e0dcd4] font-medium truncate">{u.username}</div>
                  <div className="text-[10px] text-[#38342e] font-mono font-light mt-0.5">
                    {u.experience || 0} exp
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#504a42] py-4 text-center">暂无在线用户</p>
        )}
      </div>

      {/* 论坛数据 */}
      <div className="lg-card rounded-xl p-4">
        <div className="flex items-center justify-between mb-3">
          <span className="text-[13px] font-medium text-[#e0dcd4]">论坛数据</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="lg-soft rounded-[9px] p-3 text-center">
            <div className="text-[10px] text-[#38342e] mb-1">帖子总数</div>
            <div className="text-xl font-medium text-[#e0dcd4] font-serif">
              {forumStats.totalPosts || '--'}
            </div>
          </div>
          <div className="lg-soft rounded-[9px] p-3 text-center">
            <div className="text-[10px] text-[#38342e] mb-1">用户总数</div>
            <div className="text-xl font-medium text-[#e0dcd4] font-serif">
              {forumStats.totalUsers || '--'}
            </div>
          </div>
          <div className="lg-soft rounded-[9px] p-3 text-center">
            <div className="text-[10px] text-[#38342e] mb-1">今日新增</div>
            <div className="text-xl font-medium text-[#e0dcd4] font-serif">
              {forumStats.todayPosts || '--'}
            </div>
          </div>
          <div className="lg-soft rounded-[9px] p-3 text-center">
            <div className="text-[10px] text-[#38342e] mb-1">在线用户</div>
            <div className="text-xl font-medium text-[#e0dcd4] font-serif">
              {forumStats.onlineUsers || '--'}
            </div>
          </div>
        </div>
      </div>

      {/* 苦力怕论坛最新帖子 */}
      <KLPBBSLatest variant="desktop" maxItems={8} />

      {/* 近期公告 */}
      <div className="lg-card rounded-xl p-4">
        <div className="flex items-center justify-between mb-3">
          <span className="text-[13px] font-medium text-[#e0dcd4]">近期公告</span>
          <button 
            onClick={() => router.push('/announcements')}
            className="text-[11px] text-[#38342e] hover:text-[#8a8278] transition-colors"
          >
            更多 ›
          </button>
        </div>
        {announcements.length > 0 ? (
          <div className="space-y-0">
            {announcements.map((ann, idx) => (
              <button
                key={ann.id}
                onClick={() => router.push('/announcements')}
                className={`w-full flex items-center justify-between py-2 text-left ${idx > 0 ? 'border-t border-[#252218]' : ''}`}
              >
                <span className="text-xs text-[#8a8278] truncate flex-1">{ann.title}</span>
                <span className="text-[10px] text-[#38342e] font-mono font-light flex-shrink-0 ml-2">
                  {new Date(ann.published_at || ann.created_at).toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' })}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <p className="text-xs text-[#504a42] py-4 text-center">暂无公告</p>
        )}
      </div>

      {/* 侧边栏广告 */}
      <AdBanner slotId="sidebar_ad" position="sidebar" type="sidebar" />

      {/* 底部信息 */}
      <div className="px-2 py-2 text-center">
        <p className="text-[10.5px] text-[#38342e]">
          方块社区 v3.0 · 创意工坊
        </p>
      </div>
    </aside>
  );
}
