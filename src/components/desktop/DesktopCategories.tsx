'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import PostCard from '@/components/post-card';
import OnlineUsers from '@/components/OnlineUsers';
import {
  SearchIcon,
  RefreshIcon,
  XIcon,
  BookOpenIcon,
  FlameIcon,
  ChannelIcon,
} from '@/components/icons';
import AdBanner from '@/components/AdBanner';
import { ListSkeleton } from '@/components/loading';

// 内联 Compass 图标
function CompassIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <circle cx="12" cy="12" r="10"/>
      <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>
    </svg>
  );
}

interface Channel {
  id: number;
  name: string;
  description: string;
  icon: React.ReactNode;
  postCount: number;
}

interface Post {
  id: number;
  userId: number;
  title: string;
  content: string;
  author: string;
  authorUsername?: string;
  authorEmail: string;
  experience: number;
  category: string;
  createdAt: string;
  likes: number;
  comments: number;
  image?: string;
  isMascot?: boolean;
  isAdmin?: boolean;
  isFeatured?: boolean;
  isLiked?: boolean;
  channelId?: number;
  channelName?: string;
}

interface DesktopCategoriesProps {
  user?: any;
  channels: Channel[];
  posts: Post[];
  featuredPosts: Post[];
  selectedChannel: Channel | null;
  onChannelSelect: (channel: Channel) => void;
  onChannelBack: () => void;
  searchMode: boolean;
  searchQuery: string;
  onSearchQueryChange: (q: string) => void;
  onSearch: () => void;
  onToggleSearch: () => void;
  onRefresh: () => void;
  loading: boolean;
  refreshing: boolean;
  likedPosts: Set<number>;
  onLike: (id: number) => void;
  likingId: number | null;
  formatTime: (date: string) => string;
}

export default function DesktopCategories({
  user,
  channels,
  posts,
  featuredPosts,
  selectedChannel,
  onChannelSelect,
  onChannelBack,
  searchMode,
  searchQuery,
  onSearchQueryChange,
  onSearch,
  onToggleSearch,
  onRefresh,
  loading,
  refreshing,
  likedPosts,
  onLike,
  likingId,
  formatTime,
}: DesktopCategoriesProps) {
  const router = useRouter();

  return (
    <div className="flex gap-6">
      {/* 左侧：频道导航 */}
      <aside className="w-[220px] flex-shrink-0">
        <div className="sticky top-20 space-y-1">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-semibold text-[#6b7280] uppercase tracking-wider">版块</span>
          </div>

          {/* 全部帖子 */}
          <button
            onClick={onChannelBack}
            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left transition-colors ${
              !selectedChannel ? 'bg-[#181b22] text-white' : 'text-[#9ca3af] hover:bg-[#1a1f2b]'
            }`}
          >
            <CompassIcon size={16} />
            <span className="text-sm font-medium">全部帖子</span>
          </button>

          {channels.map((channel) => (
            <button
              key={channel.id}
              onClick={() => onChannelSelect(channel)}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left transition-colors ${
                selectedChannel?.id === channel.id ? 'bg-[#181b22] text-white' : 'text-[#9ca3af] hover:bg-[#1a1f2b]'
              }`}
            >
              <span className="text-base">{channel.icon}</span>
              <span className="text-sm font-medium truncate">{channel.name}</span>
              {channel.postCount > 0 && (
                <span className={`ml-auto text-xs ${selectedChannel?.id === channel.id ? 'text-[#9ca3af]' : 'text-[#6b7280]'}`}>
                  {channel.postCount}
                </span>
              )}
            </button>
          ))}

          {/* 快捷入口 */}
          <div className="pt-4 mt-4 border-t border-[#23272f]">
            <span className="text-xs font-semibold text-[#6b7280] uppercase tracking-wider mb-3 block">快捷入口</span>
            <button
              onClick={() => router.push('/channels')}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-[#9ca3af] hover:bg-[#1a1f2b] transition-colors"
            >
              <ChannelIcon size={16} />
              <span className="text-sm">频道</span>
            </button>
            <button
              onClick={() => router.push('/novels')}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-[#9ca3af] hover:bg-[#1a1f2b] transition-colors"
            >
              <BookOpenIcon size={16} />
              <span className="text-sm">小说</span>
            </button>
            <button
              onClick={() => router.push('/leaderboard')}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-left text-[#9ca3af] hover:bg-[#1a1f2b] transition-colors"
            >
              <FlameIcon size={16} />
              <span className="text-sm">排行榜</span>
            </button>
          </div>

          {/* 在线用户 */}
          <div className="pt-4 mt-4 border-t border-[#23272f]">
            <OnlineUsers userId={user?.id} />
          </div>
        </div>
      </aside>

      {/* 右侧：内容区域 */}
      <div className="flex-1 min-w-0">
        {/* 分类页顶部广告 */}
        <div className="mb-4">
          <AdBanner slotId="categories_top" type="banner" className="rounded-xl overflow-hidden" />
        </div>

        {/* 搜索栏 */}
        <div className="mb-5">
          <div className="relative">
            <SearchIcon size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6b7280]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && onSearch()}
              placeholder="搜索帖子..."
              className="lg-input w-full pl-10 pr-10 py-2.5 text-sm"
            />
            {searchQuery && (
              <button
                onClick={() => { onSearchQueryChange(''); }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6b7280] hover:text-[#9ca3af]"
              >
                <XIcon size={14} />
              </button>
            )}
          </div>
        </div>

        {/* 精选帖子（未选频道时显示） */}
        {!selectedChannel && featuredPosts.length > 0 && (
          <div className="mb-6">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-[#f9fafb]">精选推荐</h2>
              <button
                onClick={onRefresh}
                disabled={refreshing}
                className="p-1.5 rounded-lg text-[#6b7280] hover:text-[#9ca3af] hover:bg-[#1a1f2b] transition-colors"
              >
                <RefreshIcon size={14} className={refreshing ? 'animate-spin' : ''} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {featuredPosts.slice(0, 4).map((post) => (
                <button
                  key={post.id}
                  onClick={() => router.push(`/posts/${post.id}`)}
                  className="lg-card lg-hover rounded-xl p-4 text-left group"
                >
                  <h3 className="text-sm font-medium text-[#f9fafb] line-clamp-2 mb-2 group-hover:text-[#f59e0b]">{post.title}</h3>
                  <div className="flex items-center gap-2 text-xs text-[#6b7280]">
                    <span>{post.author}</span>
                    <span>·</span>
                    <span>{formatTime(post.createdAt)}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 帖子列表 */}
        <div className="space-y-3">
          {/* 工具栏 */}
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#f9fafb]">
              {selectedChannel ? selectedChannel.name : '最新帖子'}
            </h2>
            {selectedChannel && (
              <button
                onClick={onChannelBack}
                className="text-xs text-[#6b7280] hover:text-[#9ca3af]"
              >
                ← 返回全部
              </button>
            )}
          </div>

          {loading ? (
            <ListSkeleton count={5} />
          ) : posts.length === 0 ? (
            <div className="text-center py-16">
              <div className="text-4xl mb-3">📝</div>
              <p className="text-sm text-[#6b7280]">暂无帖子</p>
            </div>
          ) : (
            posts.map((post) => (
              <div
                key={post.id}
                onClick={() => router.push(`/posts/${post.id}`)}
                className="cursor-pointer"
              >
                <PostCard
                  post={post}
                  mode="list"
                  isLiked={likedPosts.has(post.id)}
                  onLike={() => onLike(post.id)}
                  isLiking={likingId === post.id}
                  formatTime={formatTime}
                  getCategoryColor={() => 'bg-[#23272f] text-[#9ca3af]'}
                />
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
