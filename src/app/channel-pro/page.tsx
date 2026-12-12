'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import { BlueVIcon, RedVIcon, YellowVIcon, GoldVIcon } from '@/components/CertVIcons';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import {
  SearchIcon,
  PlusIcon,
  UsersIcon,
  StarIcon,
  ChannelIcon,
  TrendingUpIcon,
  ClockIcon,
  ChevronRightIcon,
} from '@/components/icons';

// Cert Badge Component
function CertBadge({ certType, certText }: { certType?: string; certText?: string }) {
  if (!certType) return null;
  const icons: Record<string, React.ReactNode> = {
    blue: <BlueVIcon size={14} />,
    red: <RedVIcon size={14} />,
    yellow: <YellowVIcon size={14} />,
    gold: <GoldVIcon size={14} />
  };
  const typeNames: Record<string, string> = {
    blue: '蓝V', red: '红V', yellow: '黄V', gold: '金V'
  };
  const icon = icons[certType];
  const displayName = certText || typeNames[certType];
  if (!icon) return null;
  return (
    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-gray-900 text-white text-[10px] rounded-full" title={displayName}>
      {icon}
      {displayName}
    </span>
  );
}

interface Channel {
  id: number;
  name: string;
  description: string;
  logo_url: string | null;
  version: string;
  member_count: number;
  owner_name: string;
  cert_type?: string;
  cert_text?: string;
  is_joined: boolean;
  created_at: string;
}

type SortMode = 'popular' | 'latest' | 'joined';

export default function ChannelProPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [sortMode, setSortMode] = useState<SortMode>('popular');

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (userStr) setUser(JSON.parse(userStr));
  }, []);

  useEffect(() => {
    loadChannels(1);
  }, []);

  const loadChannels = async (pageNum: number, search?: string) => {
    try {
      const params = new URLSearchParams({
        page: pageNum.toString(),
        limit: '20',
        ...(user?.id && { userId: user.id }),
        ...(search && { search })
      });
      const response = await fetch(`/api/channel-pro?${params}`);
      const data = await response.json();
      if (data.success) {
        if (pageNum === 1) {
          setChannels(data.channels);
        } else {
          setChannels(prev => [...prev, ...data.channels]);
        }
        setTotal(data.total);
        setPage(pageNum);
        setHasMore(data.channels.length === 20);
      }
    } catch (error) {
      console.error('加载频道失败:', error);
    } finally {
      setLoading(false);
      setSearching(false);
    }
  };

  const handleSearch = useCallback(() => {
    setSearching(true);
    loadChannels(1, searchQuery);
  }, [searchQuery, user?.id]);

  const handleLoadMore = () => {
    if (hasMore && !loading) loadChannels(page + 1, searchQuery);
  };

  const handleChannelClick = (channelId: number) => {
    router.push(`/channel-pro/${channelId}`);
  };

  const handleCreateChannel = () => {
    if (!user) { alert('请先登录'); router.push('/login'); return; }
    router.push('/channel-pro/create');
  };

  const formatNumber = (num: number) => {
    if (num >= 10000) return `${(num / 10000).toFixed(1)}万`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}k`;
    return num.toString();
  };

  // Sort channels based on sortMode
  const sortedChannels = [...channels].sort((a, b) => {
    if (sortMode === 'popular') return b.member_count - a.member_count;
    if (sortMode === 'latest') return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    if (sortMode === 'joined') return (b.is_joined ? 1 : 0) - (a.is_joined ? 1 : 0);
    return 0;
  });

  const featuredChannels = channels.filter(c => c.version === 'pro_max' || c.cert_type).slice(0, 3);

  return (
    <ResponsiveLayout user={user} title="频道Pro" showRightPanel={false}>
    <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0">
      {/* Header */}
      <header className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-2xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ChannelIcon size={20} className="text-[#f9fafb]" />
              <h1 className="text-lg font-bold text-[#f9fafb]">频道</h1>
              {total > 0 && (
                <span className="text-xs text-[#6b7280] font-medium">{total}个频道</span>
              )}
            </div>
            <button
              onClick={handleCreateChannel}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-gray-900 text-white text-sm font-medium rounded-lg hover:bg-gray-800 transition-colors"
            >
              <PlusIcon size={14} />
              创建频道
            </button>
          </div>

          {/* Search */}
          <div className="mt-3 relative">
            <SearchIcon size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6b7280]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              placeholder="搜索频道名称..."
              className="w-full pl-10 pr-20 py-2.5 lg-input rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-gray-900/10 focus:border-[#2d323c] transition-all"
            />
            {searchQuery && (
              <button
                onClick={handleSearch}
                className="absolute right-2 top-1/2 -translate-y-1/2 px-3 py-1 bg-gray-900 text-white text-xs rounded-lg"
              >
                {searching ? '...' : '搜索'}
              </button>
            )}
          </div>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 py-4">
        {/* Featured Channels */}
        {!loading && featuredChannels.length > 0 && !searchQuery && (
          <div className="mb-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-[#f9fafb]">推荐频道</h2>
              <span className="text-xs text-[#6b7280]">精选</span>
            </div>
            <div className="flex gap-3 overflow-x-auto scrollbar-hide pb-1">
              {featuredChannels.map(channel => (
                <button
                  key={channel.id}
                  onClick={() => handleChannelClick(channel.id)}
                  className="flex-shrink-0 w-44 lg-card rounded-xl p-4 text-left hover:shadow-md hover:border-[#2d323c] transition-all"
                >
                  <div className="flex items-center gap-2.5 mb-3">
                    <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                      channel.version === 'pro_max'
                        ? 'bg-gray-900'
                        : 'bg-[#23272f]'
                    }`}>
                      {channel.logo_url ? (
                        <img src={channel.logo_url} alt="" className="w-full h-full rounded-xl object-cover" />
                      ) : (
                        <span className={`text-sm font-bold ${channel.version === 'pro_max' ? 'text-white' : 'text-[#9ca3af]'}`}>
                          {channel.name.charAt(0)}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-[#f9fafb] truncate">{channel.name}</h3>
                      <span className="text-[11px] text-[#6b7280]">{formatNumber(channel.member_count)} 成员</span>
                    </div>
                  </div>
                  <p className="text-xs text-[#9ca3af] line-clamp-2 leading-relaxed">{channel.description || '暂无简介'}</p>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Sort Tabs */}
        <div className="flex gap-1 bg-[#181b22] border border-[#2d323c] rounded-lg p-0.5 mb-4 w-fit">
          {([
            { key: 'popular' as SortMode, label: '热门', icon: TrendingUpIcon },
            { key: 'latest' as SortMode, label: '最新', icon: ClockIcon },
            { key: 'joined' as SortMode, label: '已加入', icon: UsersIcon },
          ]).map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              onClick={() => setSortMode(key)}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                sortMode === key ? 'bg-gray-900 text-white' : 'text-[#9ca3af] hover:text-[#e5e7eb]'
              }`}
            >
              <Icon size={12} />
              {label}
            </button>
          ))}
        </div>

        {/* Channel List */}
        {loading && channels.length === 0 ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="lg-card rounded-xl p-4 animate-pulse">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 bg-[#23272f] rounded-xl" />
                  <div className="flex-1">
                    <div className="h-4 bg-[#23272f] rounded w-1/3 mb-2" />
                    <div className="h-3 bg-[#0f1117] rounded w-2/3" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : sortedChannels.length === 0 ? (
          <div className="text-center py-20 bg-[#181b22] rounded-xl border border-[#23272f]">
            <div className="w-16 h-16 mx-auto mb-4 bg-[#0f1117] rounded-xl flex items-center justify-center">
              <ChannelIcon size={28} className="text-[#6b7280]" />
            </div>
            <p className="text-sm text-[#9ca3af] mb-1">
              {searchQuery ? '没有找到匹配的频道' : '暂无频道'}
            </p>
            <p className="text-xs text-[#6b7280] mb-4">
              {searchQuery ? '试试其他关键词' : '创建第一个频道，开始你的社区'}
            </p>
            {!searchQuery && (
              <button
                onClick={handleCreateChannel}
                className="px-5 py-2.5 bg-gray-900 text-white text-sm font-medium rounded-lg hover:bg-gray-800 transition-colors"
              >
                创建频道
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {sortedChannels.map((channel) => (
              <button
                key={channel.id}
                onClick={() => handleChannelClick(channel.id)}
                className="w-full lg-card rounded-xl p-4 text-left hover:shadow-md hover:border-[#2d323c] transition-all group"
              >
                <div className="flex items-start gap-3">
                  {/* Logo */}
                  <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 transition-transform group-hover:scale-105 ${
                    channel.version === 'pro_max'
                      ? 'bg-gray-900 ring-1 ring-gray-900 ring-offset-2'
                      : 'bg-[#23272f] border border-[#2d323c]'
                  }`}>
                    {channel.logo_url ? (
                      <img src={channel.logo_url} alt="" className="w-full h-full rounded-xl object-cover" />
                    ) : (
                      <span className={`text-lg font-bold ${channel.version === 'pro_max' ? 'text-white' : 'text-[#9ca3af]'}`}>
                        {channel.name.charAt(0)}
                      </span>
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      <h3 className="font-bold text-sm text-[#f9fafb] truncate">{channel.name}</h3>
                      {channel.version === 'pro_max' && (
                        <span className="flex items-center gap-0.5 px-1.5 py-0.5 bg-gray-900 text-white text-[10px] rounded-full font-medium">
                          <StarIcon size={9} className="text-yellow-400" />
                          PRO MAX
                        </span>
                      )}
                      <CertBadge certType={channel.cert_type} certText={channel.cert_text} />
                    </div>
                    <p className="text-xs text-[#9ca3af] line-clamp-2 mb-2 leading-relaxed">
                      {channel.description || '暂无简介'}
                    </p>
                    <div className="flex items-center gap-3 text-[11px] text-[#6b7280]">
                      <span className="flex items-center gap-1">
                        <UsersIcon size={11} />
                        {formatNumber(channel.member_count)} 成员
                      </span>
                      <span>{channel.owner_name}</span>
                    </div>
                  </div>

                  {/* Right side */}
                  <div className="flex-shrink-0 flex items-center">
                    {channel.is_joined ? (
                      <span className="px-2.5 py-1 bg-[#23272f] text-[#9ca3af] text-[11px] rounded-lg font-medium">
                        已加入
                      </span>
                    ) : (
                      <ChevronRightIcon size={16} className="text-[#6b7280] group-hover:text-[#9ca3af] transition-colors" />
                    )}
                  </div>
                </div>
              </button>
            ))}

            {/* Load More */}
            {hasMore && (
              <button
                onClick={handleLoadMore}
                disabled={loading}
                className="w-full py-3 text-[#9ca3af] text-sm bg-[#181b22] border border-[#23272f] rounded-xl hover:bg-[#0f1117] transition-colors"
              >
                {loading ? '加载中...' : '加载更多'}
              </button>
            )}
          </div>
        )}
      </div>

      <BottomNavigation />
    </div>
    </ResponsiveLayout>
  );
}
