'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import UserAvatar from '@/components/user-avatar';
import { PostSkeletonList } from '@/components/post-skeleton';
import AdBanner from '@/components/AdBanner';
import {
  SearchIcon,
  FilterIcon,
  RefreshIcon,
  XIcon,
  FlameIcon,
} from '@/components/icons';
import AnnouncementPopup from '@/components/AnnouncementPopup';
import { useZhongkaoTheme } from '@/hooks/use-zhongkao-theme';
import { ZhongkaoDesktopCountdown } from '@/components/zhongkao/ZhongkaoTheme';

// Category type
interface Category {
  id: number | null;
  name: string;
  icon: string;
}

interface Post {
  id: number;
  userId: number;
  title: string;
  content: string;
  author: string;
  authorUsername?: string;
  authorAvatar?: string | null;
  authorEmail: string;
  experience: number;
  category: string;
  createdAt: string;
  likes: number;
  comments: number;
  image?: string;
  isMascot?: boolean;
  isAdmin?: boolean;
  isTechSupport?: boolean;
  isFeatured?: boolean;
  isPinned?: boolean;
  isLiked?: boolean;
  channelId?: number;
  channelName?: string;
}

interface DesktopHomeProps {
  user?: any;
  isGuest?: boolean;
}

// 版块数据
const boardSections = [
  { id: 1, name: '交流讨论', icon: '💬', color: 'bg-[rgba(200,155,92,0.12)]', desc: '分享想法，交流心得' },
  { id: 2, name: '资源分享', icon: '📦', color: 'bg-[rgba(106,170,144,0.12)]', desc: '优质资源，共同学习' },
  { id: 3, name: '问题求助', icon: '❓', color: 'bg-[rgba(200,128,90,0.12)]', desc: '遇到问题，寻求帮助' },
  { id: 4, name: '技术教程', icon: '📐', color: 'bg-[rgba(122,184,130,0.12)]', desc: '技术分享，教程发布' },
  { id: 5, name: '娱乐休闲', icon: '🎮', color: 'bg-[rgba(200,92,74,0.12)]', desc: '轻松一刻，娱乐天地' },
  { id: 6, name: '活动专区', icon: '⭐', color: 'bg-[rgba(212,168,74,0.12)]', desc: '社区活动，精彩不断' },
];

const categories: Category[] = [
  { id: null, name: '全部', icon: '📋' },
  { id: 1, name: '模组', icon: '🎮' },
  { id: 2, name: '技术', icon: '💻' },
  { id: 3, name: '资源', icon: '📦' },
  { id: 4, name: '闲聊', icon: '💬' },
  { id: 5, name: '杂谈', icon: '📝' },
  { id: 6, name: '剪辑', icon: '🎬' },
  { id: 7, name: '建模', icon: '🎨' },
  { id: 8, name: '建筑', icon: '🏗️' },
  { id: 9, name: '指令', icon: '⚡' },
  { id: 10, name: '求助', icon: '🆘' },
];

export default function DesktopHome({ user, isGuest = false }: DesktopHomeProps) {
  const router = useRouter();
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [likedPosts, setLikedPosts] = useState<Set<number>>(new Set());
  const [likingId, setLikingId] = useState<number | null>(null);
  const [pageLoaded, setPageLoaded] = useState(false);
  const [contentTab, setContentTab] = useState<'latest' | 'hot' | 'featured'>('latest');
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [adminOnly, setAdminOnly] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Post[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchMode, setSearchMode] = useState(false);

  // Load posts
  const loadPosts = useCallback(async () => {
    try {
      const params = new URLSearchParams({ limit: '20' });
      if (selectedCategory) params.append('categoryId', selectedCategory.toString());
      if (adminOnly) params.append('adminOnly', 'true');

      const endpoint = contentTab === 'latest'
        ? `/api/posts/list?${params.toString()}`
        : `/api/posts/featured?${params.toString()}`;

      const response = await fetch(endpoint);
      const data = await response.json();
      if (data.success) {
        setPosts(data.posts);
      }
    } catch (error) {
      console.error('加载帖子失败:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedCategory, adminOnly, contentTab]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadPosts();
  }, [loadPosts]);

  // Load liked posts
  const loadLikedPosts = useCallback(async () => {
    if (!user) return;
    try {
      const response = await fetch('/api/posts/liked', {
        headers: { 'Authorization': `Bearer ${user.id}` },
      });
      const data = await response.json();
      if (data.success) {
        setLikedPosts(new Set(data.posts.map((p: any) => p.id)));
      }
    } catch (error) {
      console.error('加载点赞失败:', error);
    }
  }, [user]);

  // Search
  const handleSearch = async () => {
    const query = searchQuery.trim();
    if (!query) { setSearchResults([]); return; }
    setIsSearching(true);
    try {
      const params = new URLSearchParams({ limit: '20', search: query });
      const response = await fetch(`/api/posts/list?${params.toString()}`);
      const data = await response.json();
      if (data.success) setSearchResults(data.posts || []);
    } catch (error) {
      console.error('搜索失败:', error);
    } finally {
      setIsSearching(false);
    }
  };

  // Like handler
  const handleLike = async (postId: number, event: React.MouseEvent) => {
    event.stopPropagation();
    if (!user || isGuest) { localStorage.removeItem('guest_mode'); router.push('/login'); return; }
    if (likingId === postId) return;

    setLikingId(postId);
    try {
      const response = await fetch(`/api/posts/${postId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'like', userId: user.id }),
      });
      if (response.ok) {
        const isLiked = likedPosts.has(postId);
        const newLikedPosts = new Set(likedPosts);
        if (isLiked) newLikedPosts.delete(postId);
        else newLikedPosts.add(postId);
        setLikedPosts(newLikedPosts);
        setPosts(posts.map(post =>
          post.id === postId
            ? { ...post, likes: isLiked ? post.likes - 1 : post.likes + 1, isLiked: !isLiked }
            : post
        ));
      }
    } catch (error) {
      console.error('点赞失败:', error);
    } finally {
      setLikingId(null);
    }
  };

  // Effects
  useEffect(() => { loadPosts(); }, [selectedCategory, adminOnly, contentTab]);
  useEffect(() => {
    loadPosts();
    setTimeout(() => { loadLikedPosts(); setPageLoaded(true); }, 100);
  }, []);

  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);
    if (minutes < 1) return '刚刚';
    if (minutes < 60) return `${minutes}分钟前`;
    if (hours < 24) return `${hours}小时前`;
    if (days < 7) return `${days}天前`;
    return date.toLocaleDateString('zh-CN');
  };

  const displayPosts = searchMode ? searchResults : posts;

  const zhongkao = useZhongkaoTheme();

  // 获取帖子作者首字母颜色
  const getAvatarColor = (name: string) => {
    const colors = ['#6aaa90', '#c89b5c', '#c8805a', '#7ab882', '#c85c4a'];
    const idx = name.charCodeAt(0) % colors.length;
    return colors[idx];
  };

  return (
    <div className="space-y-6">
      {/* Announcement Popup */}
      <AnnouncementPopup />

      {/* 中考主题倒计时卡片 */}
      {zhongkao.isActive && (
        <ZhongkaoDesktopCountdown
          days={zhongkao.daysUntilExam}
          hours={zhongkao.hoursUntilExam}
          minutes={zhongkao.minutesUntilExam}
          isInProgress={zhongkao.isExamInProgress}
          isPost={zhongkao.isPostExam}
        />
      )}

      {/* Hero Banner */}
      <div className="relative rounded-[14px] overflow-hidden h-[180px] bg-[#141210] border border-[#1e1c18]">
        {/* Background gradient */}
        <div 
          className="absolute inset-0"
          style={{
            background: `
              radial-gradient(ellipse at 75% 50%, rgba(200,155,92,0.07) 0%, transparent 55%),
              radial-gradient(ellipse at 40% 70%, rgba(180,130,60,0.04) 0%, transparent 45%),
              linear-gradient(135deg, #141210 0%, #16130f 100%)
            `
          }}
        />
        {/* Decorative figures */}
        <div className="absolute right-[60px] bottom-5 flex gap-2 items-end opacity-[0.12]">
          <div className="w-4 h-[38px] bg-[#c89b5c] rounded-t-full rounded-b-sm" />
          <div className="w-[18px] h-[46px] bg-[#c89b5c] rounded-t-full rounded-b-sm" />
          <div className="w-3.5 h-[34px] bg-[#c89b5c] rounded-t-full rounded-b-sm" />
          <div className="w-5 h-[50px] bg-[#c89b5c] rounded-t-full rounded-b-sm" />
          <div className="w-[15px] h-[36px] bg-[#c89b5c] rounded-t-full rounded-b-sm" />
        </div>
        {/* Decorative bubbles */}
        <div className="absolute right-10 top-5 opacity-[0.08]">
          <div className="absolute top-0 right-0 w-14 h-[22px] bg-[#c89b5c] rounded-[10px]" />
          <div className="absolute -top-2 right-[65px] w-[46px] h-[18px] bg-[#c89b5c] rounded-[9px]" />
          <div className="absolute top-3.5 right-[115px] w-10 h-4 bg-[#c89b5c] rounded-lg" />
        </div>
        {/* Content */}
        <div className="relative z-10 px-9 py-8 h-full flex flex-col justify-center">
          <h1 className="font-serif text-[28px] font-medium text-[#e0dcd4] tracking-wider mb-2">
            连接 · 分享 · 成长
          </h1>
          <p className="text-[12.5px] text-[#504a42] font-light mb-4 tracking-wide">
            在这里与志同道合的朋友交流想法，发现更大的世界
          </p>
          <button 
            onClick={() => router.push('/publish')}
            className="inline-flex w-fit px-5 py-1.5 rounded-lg border border-[rgba(200,155,92,0.5)] bg-[rgba(200,155,92,0.08)] backdrop-blur-md text-[#e8c496] text-xs shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_4px_16px_rgba(0,0,0,0.3)] hover:bg-[rgba(200,155,92,0.18)] hover:text-[#fff] transition-all duration-300"
          >
            立即参与
          </button>
        </div>
        {/* Dots */}
        <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5 z-10">
          <span className="w-4 h-[5px] rounded-sm bg-[#c89b5c]" />
          <span className="w-[5px] h-[5px] rounded-full bg-[#2a2622]" />
          <span className="w-[5px] h-[5px] rounded-full bg-[#2a2622]" />
          <span className="w-[5px] h-[5px] rounded-full bg-[#2a2622]" />
          <span className="w-[5px] h-[5px] rounded-full bg-[#2a2622]" />
        </div>
      </div>

      {/* 推荐版块 */}
      <div className="flex items-center justify-between mb-3">
        <span className="text-sm font-medium text-[#e0dcd4]">推荐版块</span>
        <button 
          onClick={() => router.push('/categories')}
          className="text-[11.5px] text-[#c89b5c] hover:opacity-80 transition-opacity"
        >
          查看全部版块
        </button>
      </div>
      <div className="grid grid-cols-3 gap-2.5 mb-6">
        {boardSections.map((board) => (
          <div
            key={board.id}
            onClick={() => router.push(`/categories?id=${board.id}`)}
            className="bg-[#141210] border border-[#252218] rounded-[11px] p-3.5 cursor-pointer hover:border-[rgba(200,155,92,0.18)] hover:bg-[#1a1816] hover:-translate-y-0.5 transition-all duration-200"
          >
            <div className="flex items-center gap-2 mb-1.5">
              <div className={`w-[30px] h-[30px] rounded-lg flex items-center justify-center text-sm ${board.color}`}>
                {board.icon}
              </div>
              <span className="text-[13px] font-medium text-[#e0dcd4]">{board.name}</span>
            </div>
            <div className="text-[11px] text-[#504a42] leading-relaxed">{board.desc}</div>
          </div>
        ))}
      </div>

      {/* Search Bar (when active) */}
      {searchMode && (
        <div className="flex items-center gap-3">
          <div className="flex-1 relative">
            <SearchIcon size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#504a42]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
              placeholder="搜索帖子..."
              className="lg-input w-full pl-9 pr-9 py-2 text-xs text-[#e0dcd4] placeholder:text-[#504a42] focus:outline-none focus:border-[rgba(200,155,92,0.3)]"
              autoFocus
            />
            {searchQuery && (
              <button
                onClick={() => { setSearchQuery(''); setSearchResults([]); }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#504a42] hover:text-[#e0dcd4]"
              >
                <XIcon size={12} />
              </button>
            )}
          </div>
          <button
            onClick={handleSearch}
            disabled={isSearching || !searchQuery.trim()}
            className="lg-accent px-4 py-2 text-xs"
          >
            {isSearching ? '搜索中...' : '搜索'}
          </button>
          <button
            onClick={() => { setSearchMode(false); setSearchQuery(''); setSearchResults([]); }}
            className="px-3 py-2 text-xs text-[#8a8278] hover:text-[#e0dcd4] transition-colors"
          >
            取消
          </button>
        </div>
      )}

      {/* Tabs */}
      <div className="flex items-center border-b border-[#1e1c18]">
        {[
          { key: 'latest' as const, label: '最新帖子' },
          { key: 'hot' as const, label: '热门帖子' },
          { key: 'featured' as const, label: '精华帖子' },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setContentTab(tab.key)}
            className={`px-4 py-2.5 text-[13px] border-b-2 -mb-px transition-all whitespace-nowrap ${
              contentTab === tab.key
                ? 'text-[#c89b5c] border-[#c89b5c] font-medium'
                : 'text-[#8a8278] border-transparent hover:text-[#e0dcd4]'
            }`}
          >
            {tab.label}
          </button>
        ))}
        <div className="flex gap-1.5 ml-auto">
          <button
            onClick={() => setShowFilters(!showFilters)}
            className="lg-btn px-2.5 py-1.5 text-[11px]"
          >
            全部版块
            <svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" className="opacity-50">
              <path d="M3 4.5L6 7.5L9 4.5"/>
            </svg>
          </button>
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="lg-btn px-2.5 py-1.5 text-[11px]"
          >
            <RefreshIcon size={10} className={refreshing ? 'animate-spin' : ''} />
            刷新
          </button>
        </div>
      </div>

      {/* Category Filter Bar */}
      {showFilters && (
        <div className="lg-card p-4 space-y-3 animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="flex flex-wrap gap-2">
            {categories.map((cat) => (
              <button
                key={cat.id ?? 'all'}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  selectedCategory === cat.id
                    ? 'bg-[#c89b5c] text-[#080706]'
                    : 'lg-pill text-[#8a8278]'
                }`}
              >
                {cat.icon} {cat.name}
              </button>
            ))}
          </div>
          <label className="flex items-center justify-between py-1">
            <span className="text-xs text-[#8a8278]">仅管理员帖子</span>
            <button
              onClick={() => setAdminOnly(!adminOnly)}
              className={`relative w-9 h-5 rounded-full transition-colors ${
                adminOnly ? 'bg-[#c89b5c]' : 'bg-[#1e1c18]'
              }`}
            >
              <span
                className={`absolute top-0.5 w-4 h-4 bg-[#181b22] rounded-full shadow-sm transition-transform ${
                  adminOnly ? 'translate-x-4' : 'translate-x-0.5'
                }`}
              />
            </button>
          </label>
        </div>
      )}

      {/* Ad Banner */}
      <AdBanner slotId="home_top" type="banner" className="rounded-xl overflow-hidden" />

      {/* Post List */}
      {loading ? (
        <PostSkeletonList count={4} mode="list" />
      ) : displayPosts.length === 0 ? (
        <div className="text-center py-16 lg-card rounded-xl">
          <div className="w-14 h-14 mx-auto mb-4 bg-[#080706] rounded-xl flex items-center justify-center">
            <FlameIcon size={22} className="text-[#504a42]" />
          </div>
          <p className="text-[#8a8278] mb-2 text-sm">{searchMode ? '未找到相关帖子' : '暂无内容'}</p>
          <p className="text-xs text-[#504a42] mb-4">
            {searchMode ? '换个关键词试试' : '成为第一个发帖的人吧'}
          </p>
          {!searchMode && (
            <button
              onClick={() => router.push('/publish')}
              className="lg-accent px-5 py-2 text-xs"
            >
              发布帖子
            </button>
          )}
        </div>
      ) : (
        <div className="flex flex-col">
          {displayPosts.map((post, index) => (
            <React.Fragment key={post.id}>
            <div
              onClick={() => router.push(`/posts/${post.id}`)}
              className="flex gap-3 py-4 border-b border-[#252218] cursor-pointer hover:bg-[rgba(255,255,255,0.006)] transition-colors last:border-b-0"
              style={{
                opacity: pageLoaded ? 1 : 0,
                transform: pageLoaded ? 'translateY(0)' : 'translateY(12px)',
                transition: `all 0.4s cubic-bezier(0.16, 1, 0.3, 1) ${0.05 + index * 0.03}s`,
              }}
            >
              {/* Avatar */}
              <UserAvatar
                userId={post.userId}
                username={post.authorUsername || post.author}
                className="w-[34px] h-[34px] text-xs flex-shrink-0"
              />

              {/* Content */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 mb-1">
                  {post.isPinned && (
                    <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[rgba(200,92,74,0.12)] text-[#c85c4a]">
                      置顶
                    </span>
                  )}
                  <span className="text-[13.5px] font-medium text-[#e0dcd4] truncate">
                    {post.title}
                  </span>
                </div>
                <div className="text-xs text-[#504a42] mb-1.5 line-clamp-1 leading-relaxed">
                  {post.content?.replace(/<[^>]*>/g, '').slice(0, 100)}
                </div>
                <div className="flex items-center text-[11.5px] text-[#38342e]">
                  <span className="text-[#8a8278]">{post.author || post.authorUsername}</span>
                  <span className="mx-1.5 opacity-30">·</span>
                  <span>{formatTime(post.createdAt)}</span>
                </div>
              </div>

              {/* Stats */}
              <div className="flex items-center gap-3 flex-shrink-0 pt-0.5">
                <span className="flex items-center gap-1 text-[11.5px] text-[#38342e] font-mono font-light">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                    <circle cx="12" cy="12" r="3"/>
                  </svg>
                  {post.likes || 0}
                </span>
                <span className="flex items-center gap-1 text-[11.5px] text-[#38342e] font-mono font-light">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                    <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/>
                  </svg>
                  {post.comments || 0}
                </span>
                <span className="bg-[#141210] border border-[#1e1c18] px-2 py-0.5 rounded text-[10.5px] text-[#504a42]">
                  {post.category}
                </span>
              </div>
            </div>
            {index === 2 && (
              <AdBanner slotId="home_feed" variant="feed" showFallback={false} className="border-b border-[#252218]" />
            )}
            </React.Fragment>
          ))}
        </div>
      )}

      {/* Load More */}
      {displayPosts.length > 0 && (
        <div className="text-center py-4">
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="text-[12.5px] text-[#c89b5c] hover:opacity-80 transition-opacity"
          >
            {refreshing ? '加载中...' : '加载更多帖子'}
          </button>
        </div>
      )}
    </div>
  );
}
