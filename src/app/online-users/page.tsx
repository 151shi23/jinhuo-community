'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import LevelBadge from '@/components/level-badge';
import UserAvatar from '@/components/user-avatar';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  RefreshIcon,
  SearchIcon,
  XIcon,
  UsersIcon,
  ShieldIcon,
  ClockIcon,
  FilterIcon,
} from '@/components/icons';

interface OnlineUser {
  id: number;
  username: string;
  email: string;
  experience: number;
  avatar?: string | null;
  isAdmin?: boolean;
  lastActive: string;
}

type FilterType = 'all' | 'admin' | 'active';

function PulseDot() {
  return (
    <span className="relative flex h-2 w-2">
      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
      <span className="relative inline-flex rounded-full h-2 w-2 bg-green-600" />
    </span>
  );
}

export default function OnlineUsersPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [onlineUsers, setOnlineUsers] = useState<OnlineUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchMode, setSearchMode] = useState(false);
  const [filter, setFilter] = useState<FilterType>('all');
  const pageSize = 20;

  const fetchOnlineUsers = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    try {
      const response = await fetch('/api/online-users?withUsers=true');
      const data = await response.json();
      if (data.success) {
        setOnlineUsers(data.onlineUsers || []);
      }
    } catch (error) {
      console.error('获取在线用户失败:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    const guestMode = localStorage.getItem('guest_mode');
    if (!userStr && guestMode !== 'true') {
      router.push('/login');
      return;
    }
    if (userStr) {
      setUser(JSON.parse(userStr));
      const userData = JSON.parse(userStr);
      fetch('/api/online-users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: userData.id }),
      });
    }
    fetchOnlineUsers();
  }, [router, fetchOnlineUsers]);

  useEffect(() => {
    const interval = setInterval(() => {
      fetchOnlineUsers();
    }, 30000);
    return () => clearInterval(interval);
  }, [fetchOnlineUsers]);

  const formatLastActive = (timestamp: string) => {
    const diff = Date.now() - new Date(timestamp).getTime();
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return '刚刚';
    if (minutes < 60) return `${minutes}分钟前`;
    return '在线中';
  };

  // Filtered users
  const filteredUsers = useMemo(() => {
    let result = onlineUsers;

    // Search filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter(
        (u) =>
          u.username.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q)
      );
    }

    // Category filter
    if (filter === 'admin') {
      result = result.filter((u) => u.isAdmin);
    } else if (filter === 'active') {
      result = result.filter((u) => {
        const diff = Date.now() - new Date(u.lastActive).getTime();
        return diff < 60000; // active within 1 minute
      });
    }

    return result;
  }, [onlineUsers, searchQuery, filter]);

  // Stats
  const adminCount = onlineUsers.filter((u) => u.isAdmin).length;
  const activeCount = onlineUsers.filter((u) => {
    const diff = Date.now() - new Date(u.lastActive).getTime();
    return diff < 60000;
  }).length;

  // Pagination
  const totalPages = Math.ceil(filteredUsers.length / pageSize);
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = startIndex + pageSize;
  const currentUsers = filteredUsers.slice(startIndex, endIndex);

  const handleUserClick = (userId: number) => {
    router.push(`/users/${userId}`);
  };

  return (
    <ResponsiveLayout user={user} title="在线用户" showRightPanel={false}>
      <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0">
        {/* Header */}
        <header className="sticky top-0 z-40 lg-topbar">
          <div className="max-w-2xl mx-auto px-4 h-12 flex items-center justify-between">
            <button onClick={() => router.back()} className="text-[#9ca3af] hover:text-[#f9fafb] transition-colors">
              <ChevronLeftIcon size={20} />
            </button>
            <div className="flex items-center gap-2">
              <PulseDot />
              <h1 className="text-base font-semibold text-[#f9fafb]">
                在线 ({onlineUsers.length})
              </h1>
            </div>
            <button
              onClick={() => fetchOnlineUsers(true)}
              disabled={refreshing}
              className="p-2 text-[#6b7280] hover:text-[#9ca3af] hover:bg-[#0f1117] rounded-lg transition-colors"
            >
              <RefreshIcon size={18} className={refreshing ? 'animate-spin' : ''} />
            </button>
          </div>
        </header>

        <div className="max-w-2xl mx-auto px-4 py-4 space-y-4">
          {/* Stats Cards */}
          <div className="grid grid-cols-3 gap-3">
            <div className="lg-soft rounded-xl p-3 text-center">
              <div className="flex items-center justify-center gap-1.5 mb-1">
                <UsersIcon size={14} className="text-[#6b7280]" />
                <p className="text-xl font-bold text-[#f9fafb]">{onlineUsers.length}</p>
              </div>
              <p className="text-xs text-[#6b7280]">总在线</p>
            </div>
            <button
              onClick={() => setFilter(filter === 'active' ? 'all' : 'active')}
              className={`rounded-xl border p-3 text-center transition-colors ${
                filter === 'active'
                  ? 'bg-gray-900 border-gray-900'
                  : 'bg-[#181b22] border-[#23272f]'
              }`}
            >
              <div className="flex items-center justify-center gap-1.5 mb-1">
                <PulseDot />
                <p className={`text-xl font-bold ${filter === 'active' ? 'text-white' : 'text-[#f9fafb]'}`}>
                  {activeCount}
                </p>
              </div>
              <p className={`text-xs ${filter === 'active' ? 'text-[#6b7280]' : 'text-[#6b7280]'}`}>
                正在活跃
              </p>
            </button>
            <button
              onClick={() => setFilter(filter === 'admin' ? 'all' : 'admin')}
              className={`rounded-xl border p-3 text-center transition-colors ${
                filter === 'admin'
                  ? 'bg-gray-900 border-gray-900'
                  : 'bg-[#181b22] border-[#23272f]'
              }`}
            >
              <div className="flex items-center justify-center gap-1.5 mb-1">
                <ShieldIcon size={14} className={filter === 'admin' ? 'text-[#6b7280]' : 'text-[#6b7280]'} />
                <p className={`text-xl font-bold ${filter === 'admin' ? 'text-white' : 'text-[#f9fafb]'}`}>
                  {adminCount}
                </p>
              </div>
              <p className={`text-xs ${filter === 'admin' ? 'text-[#6b7280]' : 'text-[#6b7280]'}`}>
                管理员
              </p>
            </button>
          </div>

          {/* Search Bar */}
          <div className="relative">
            {searchMode ? (
              <div className="flex items-center gap-2">
                <div className="flex-1 relative">
                  <SearchIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6b7280]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setCurrentPage(1);
                    }}
                    placeholder="搜索用户名或邮箱..."
                    className="w-full pl-9 pr-8 py-2.5 text-sm bg-[#181b22] border border-[#2d323c] rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-900 focus:border-transparent"
                    autoFocus
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery('')}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6b7280] hover:text-[#9ca3af]"
                    >
                      <XIcon size={14} />
                    </button>
                  )}
                </div>
                <button
                  onClick={() => {
                    setSearchMode(false);
                    setSearchQuery('');
                  }}
                  className="px-3 py-2.5 text-sm text-[#9ca3af] hover:text-[#f9fafb]"
                >
                  取消
                </button>
              </div>
            ) : (
              <button
                onClick={() => setSearchMode(true)}
                className="w-full flex items-center gap-2 px-3 py-2.5 bg-[#181b22] border border-[#23272f] rounded-lg text-sm text-[#6b7280] hover:border-[#2d323c] transition-colors"
              >
                <SearchIcon size={16} />
                <span>搜索用户...</span>
              </button>
            )}
          </div>

          {/* Active Filter Indicator */}
          {(filter !== 'all' || searchQuery) && (
            <div className="flex items-center gap-2 text-xs text-[#9ca3af]">
              <FilterIcon size={12} />
              <span>
                筛选结果: {filteredUsers.length} 人
              </span>
              {(filter !== 'all' || searchQuery) && (
                <button
                  onClick={() => {
                    setFilter('all');
                    setSearchQuery('');
                  }}
                  className="text-[#6b7280] hover:text-[#9ca3af] underline"
                >
                  清除筛选
                </button>
              )}
            </div>
          )}

          {/* User List */}
          {loading ? (
            <div className="flex justify-center py-12">
              <div className="w-8 h-8 border-2 border-[#2d323c] border-t-gray-900 rounded-full animate-spin" />
            </div>
          ) : currentUsers.length === 0 ? (
            <div className="lg-card rounded-xl p-10 text-center">
              <div className="w-12 h-12 mx-auto mb-3 bg-[#0f1117] rounded-xl flex items-center justify-center">
                <UsersIcon size={24} className="text-[#6b7280]" />
              </div>
              <p className="text-sm text-[#9ca3af]">
                {searchQuery || filter !== 'all' ? '没有匹配的用户' : '暂无在线用户'}
              </p>
            </div>
          ) : (
            <div className="lg-card rounded-xl overflow-hidden">
              {currentUsers.map((u, index) => (
                <div
                  key={u.id}
                  className={`px-4 py-3 flex items-center gap-3 hover:bg-[#0f1117] transition-colors cursor-pointer ${
                    index !== currentUsers.length - 1 ? 'border-b border-[#23272f]' : ''
                  }`}
                  onClick={() => handleUserClick(u.id)}
                >
                  <div className="relative">
                    <UserAvatar userId={u.id} name={u.username} size="medium" />
                    <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-green-600 rounded-full border-2 border-white" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-medium text-[#f9fafb] truncate">
                        {u.username}
                      </span>
                      {u.isAdmin && (
                        <span className="text-[10px] px-1.5 py-0.5 bg-gray-900 text-white rounded font-medium">
                          管理员
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <LevelBadge points={u.experience} size="small" />
                      <span className="text-xs text-[#6b7280] flex items-center gap-1">
                        <ClockIcon size={10} />
                        {formatLastActive(u.lastActive)}
                      </span>
                    </div>
                  </div>
                  <ChevronRightIcon size={14} className="text-[#6b7280] shrink-0" />
                </div>
              ))}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-3">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="px-3 py-1.5 text-sm font-medium text-[#9ca3af] bg-[#181b22] border border-[#2d323c] rounded-lg disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#0f1117] transition-colors"
              >
                上一页
              </button>
              <div className="flex items-center gap-1">
                {Array.from({ length: Math.min(totalPages, 5) }, (_, i) => {
                  let page: number;
                  if (totalPages <= 5) {
                    page = i + 1;
                  } else if (currentPage <= 3) {
                    page = i + 1;
                  } else if (currentPage >= totalPages - 2) {
                    page = totalPages - 4 + i;
                  } else {
                    page = currentPage - 2 + i;
                  }
                  return (
                    <button
                      key={page}
                      onClick={() => setCurrentPage(page)}
                      className={`w-8 h-8 text-sm rounded-lg transition-colors ${
                        currentPage === page
                          ? 'bg-gray-900 text-white font-medium'
                          : 'text-[#9ca3af] hover:bg-[#23272f]'
                      }`}
                    >
                      {page}
                    </button>
                  );
                })}
              </div>
              <button
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="px-3 py-1.5 text-sm font-medium text-[#9ca3af] bg-[#181b22] border border-[#2d323c] rounded-lg disabled:opacity-40 disabled:cursor-not-allowed hover:bg-[#0f1117] transition-colors"
              >
                下一页
              </button>
            </div>
          )}

          {/* Footer Stats */}
          {!loading && filteredUsers.length > 0 && (
            <p className="text-center text-xs text-[#6b7280]">
              显示第 {startIndex + 1}-{Math.min(endIndex, filteredUsers.length)} 位，共 {filteredUsers.length} 位
              {filteredUsers.length !== onlineUsers.length && ` (总计 ${onlineUsers.length} 位在线)`}
            </p>
          )}
        </div>
      </div>
    </ResponsiveLayout>
  );
}
