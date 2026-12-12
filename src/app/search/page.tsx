'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import AdBanner from '@/components/AdBanner';
import PostCard from '@/components/post-card';
import { PostSkeletonList } from '@/components/post-skeleton';
import LevelBadge from '@/components/level-badge';
import UserAvatar from '@/components/user-avatar';
import PullToRefresh from '@/components/PullToRefresh';
import { 
  SearchIcon, 
  XIcon, 
  HeartIcon,
  MessageCircleIcon,
  FlameIcon,
  ClockIcon,
  ChevronRightIcon,
  StarIcon,
  GiftIcon,
  UsersIcon,
  TrophyIcon,
  ZapIcon,
  TrendingUpIcon,
} from '@/components/icons';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import DesktopSearch from '@/components/desktop/DesktopSearch';
import { useIsDesktop } from '@/hooks/use-device';

// 图标组件
function CalendarIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className={className}>
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/>
      <line x1="16" y1="2" x2="16" y2="6"/>
      <line x1="8" y1="2" x2="8" y2="6"/>
      <line x1="3" y1="10" x2="21" y2="10"/>
    </svg>
  );
}

function BellIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className={className}>
      <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
      <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
    </svg>
  );
}

function AwardIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className={className}>
      <circle cx="12" cy="8" r="7"/>
      <polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/>
    </svg>
  );
}

function CompassIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className={className}>
      <circle cx="12" cy="12" r="10"/>
      <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>
    </svg>
  );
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
  isTechSupport?: boolean;
  isFeatured?: boolean;
  isPinned?: boolean;
  isLiked?: boolean;
  matchType?: 'title' | 'content' | 'user';
}

interface MatchedUser {
  id: number;
  username: string;
  email: string;
  experience: number;
  isAdmin?: boolean;
  isMascot?: boolean;
  isTechSupport?: boolean;
}

interface HotKeyword {
  keyword: string;
  count: number;
}

interface Activity {
  id: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  gradient: string;
  badge?: string;
  path?: string;
}

interface KLPBBSPost {
  tid: string;
  title: string;
  link: string;
  description: string;
  author: string;
  category: string;
  pubDate: string;
}

interface KLPBBSPreviewData {
  tid: string;
  title: string;
  author: string;
  category: string;
  content: string;
  replies: { author: string; content: string; date: string }[];
}

const MAX_SEARCH_HISTORY = 10;

export default function SearchPage() {
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const [user, setUser] = useState<any>(null);
  
  // 搜索状态
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Post[]>([]);
  const [matchedUsers, setMatchedUsers] = useState<MatchedUser[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [searchFocused, setSearchFocused] = useState(false);
  const [activeFilter, setActiveFilter] = useState<'all' | 'posts' | 'users' | 'klpbbs'>('all');
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  
  // KLPBBS 搜索
  const [klpbbsResults, setKlpbbsResults] = useState<KLPBBSPost[]>([]);
  const [klpbbsSearching, setKlpbbsSearching] = useState(false);
  const [klpbbsPreview, setKlpbbsPreview] = useState<KLPBBSPreviewData | null>(null);
  const [klpbbsPreviewLoading, setKlpbbsPreviewLoading] = useState(false);
  
  // 搜索记录
  const [searchHistory, setSearchHistory] = useState<string[]>([]);
  
  // 热门搜索
  const [hotKeywords, setHotKeywords] = useState<HotKeyword[]>([]);
  
  // 热帖
  const [hotPosts, setHotPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  
  // 推荐用户
  const [recommendedUsers, setRecommendedUsers] = useState<MatchedUser[]>([]);
  
  // 页面动画
  const [isVisible, setIsVisible] = useState(false);
  const [activeTab, setActiveTab] = useState<'discover' | 'hot' | 'following'>('discover');
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  
  // 活动配置 - 改为活跃创作者
  const [activeCreators, setActiveCreators] = useState<MatchedUser[]>([]);

  // 热门话题
  const [hotTopics, setHotTopics] = useState<{id: number; title: string; posts: number; trending: boolean}[]>([]);

  // 加载搜索记录
  useEffect(() => {
    const savedHistory = localStorage.getItem('searchHistory');
    if (savedHistory) {
      try {
        setSearchHistory(JSON.parse(savedHistory));
      } catch (e) {
        console.error('加载搜索记录失败:', e);
      }
    }
  }, []);

  // 保存搜索记录
  const saveSearchHistory = (query: string) => {
    const trimmedQuery = query.trim();
    if (!trimmedQuery) return;
    const newHistory = [trimmedQuery, ...searchHistory.filter(h => h !== trimmedQuery)].slice(0, MAX_SEARCH_HISTORY);
    setSearchHistory(newHistory);
    localStorage.setItem('searchHistory', JSON.stringify(newHistory));
  };

  // 清除搜索记录
  const clearSearchHistory = () => {
    setSearchHistory([]);
    localStorage.removeItem('searchHistory');
  };

  // 删除单条搜索记录
  const removeHistoryItem = (item: string) => {
    const newHistory = searchHistory.filter(h => h !== item);
    setSearchHistory(newHistory);
    localStorage.setItem('searchHistory', JSON.stringify(newHistory));
  };

  // 加载热门搜索关键词
  useEffect(() => {
    const loadHotKeywords = async () => {
      try {
        const response = await fetch('/api/search/hot-keywords');
        const data = await response.json();
        if (data.success) setHotKeywords(data.keywords || []);
      } catch (error) {
        console.error('加载热门搜索失败:', error);
      }
    };
    loadHotKeywords();
  }, []);

  // 加载热帖和推荐用户
  useEffect(() => {
    const loadData = async () => {
      try {
        // 加载热帖
        const postsResponse = await fetch('/api/posts/list?limit=10');
        const postsData = await postsResponse.json();
        if (postsData.success) {
          const sorted = [...(postsData.posts || [])].sort((a, b) => (b.likes || 0) - (a.likes || 0));
          setHotPosts(sorted.slice(0, 10));
        }
        
        // 加载推荐用户（活跃用户）
        const usersResponse = await fetch('/api/users/active?limit=6');
        const usersData = await usersResponse.json();
        if (usersData.success) {
          setRecommendedUsers(usersData.users || []);
          setActiveCreators(usersData.users || []);
        }
        
        // 加载热门话题（从topics表获取真实话题）
        try {
          const topicsResponse = await fetch('/api/topics?hot=true&limit=6');
          const topicsData = await topicsResponse.json();
          if (topicsData.success && topicsData.topics) {
            const topics = topicsData.topics.map((t: any, index: number) => ({
              id: t.id,
              title: t.name,
              posts: t.postCount || 0,
              trending: index < 3 || t.isHot,
            }));
            setHotTopics(topics);
          }
        } catch (topicError) {
          console.error('加载热门话题失败:', topicError);
        }
      } catch (error) {
        console.error('加载数据失败:', error);
      } finally {
        setLoading(false);
      }
    };
    loadData();
    
    // 页面进入动画
    requestAnimationFrame(() => {
      setIsVisible(true);
    });
  }, []);

  // 即时搜索 debounce
  useEffect(() => {
    if (searchQuery.trim() && !hasSearched) {
      if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
      searchDebounceRef.current = setTimeout(() => {
        handleSearch(searchQuery);
      }, 400);
    }
    return () => {
      if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    };
  }, [searchQuery]);

  // 执行搜索
  const handleSearch = async (query?: string) => {
    const searchValue = (query !== undefined ? query : searchQuery).trim();
    if (!searchValue) return;
    
    setIsSearching(true);
    setHasSearched(true);
    if (query !== undefined && query !== searchQuery) setSearchQuery(searchValue);
    saveSearchHistory(searchValue);
    
    try {
      await fetch('/api/search/record', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ keyword: searchValue, userId: user?.id }),
      });
    } catch (e) {
      console.error('记录搜索失败:', e);
    }
    
    try {
      // 并行搜索本站帖子和苦力怕论坛帖子
      const [postsRes, klpbbsRes] = await Promise.allSettled([
        fetch(`/api/posts/list?${new URLSearchParams({ limit: '20', search: searchValue }).toString()}`),
        fetch(`/api/klpbbs?action=search&keyword=${encodeURIComponent(searchValue)}&limit=15`),
      ]);
      
      // 处理本站帖子结果
      if (postsRes.status === 'fulfilled' && postsRes.value.ok) {
        const data = await postsRes.value.json();
        if (data.success) {
          setSearchResults(data.posts || []);
          setMatchedUsers(data.matchedUsers || []);
        }
      }
      
      // 处理苦力怕论坛结果
      if (klpbbsRes.status === 'fulfilled' && klpbbsRes.value.ok) {
        const kData = await klpbbsRes.value.json();
        if (kData.success) {
          setKlpbbsResults(kData.posts || []);
        }
      }
    } catch (error) {
      console.error('搜索失败:', error);
    } finally {
      setIsSearching(false);
    }
  };

  // 初始化用户信息
  useEffect(() => {
    const userStr = localStorage.getItem('user');
    const guestMode = localStorage.getItem('guest_mode');
    if (!userStr && guestMode !== 'true') {
      router.push('/login');
      return;
    }
    if (userStr) {
      setUser(JSON.parse(userStr));
    }
  }, [router]);

  // 打开 KLPBBS 帖子站内预览
  const openKLPBBSPreview = async (tid: string, title: string, author: string, category: string) => {
    setKlpbbsPreviewLoading(true);
    setKlpbbsPreview({ tid, title, author, category, content: '', replies: [] });
    try {
      const res = await fetch(`/api/klpbbs?action=detail&tid=${tid}`);
      const data = await res.json();
      if (data.success && data.post) {
        setKlpbbsPreview({
          tid,
          title: data.post.title || title,
          author: data.post.author || author,
          category: data.post.category || category,
          content: data.post.content || '',
          replies: data.post.replies || [],
        });
      } else {
        // If detail fails, show basic info
        setKlpbbsPreview({
          tid,
          title,
          author,
          category,
          content: '无法加载帖子详情，请稍后重试或前往原站查看。',
          replies: [],
        });
      }
    } catch (error) {
      console.error('加载帖子详情失败:', error);
      setKlpbbsPreview({
        tid,
        title,
        author,
        category,
        content: '加载失败，请检查网络连接后重试。',
        replies: [],
      });
    } finally {
      setKlpbbsPreviewLoading(false);
    }
  };

  // 格式化时间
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

  // 活动点击
  const handleActivityClick = (activity: Activity) => {
    if (activity.path) {
      router.push(activity.path);
    }
  };

  // 下拉刷新
  const handleRefresh = useCallback(async () => {
    setLoading(true);
    try {
      const postsResponse = await fetch('/api/posts/list?limit=10');
      const postsData = await postsResponse.json();
      if (postsData.success) {
        const sorted = [...(postsData.posts || [])].sort((a, b) => (b.likes || 0) - (a.likes || 0));
        setHotPosts(sorted.slice(0, 10));
      }
    } catch (error) {
      console.error('刷新失败:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  return (
    <ResponsiveLayout user={user} title="发现搜索">
    {isDesktop ? (
      <DesktopSearch
        user={user}
        searchQuery={searchQuery}
        onQueryChange={setSearchQuery}
        onSearch={handleSearch}
        isSearching={isSearching}
        hasSearched={hasSearched}
        searchHistory={searchHistory}
        onClearHistory={() => { setSearchHistory([]); localStorage.removeItem('searchHistory'); }}
        onRemoveHistory={(q) => { const nh = searchHistory.filter(h => h !== q); setSearchHistory(nh); localStorage.setItem('searchHistory', JSON.stringify(nh)); }}
        hotKeywords={hotKeywords}
        hotPosts={hotPosts}
        hotTopics={hotTopics}
        searchResults={searchResults}
        matchedUsers={matchedUsers}
        activeCreators={activeCreators}
        onNavigate={(path) => router.push(path)}
        activeFilter={activeFilter}
        onFilterChange={setActiveFilter}
        klpbbsResults={klpbbsResults}
        onKLPBBSPreview={openKLPBBSPreview}
      />
    ) : (
    <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0">
      {/* 顶部搜索栏 - 对标iQOO风格 */}
      <header className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-2xl mx-auto px-4">
          <div className="flex items-center gap-3 h-14">
            {/* 标题 */}
            <h1 className="text-lg font-bold text-[#f9fafb] shrink-0">发现</h1>
            
            {/* 搜索框 */}
            <div className="flex-1 relative">
              <SearchIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6b7280]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setTimeout(() => setSearchFocused(false), 200)}
                onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                placeholder="搜索帖子、用户、话题..."
                className="w-full pl-9 pr-8 py-2.5 bg-[#23272f] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-gray-200 focus:bg-[#181b22] transition-all"
              />
              {searchQuery && (
                <button
                  onClick={() => { setSearchQuery(''); setSearchResults([]); setHasSearched(false); }}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6b7280] hover:text-[#9ca3af]"
                >
                  <XIcon size={14} />
                </button>
              )}
            </div>
          </div>
          
          {/* 搜索建议浮层 */}
          {searchFocused && !hasSearched && (
            <div className="lg-modal absolute left-0 right-0 rounded-b-xl p-4 max-h-[60vh] overflow-y-auto z-50">
              {/* 搜索历史 */}
              {searchHistory.length > 0 && (
                <div className="mb-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-medium text-[#9ca3af]">搜索历史</span>
                    <button onClick={clearSearchHistory} className="text-xs text-[#6b7280] hover:text-[#9ca3af]">清除</button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {searchHistory.slice(0, 6).map((item, index) => (
                      <span
                        key={index}
                        onClick={() => handleSearch(item)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 bg-[#23272f] rounded-lg text-sm text-[#e5e7eb] cursor-pointer hover:bg-[#2d323c] transition-colors"
                      >
                        <ClockIcon size={12} className="text-[#6b7280]" />
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              
              {/* 热门搜索 */}
              {hotKeywords.length > 0 && (
                <div>
                  <span className="text-xs font-medium text-[#9ca3af] mb-2 block">热门搜索</span>
                  <div className="flex flex-wrap gap-2">
                    {hotKeywords.slice(0, 8).map((item, index) => (
                      <span
                        key={index}
                        onClick={() => handleSearch(item.keyword)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#23272f] rounded-lg text-sm text-[#e5e7eb] cursor-pointer hover:bg-[#2d323c] transition-colors"
                      >
                        <FlameIcon size={12} className="text-orange-500" />
                        {item.keyword}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </header>

      {/* 主内容区域 */}
      <PullToRefresh onRefresh={handleRefresh}>
        <div className="max-w-2xl mx-auto">
          {/* 广告位 */}
          <div className="px-4 pt-4">
            <AdBanner slotId="search_top" type="banner" className="rounded-xl overflow-hidden" />
          </div>

          {/* 搜索范围切换 */}
          {hasSearched && (
            <div className="px-4 pt-3">
              <div className="flex items-center gap-2 bg-[#181b22] rounded-xl p-1 border border-[#23272f]">
                <button
                  onClick={() => setActiveFilter('all')}
                  className={`flex-1 py-2 px-3 rounded-lg text-xs font-medium transition-colors ${
                    activeFilter === 'all'
                      ? 'bg-amber-500/20 text-amber-400'
                      : 'text-[#9ca3af] hover:text-[#e5e7eb]'
                  }`}
                >
                  全部
                </button>
                <button
                  onClick={() => setActiveFilter('posts')}
                  className={`flex-1 py-2 px-3 rounded-lg text-xs font-medium transition-colors ${
                    activeFilter === 'posts'
                      ? 'bg-amber-500/20 text-amber-400'
                      : 'text-[#9ca3af] hover:text-[#e5e7eb]'
                  }`}
                >
                  本站帖子
                </button>
                <button
                  onClick={() => setActiveFilter('users')}
                  className={`flex-1 py-2 px-3 rounded-lg text-xs font-medium transition-colors ${
                    activeFilter === 'users'
                      ? 'bg-amber-500/20 text-amber-400'
                      : 'text-[#9ca3af] hover:text-[#e5e7eb]'
                  }`}
                >
                  用户
                </button>
                <button
                  onClick={() => setActiveFilter('klpbbs')}
                  className={`flex-1 py-2 px-3 rounded-lg text-xs font-medium transition-colors flex items-center justify-center gap-1 ${
                    activeFilter === 'klpbbs'
                      ? 'bg-green-500/20 text-green-400'
                      : 'text-[#9ca3af] hover:text-[#e5e7eb]'
                  }`}
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M12 2L2 7l10 5 10-5-10-5z" />
                    <path d="M2 17l10 5 10-5" />
                    <path d="M2 12l10 5 10-5" />
                  </svg>
                  苦力怕
                </button>
              </div>
            </div>
          )}

          {hasSearched ? (
            // 搜索结果页面
            <div className="px-4 py-4">
              {isSearching ? (
                <PostSkeletonList count={3} />
              ) : (
                <div className="space-y-4">
                  {/* 匹配的用户 */}
                  {matchedUsers.length > 0 && (activeFilter === 'all' || activeFilter === 'users') && (
                    <div>
                      <h2 className="text-sm font-semibold text-[#f9fafb] mb-3">
                        用户 ({matchedUsers.length})
                      </h2>
                      <div className="space-y-2">
                        {matchedUsers.slice(0, 5).map(matchedUser => (
                          <div
                            key={matchedUser.id}
                            onClick={() => router.push(`/users/${matchedUser.id}`)}
                            className="lg-card lg-hover rounded-xl p-4 cursor-pointer"
                          >
                            <div className="flex items-center gap-3">
                              <UserAvatar userId={matchedUser.id} email={matchedUser.email} size="medium" />
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="font-medium text-[#f9fafb]">{matchedUser.username}</span>
                                  <LevelBadge points={matchedUser.experience} size="small" />
                                  {matchedUser.isAdmin && (
                                    <span className="text-[10px] px-1.5 py-0.5 bg-gray-900 text-white rounded-full">官方</span>
                                  )}
                                </div>
                              </div>
                              <ChevronRightIcon size={16} className="text-[#6b7280]" />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 帖子结果 */}
                  {searchResults.length > 0 && (activeFilter === 'all' || activeFilter === 'posts') && (
                    <div>
                      <h2 className="text-sm font-semibold text-[#f9fafb] mb-3">
                        本站帖子 ({searchResults.length})
                      </h2>
                      <div className="space-y-3">
                        {searchResults.map(post => (
                          <article
                            key={post.id}
                            onClick={() => router.push(`/posts/${post.id}`)}
                            className="lg-card lg-hover rounded-xl p-4 cursor-pointer"
                          >
                            <h3 className="font-medium text-[#f9fafb] mb-1 line-clamp-1">{post.title}</h3>
                            <p className="text-sm text-[#9ca3af] line-clamp-2 mb-2">{post.content}</p>
                            <div className="flex items-center gap-3 text-xs text-[#6b7280]">
                              <span>{post.authorUsername || post.author}</span>
                              <span className="flex items-center gap-1"><HeartIcon size={12} />{post.likes}</span>
                              <span className="flex items-center gap-1"><MessageCircleIcon size={12} />{post.comments}</span>
                              <span>{formatTime(post.createdAt)}</span>
                            </div>
                          </article>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 苦力怕论坛帖子结果 */}
                  {klpbbsResults.length > 0 && (activeFilter === 'all' || activeFilter === 'klpbbs') && (
                    <div>
                      <h2 className="text-sm font-semibold text-[#f9fafb] mb-3 flex items-center gap-2">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-green-500">
                          <path d="M12 2L2 7l10 5 10-5-10-5z" />
                          <path d="M2 17l10 5 10-5" />
                          <path d="M2 12l10 5 10-5" />
                        </svg>
                        苦力怕论坛 ({klpbbsResults.length})
                      </h2>
                      <div className="space-y-3">
                        {klpbbsResults.map(post => (
                          <article
                            key={post.tid}
                            onClick={() => openKLPBBSPreview(post.tid, post.title, post.author, post.category)}
                            className="lg-card lg-hover rounded-xl p-4 cursor-pointer"
                          >
                            <div className="flex items-start gap-2">
                              <div className="flex-1 min-w-0">
                                <h3 className="font-medium text-[#f9fafb] mb-1 line-clamp-2">{post.title}</h3>
                                <div className="flex items-center gap-3 text-xs text-[#6b7280]">
                                  <span>{post.author}</span>
                                  {post.category && (
                                    <span className="px-1.5 py-0.5 bg-[#23272f] rounded text-[10px] text-[#9ca3af]">{post.category}</span>
                                  )}
                                  {post.pubDate && (
                                    <span>{formatTime(post.pubDate)}</span>
                                  )}
                                </div>
                              </div>
                              <span className="shrink-0 text-[10px] px-2 py-1 bg-green-500/10 text-green-400 rounded-full">KLPBBS</span>
                            </div>
                          </article>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* 无结果 */}
                  {searchResults.length === 0 && matchedUsers.length === 0 && klpbbsResults.length === 0 && (
                    <div className="text-center py-12">
                      <div className="w-16 h-16 bg-[#23272f] rounded-full flex items-center justify-center mx-auto mb-3">
                        <SearchIcon size={24} className="text-[#6b7280]" />
                      </div>
                      <p className="text-[#9ca3af]">未找到相关结果</p>
                      <p className="text-sm text-[#6b7280] mt-1">换个关键词试试</p>
                    </div>
                  )}
                  
                  {/* 返回按钮 */}
                  <button
                    onClick={() => { setHasSearched(false); setSearchQuery(''); setKlpbbsResults([]); }}
                    className="w-full py-3 text-sm text-[#9ca3af] hover:text-[#e5e7eb]"
                  >
                    返回发现页
                  </button>
                </div>
              )}
            </div>
          ) : (
            // 发现页面 - 对标iQOO探索页
            <div 
              className="space-y-4"
              style={{
                opacity: isVisible ? 1 : 0,
                transform: isVisible ? 'translateY(0)' : 'translateY(20px)',
                transition: 'all 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
              }}
            >
              {/* 活跃创作者 - 对标iQOO探索页的活动卡片 */}
              <div className="px-4 pt-4">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-base font-semibold text-[#f9fafb] flex items-center gap-2">
                    <FlameIcon size={18} className="text-orange-500" />
                    活跃创作者
                  </h2>
                  <button className="text-xs text-[#9ca3af] flex items-center gap-1">
                    更多 <ChevronRightIcon size={14} />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {activeCreators.slice(0, 6).map((creator) => (
                    <div
                      key={creator.id}
                      onClick={() => router.push(`/user/${creator.id}`)}
                      className="flex items-center gap-3 p-3 lg-card rounded-2xl hover:border-[#2d323c] hover:shadow-sm transition-all duration-200 cursor-pointer"
                    >
                      <UserAvatar
                        username={creator.username}
                        size="medium"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-[#f9fafb] truncate">{creator.username}</p>
                        <p className="text-xs text-[#9ca3af]">经验 {creator.experience || 0}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 热门话题 - 对标iQOO热门话题 */}
              <div className="px-4">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-base font-semibold text-[#f9fafb] flex items-center gap-2">
                    <TrendingUpIcon size={18} className="text-orange-500" />
                    热门话题
                  </h2>
                  <button className="text-xs text-[#9ca3af] flex items-center gap-1">
                    更多 <ChevronRightIcon size={14} />
                  </button>
                </div>
                <div className="lg-card rounded-2xl divide-y divide-[rgba(255,255,255,0.05)]">
                  {hotTopics.slice(0, 4).map((topic, index) => (
                    <div
                      key={topic.id}
                      onClick={() => handleSearch(topic.title)}
                      className="flex items-center justify-between p-4 cursor-pointer hover:bg-[#0f1117] transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <span className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold ${
                          index < 3 ? 'bg-gradient-to-br from-orange-400 to-red-500 text-white' : 'bg-[#23272f] text-[#9ca3af]'
                        }`}>
                          {index + 1}
                        </span>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-[#f9fafb]">#{topic.title}</span>
                            {topic.trending && (
                              <span className="text-[10px] px-1.5 py-0.5 bg-orange-500/10 text-orange-500 rounded-full">热</span>
                            )}
                          </div>
                          <span className="text-xs text-[#9ca3af]">{topic.posts} 讨论</span>
                        </div>
                      </div>
                      <ChevronRightIcon size={16} className="text-[#6b7280]" />
                    </div>
                  ))}
                </div>
              </div>

              {/* 推荐用户 - 对标iQOO创作者推荐 */}
              {recommendedUsers.length > 0 && (
                <div className="px-4">
                  <div className="flex items-center justify-between mb-3">
                    <h2 className="text-base font-semibold text-[#f9fafb] flex items-center gap-2">
                      <StarIcon size={18} className="text-yellow-500" />
                      活跃创作者
                    </h2>
                    <button 
                      onClick={() => router.push('/rankings')}
                      className="text-xs text-[#9ca3af] flex items-center gap-1"
                    >
                      查看全部 <ChevronRightIcon size={14} />
                    </button>
                  </div>
                  <div className="flex gap-3 overflow-x-auto pb-2 -mx-4 px-4 scrollbar-hide">
                    {recommendedUsers.map((recUser) => (
                      <div
                        key={recUser.id}
                        onClick={() => router.push(`/users/${recUser.id}`)}
                        className="flex-shrink-0 w-28 lg-card rounded-2xl p-3 text-center cursor-pointer hover:border-[#2d323c] hover:shadow-sm transition-all"
                      >
                        <UserAvatar userId={recUser.id} email={recUser.email} size="large" className="mx-auto mb-2" />
                        <p className="text-sm font-medium text-[#f9fafb] truncate">{recUser.username}</p>
                        <LevelBadge points={recUser.experience} size="small" />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 热门推荐 - 热帖展示 */}
              <div className="px-4">
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-base font-semibold text-[#f9fafb] flex items-center gap-2">
                    <FlameIcon size={18} className="text-red-500" />
                    热门推荐
                  </h2>
                </div>
                
                {loading ? (
                  <PostSkeletonList count={3} />
                ) : hotPosts.length > 0 ? (
                  <div className="space-y-3">
                    {hotPosts.map((post, index) => (
                      <div
                        key={post.id}
                        onClick={() => router.push(`/posts/${post.id}`)}
                        className="lg-card rounded-2xl p-4 cursor-pointer hover:border-[#2d323c] hover:shadow-sm transition-all duration-200"
                        style={{
                          animationDelay: `${index * 0.05}s`,
                        }}
                      >
                        <div className="flex gap-3">
                          {post.image && (
                            <div className="w-20 h-20 rounded-xl overflow-hidden bg-[#23272f] flex-shrink-0">
                              <img src={post.image} alt="" className="w-full h-full object-cover" />
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <h3 className="font-medium text-[#f9fafb] line-clamp-1 mb-1">{post.title}</h3>
                            <p className="text-sm text-[#9ca3af] line-clamp-2 mb-2">{post.content}</p>
                            <div className="flex items-center gap-3 text-xs text-[#6b7280]">
                              <span className="flex items-center gap-1">
                                <HeartIcon size={12} className={post.isLiked ? 'text-red-500 fill-red-500' : ''} />
                                {post.likes}
                              </span>
                              <span className="flex items-center gap-1">
                                <MessageCircleIcon size={12} />
                                {post.comments}
                              </span>
                              <span>{formatTime(post.createdAt)}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="lg-card rounded-2xl p-8 text-center">
                    <CompassIcon size={32} className="text-[#6b7280] mx-auto mb-2" />
                    <p className="text-sm text-[#9ca3af]">暂无热门内容</p>
                  </div>
                )}
              </div>

              {/* 底部留白 */}
              <div className="h-4" />
            </div>
          )}
        </div>
      </PullToRefresh>

      {!isDesktop && <BottomNavigation activeTab="search" />}
      
      {/* 隐藏滚动条样式 */}
      <style jsx global>{`
        .scrollbar-hide::-webkit-scrollbar {
          display: none;
        }
        .scrollbar-hide {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>

      {/* KLPBBS 帖子站内预览弹窗 */}
      {klpbbsPreview && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={() => setKlpbbsPreview(null)} />
          <div className="relative w-full max-w-2xl max-h-[85vh] bg-[#181b22] rounded-t-2xl sm:rounded-2xl border border-[#23272f] overflow-hidden flex flex-col animate-in slide-in-from-bottom-4 duration-300">
            {/* 弹窗头部 */}
            <div className="flex items-center justify-between p-4 border-b border-[#23272f] shrink-0">
              <div className="flex items-center gap-2">
                <span className="text-[10px] px-2 py-1 bg-green-500/10 text-green-400 rounded-full font-medium">KLPBBS</span>
                {klpbbsPreview.category && (
                  <span className="text-[10px] px-2 py-1 bg-[#23272f] text-[#9ca3af] rounded-full">{klpbbsPreview.category}</span>
                )}
              </div>
              <button
                onClick={() => setKlpbbsPreview(null)}
                className="p-1.5 rounded-lg hover:bg-[#23272f] text-[#9ca3af] hover:text-[#f9fafb] transition-colors"
              >
                <XIcon size={18} />
              </button>
            </div>

            {/* 弹窗内容 */}
            <div className="flex-1 overflow-y-auto p-4">
              {klpbbsPreviewLoading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="w-6 h-6 border-2 border-[#f59e0b] border-t-transparent rounded-full animate-spin" />
                  <span className="ml-3 text-sm text-[#9ca3af]">加载帖子内容...</span>
                </div>
              ) : (
                <>
                  {/* 帖子标题 */}
                  <h1 className="text-lg font-bold text-[#f9fafb] mb-3 leading-snug">{klpbbsPreview.title}</h1>
                  
                  {/* 作者信息 */}
                  <div className="flex items-center gap-2 mb-4 pb-4 border-b border-[#23272f]">
                    <div className="w-8 h-8 rounded-full bg-[#23272f] flex items-center justify-center text-xs font-bold text-[#9ca3af]">
                      {klpbbsPreview.author.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <span className="text-sm font-medium text-[#e5e7eb]">{klpbbsPreview.author}</span>
                      <span className="text-xs text-[#6b7280] ml-2">苦力怕论坛</span>
                    </div>
                  </div>

                  {/* 帖子正文 */}
                  {klpbbsPreview.content ? (
                    <div 
                      className="prose prose-invert prose-sm max-w-none text-[#e5e7eb] leading-relaxed break-words"
                      dangerouslySetInnerHTML={{ __html: klpbbsPreview.content }}
                    />
                  ) : (
                    <p className="text-sm text-[#6b7280] italic">无法加载帖子内容</p>
                  )}

                  {/* 回复列表 */}
                  {klpbbsPreview.replies.length > 0 && (
                    <div className="mt-6 pt-4 border-t border-[#23272f]">
                      <h3 className="text-sm font-semibold text-[#f9fafb] mb-3">
                        回复 ({klpbbsPreview.replies.length})
                      </h3>
                      <div className="space-y-3">
                        {klpbbsPreview.replies.slice(0, 20).map((reply, index) => (
                          <div key={index} className="lg-soft rounded-xl p-3">
                            <div className="flex items-center gap-2 mb-2">
                              <div className="w-6 h-6 rounded-full bg-[#23272f] flex items-center justify-center text-[10px] font-bold text-[#9ca3af]">
                                {reply.author.charAt(0).toUpperCase()}
                              </div>
                              <span className="text-xs font-medium text-[#e5e7eb]">{reply.author}</span>
                              <span className="text-[10px] text-[#6b7280]">{reply.date}</span>
                            </div>
                            <div 
                              className="text-sm text-[#9ca3af] break-words"
                              dangerouslySetInnerHTML={{ __html: reply.content }}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* 弹窗底部 */}
            <div className="p-4 border-t border-[#23272f] shrink-0 flex gap-3">
              <a
                href={`https://klpbbs.com/thread-${klpbbsPreview.tid}-1-1.html`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 py-2.5 text-center text-sm font-medium text-[#f59e0b] bg-[#f59e0b]/10 rounded-xl hover:bg-[#f59e0b]/20 transition-colors"
              >
                在原站查看
              </a>
              <button
                onClick={() => setKlpbbsPreview(null)}
                className="flex-1 py-2.5 text-center text-sm font-medium text-[#9ca3af] bg-[#23272f] rounded-xl hover:bg-[#2d323c] transition-colors"
              >
                关闭
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    )}
    </ResponsiveLayout>
  );
}
