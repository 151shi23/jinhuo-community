'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import UserAvatar from '@/components/user-avatar';
import LevelBadge from '@/components/level-badge';
import {
  ChevronRightIcon,
  ZapIcon,
  SettingsIcon,
  EditIcon,
  BookOpenIcon,
  ShoppingBagIcon,
  ChannelIcon,
  UsersIcon,
  BellIcon,
  ShieldIcon,
  FlameIcon,
  StarIcon,
  ClockIcon,
  TrendingUpIcon,
  MusicIcon,
  TargetIcon,
  ActivityIcon,
} from '@/components/icons';

interface User {
  id: number;
  email: string;
  username?: string;
  contribution_points?: number;
  experience?: number;
  created_at?: string;
}

interface UserStats {
  posts: number;
  comments: number;
}

interface Announcement {
  id: number;
  title: string;
  created_at: string;
}

interface QuickAction {
  id: string;
  label: string;
  description: string;
  icon: React.ReactNode;
  path: string;
}

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [stats, setStats] = useState<UserStats>({ posts: 0, comments: 0 });
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [onlineCount, setOnlineCount] = useState(0);

  const fetchUserData = useCallback(async (userId: number) => {
    try {
      const response = await fetch(`/api/users/${userId}`);
      if (!response.ok) return;
      const data = await response.json();
      if (data.success && data.user) {
        setUser((prev) => ({ ...prev, ...data.user, experience: data.user.experience || 0 }));
        setStats(data.stats || { posts: 0, comments: 0 });
      }
    } catch (error) {
      console.error('获取用户数据失败:', error);
    }
  }, []);

  const fetchAnnouncements = async () => {
    try {
      const response = await fetch('/api/announcements/latest');
      if (!response.ok) return;
      const data = await response.json();
      // API returns single announcement or announcements array
      if (data.announcement) {
        setAnnouncements([data.announcement]);
      } else if (data.announcements) {
        setAnnouncements(data.announcements.slice(0, 3));
      }
    } catch (error) {
      console.error('获取公告失败:', error);
    }
  };

  const fetchOnlineCount = async () => {
    try {
      const response = await fetch('/api/online-users?withUsers=true');
      if (!response.ok) return;
      const data = await response.json();
      if (data.success) {
        setOnlineCount(data.onlineCount || data.onlineUsers?.length || 0);
      }
    } catch (error) {
      console.error('获取在线人数失败:', error);
    }
  };

  useEffect(() => {
    const initPage = async () => {
      const userStr = localStorage.getItem('user');
      if (!userStr) {
        router.push('/login');
        return;
      }
      const userData = JSON.parse(userStr);
      setUser(userData);
      await Promise.all([
        fetchUserData(userData.id),
        fetchAnnouncements(),
        fetchOnlineCount(),
      ]);
      setLoading(false);
    };
    initPage();
  }, [router, fetchUserData]);

  const handleLogout = () => {
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    router.push('/login');
  };

  const getJoinDays = (createdAt?: string) => {
    if (!createdAt) return 0;
    const diff = Date.now() - new Date(createdAt).getTime();
    return Math.floor(diff / 86400000);
  };

  const quickActions: QuickAction[] = [
    { id: 'publish', label: '发布帖子', description: '分享你的想法', icon: <EditIcon size={18} />, path: '/publish' },
    { id: 'channels', label: '频道', description: '探索社区频道', icon: <ChannelIcon size={18} />, path: '/channels' },
    { id: 'store', label: '商城', description: '兑换精美礼品', icon: <ShoppingBagIcon size={18} />, path: '/store' },
    { id: 'novels', label: '小说', description: '阅读与创作', icon: <BookOpenIcon size={18} />, path: '/novels' },
    { id: 'tasks', label: '每日任务', description: '完成任务赚积分', icon: <TargetIcon size={18} />, path: '/tasks' },
    { id: 'rank', label: '等级签到', description: '每日签到领经验', icon: <TrendingUpIcon size={18} />, path: '/rank' },
  ];

  if (loading) {
    return (
      <ResponsiveLayout user={user} title="仪表盘" showRightPanel={false}>
        <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-[#2d323c] border-t-gray-900 rounded-full animate-spin" />
        </div>
      </ResponsiveLayout>
    );
  }

  if (!user) return null;

  const displayName = user.username || user.email.split('@')[0];
  const joinDays = getJoinDays(user.created_at);
  const experience = user.experience || 0;

  return (
    <ResponsiveLayout user={user} title="仪表盘" showRightPanel={false}>
      <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0">
        {/* Header */}
        <header className="sticky top-0 z-40 lg-topbar">
          <div className="max-w-2xl mx-auto px-4 h-12 flex items-center justify-between">
            <h1 className="text-base font-semibold text-[#f9fafb]">我的主页</h1>
            <div className="flex items-center gap-2">
              <button
                onClick={() => router.push('/settings')}
                className="p-2 text-[#6b7280] hover:text-[#9ca3af] hover:bg-[#0f1117] rounded-lg transition-colors"
              >
                <SettingsIcon size={18} />
              </button>
            </div>
          </div>
        </header>

        <div className="max-w-2xl mx-auto px-4 py-4 space-y-4">
          {/* Profile Card */}
          <div className="lg-card rounded-xl p-5">
            <div className="flex items-start gap-4">
              <UserAvatar userId={user.id} name={displayName} size="large" />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1">
                  <h2 className="text-lg font-bold text-[#f9fafb] truncate">{displayName}</h2>
                </div>
                <div className="flex items-center gap-2 mb-2">
                  <LevelBadge points={experience} size="medium" />
                  <span className="text-xs text-[#6b7280] flex items-center gap-1">
                    <ClockIcon size={12} />
                    加入 {joinDays} 天
                  </span>
                </div>
                <p className="text-xs text-[#6b7280] truncate">{user.email}</p>
              </div>
              <button
                onClick={() => router.push(`/users/${user.id}`)}
                className="px-3 py-1.5 text-xs font-medium text-[#9ca3af] bg-[#0f1117] hover:bg-[#23272f] rounded-lg transition-colors"
              >
                查看主页
              </button>
            </div>

            {/* Stats Row */}
            <div className="grid grid-cols-4 gap-3 mt-5 pt-4 border-t border-[#23272f]">
              <button
                onClick={() => router.push(`/users/${user.id}`)}
                className="text-center group"
              >
                <p className="text-xl font-bold text-[#f9fafb] group-hover:text-[#e5e7eb]">{stats.posts}</p>
                <p className="text-xs text-[#6b7280] mt-0.5">帖子</p>
              </button>
              <button
                onClick={() => router.push(`/users/${user.id}`)}
                className="text-center group"
              >
                <p className="text-xl font-bold text-[#f9fafb] group-hover:text-[#e5e7eb]">{stats.comments}</p>
                <p className="text-xs text-[#6b7280] mt-0.5">评论</p>
              </button>
              <button
                onClick={() => router.push('/leaderboard')}
                className="text-center group"
              >
                <p className="text-xl font-bold text-[#f9fafb] group-hover:text-[#e5e7eb]">{user.contribution_points || 0}</p>
                <p className="text-xs text-[#6b7280] mt-0.5">贡献点</p>
              </button>
              <button
                onClick={() => router.push('/rank')}
                className="text-center group"
              >
                <p className="text-xl font-bold text-[#f9fafb] group-hover:text-[#e5e7eb]">{experience}</p>
                <p className="text-xs text-[#6b7280] mt-0.5">经验值</p>
              </button>
            </div>
          </div>

          {/* Community Pulse */}
          <div className="lg-card rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-semibold text-[#f9fafb] flex items-center gap-2">
                <ActivityIcon size={16} />
                社区脉搏
              </h3>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => router.push('/online-users')}
                className="flex items-center gap-3 p-3 bg-[#0f1117] rounded-lg hover:bg-[#23272f] transition-colors"
              >
                <div className="relative">
                  <div className="w-8 h-8 bg-gray-900 rounded-full flex items-center justify-center">
                    <UsersIcon size={16} className="text-white" />
                  </div>
                  {onlineCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-green-600 rounded-full border-2 border-white" />
                  )}
                </div>
                <div>
                  <p className="text-lg font-bold text-[#f9fafb]">{onlineCount}</p>
                  <p className="text-xs text-[#6b7280]">当前在线</p>
                </div>
              </button>
              <button
                onClick={() => router.push('/announcements')}
                className="flex items-center gap-3 p-3 bg-[#0f1117] rounded-lg hover:bg-[#23272f] transition-colors"
              >
                <div className="w-8 h-8 bg-gray-900 rounded-full flex items-center justify-center">
                  <BellIcon size={16} className="text-white" />
                </div>
                <div>
                  <p className="text-lg font-bold text-[#f9fafb]">{announcements.length}</p>
                  <p className="text-xs text-[#6b7280]">最新公告</p>
                </div>
              </button>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="lg-card rounded-xl p-4">
            <h3 className="text-sm font-semibold text-[#f9fafb] mb-3">快捷功能</h3>
            <div className="grid grid-cols-3 gap-2">
              {quickActions.map((action) => (
                <button
                  key={action.id}
                  onClick={() => router.push(action.path)}
                  className="flex flex-col items-center gap-2 p-3 rounded-lg hover:bg-[#0f1117] transition-colors group"
                >
                  <div className="w-10 h-10 bg-[#0f1117] group-hover:bg-[#23272f] rounded-lg flex items-center justify-center text-[#9ca3af] transition-colors">
                    {action.icon}
                  </div>
                  <div className="text-center">
                    <p className="text-xs font-medium text-[#f9fafb]">{action.label}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Announcements */}
          {announcements.length > 0 && (
            <div className="lg-card rounded-xl p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-semibold text-[#f9fafb] flex items-center gap-2">
                  <BellIcon size={16} />
                  公告通知
                </h3>
                <button
                  onClick={() => router.push('/announcements')}
                  className="text-xs text-[#6b7280] hover:text-[#9ca3af] flex items-center gap-0.5 transition-colors"
                >
                  全部
                  <ChevronRightIcon size={12} />
                </button>
              </div>
              <div className="space-y-2">
                {announcements.map((ann) => (
                  <button
                    key={ann.id}
                    onClick={() => router.push(`/announcements/${ann.id}`)}
                    className="w-full flex items-center gap-3 p-3 rounded-lg hover:bg-[#0f1117] transition-colors text-left"
                  >
                    <div className="w-1.5 h-1.5 rounded-full bg-gray-900 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-[#f9fafb] truncate">{ann.title}</p>
                      <p className="text-xs text-[#6b7280] mt-0.5">
                        {new Date(ann.created_at).toLocaleDateString('zh-CN')}
                      </p>
                    </div>
                    <ChevronRightIcon size={14} className="text-[#6b7280] shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* More Navigation */}
          <div className="lg-card rounded-xl overflow-hidden">
            <div className="divide-y divide-[#23272f]">
              <button
                onClick={() => router.push('/fire-coins')}
                className="w-full flex items-center gap-3 px-4 py-3.5 hover:bg-[#0f1117] transition-colors"
              >
                <FlameIcon size={18} className="text-[#9ca3af]" />
                <span className="flex-1 text-sm text-[#f9fafb] text-left">火币管理</span>
                <ChevronRightIcon size={14} className="text-[#6b7280]" />
              </button>
              <button
                onClick={() => router.push('/creation-center')}
                className="w-full flex items-center gap-3 px-4 py-3.5 hover:bg-[#0f1117] transition-colors"
              >
                <EditIcon size={18} className="text-[#9ca3af]" />
                <span className="flex-1 text-sm text-[#f9fafb] text-left">创作中心</span>
                <ChevronRightIcon size={14} className="text-[#6b7280]" />
              </button>
              <button
                onClick={() => router.push('/entertainment-center')}
                className="w-full flex items-center gap-3 px-4 py-3.5 hover:bg-[#0f1117] transition-colors"
              >
                <StarIcon size={18} className="text-[#9ca3af]" />
                <span className="flex-1 text-sm text-[#f9fafb] text-left">娱乐中心</span>
                <ChevronRightIcon size={14} className="text-[#6b7280]" />
              </button>
              <button
                onClick={() => router.push('/music')}
                className="w-full flex items-center gap-3 px-4 py-3.5 hover:bg-[#0f1117] transition-colors"
              >
                <MusicIcon size={18} className="text-[#9ca3af]" />
                <span className="flex-1 text-sm text-[#f9fafb] text-left">音乐播放器</span>
                <ChevronRightIcon size={14} className="text-[#6b7280]" />
              </button>
              <button
                onClick={() => router.push('/video-accounts')}
                className="w-full flex items-center gap-3 px-4 py-3.5 hover:bg-[#0f1117] transition-colors"
              >
                <ZapIcon size={18} className="text-[#9ca3af]" />
                <span className="flex-1 text-sm text-[#f9fafb] text-left">短视频账号绑定</span>
                <ChevronRightIcon size={14} className="text-[#6b7280]" />
              </button>
            </div>
          </div>

          {/* Account Actions */}
          <div className="lg-card rounded-xl overflow-hidden">
            <button
              onClick={() => router.push('/settings')}
              className="w-full flex items-center gap-3 px-4 py-3.5 hover:bg-[#0f1117] transition-colors border-b border-[#23272f]"
            >
              <SettingsIcon size={18} className="text-[#9ca3af]" />
              <span className="flex-1 text-sm text-[#f9fafb] text-left">账号设置</span>
              <ChevronRightIcon size={14} className="text-[#6b7280]" />
            </button>
            <button
              onClick={handleLogout}
              className="w-full flex items-center gap-3 px-4 py-3.5 hover:bg-[#0f1117] transition-colors"
            >
              <ShieldIcon size={18} className="text-[#9ca3af]" />
              <span className="flex-1 text-sm text-[#9ca3af] text-left">退出登录</span>
            </button>
          </div>
        </div>
      </div>
    </ResponsiveLayout>
  );
}
