'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import PostCard from '@/components/post-card';
import { PostSkeletonList } from '@/components/post-skeleton';
import PullToRefresh from '@/components/PullToRefresh';
import { 
  SearchIcon, 
  RefreshIcon,
  ChevronRightIcon,
  XIcon,
} from '@/components/icons';
import AdBanner from '@/components/AdBanner';
import OnlineUsers from '@/components/OnlineUsers';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import DesktopCategories from '@/components/desktop/DesktopCategories';
import { useIsDesktop } from '@/hooks/use-device';

// SVG图标组件 - 板块专用
function GameIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <line x1="6" y1="12" x2="10" y2="12"/>
      <line x1="8" y1="10" x2="8" y2="14"/>
      <circle cx="15" cy="13" r="1"/>
      <circle cx="18" cy="11" r="1"/>
      <rect x="2" y="6" width="20" height="12" rx="2"/>
    </svg>
  );
}

function CodeIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <polyline points="16 18 22 12 16 6"/>
      <polyline points="8 6 2 12 8 18"/>
    </svg>
  );
}

function PackageIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M12.89 1.45l8 4A2 2 0 0 1 22 7.24v9.53a2 2 0 0 1-1.11 1.79l-8 4a2 2 0 0 1-1.79 0l-8-4a2 2 0 0 1-1.1-1.8V7.24a2 2 0 0 1 1.11-1.79l8-4a2 2 0 0 1 1.78 0z"/>
      <polyline points="2.32 6.16 12 11 21.68 6.16"/>
      <line x1="12" y1="22.76" x2="12" y2="11"/>
    </svg>
  );
}

function MessageCircleIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
    </svg>
  );
}

function FileTextIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
      <polyline points="14 2 14 8 20 8"/>
      <line x1="16" y1="13" x2="8" y2="13"/>
      <line x1="16" y1="17" x2="8" y2="17"/>
    </svg>
  );
}

function FilmIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="2" y="2" width="20" height="20" rx="2.18" ry="2.18"/>
      <line x1="7" y1="2" x2="7" y2="22"/>
      <line x1="17" y1="2" x2="17" y2="22"/>
      <line x1="2" y1="12" x2="22" y2="12"/>
    </svg>
  );
}

function PaletteIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <circle cx="13.5" cy="6.5" r="0.5" fill="currentColor"/>
      <circle cx="17.5" cy="10.5" r="0.5" fill="currentColor"/>
      <circle cx="8.5" cy="7.5" r="0.5" fill="currentColor"/>
      <circle cx="6.5" cy="12.5" r="0.5" fill="currentColor"/>
      <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.555C21.965 6.012 17.461 2 12 2z"/>
    </svg>
  );
}

function BuildingIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="4" y="2" width="16" height="20" rx="2" ry="2"/>
      <path d="M9 22v-4h6v4"/>
      <path d="M8 6h.01"/>
      <path d="M16 6h.01"/>
      <path d="M12 6h.01"/>
      <path d="M12 10h.01"/>
      <path d="M12 14h.01"/>
      <path d="M16 10h.01"/>
      <path d="M16 14h.01"/>
      <path d="M8 10h.01"/>
      <path d="M8 14h.01"/>
    </svg>
  );
}

function TerminalIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <polyline points="4 17 10 11 4 5"/>
      <line x1="12" y1="19" x2="20" y2="19"/>
    </svg>
  );
}

function HelpCircleIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <circle cx="12" cy="12" r="10"/>
      <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/>
      <line x1="12" y1="17" x2="12.01" y2="17"/>
    </svg>
  );
}

function GridIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="3" y="3" width="7" height="7"/>
      <rect x="14" y="3" width="7" height="7"/>
      <rect x="14" y="14" width="7" height="7"/>
      <rect x="3" y="14" width="7" height="7"/>
    </svg>
  );
}

function ListIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <line x1="8" y1="6" x2="21" y2="6"/>
      <line x1="8" y1="12" x2="21" y2="12"/>
      <line x1="8" y1="18" x2="21" y2="18"/>
      <line x1="3" y1="6" x2="3.01" y2="6"/>
      <line x1="3" y1="12" x2="3.01" y2="12"/>
      <line x1="3" y1="18" x2="3.01" y2="18"/>
    </svg>
  );
}

function HashIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <line x1="4" y1="9" x2="20" y2="9"/>
      <line x1="4" y1="15" x2="20" y2="15"/>
      <line x1="10" y1="3" x2="8" y2="21"/>
      <line x1="16" y1="3" x2="14" y2="21"/>
    </svg>
  );
}

function CompassIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <circle cx="12" cy="12" r="10"/>
      <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/>
    </svg>
  );
}

function BookOpenIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/>
      <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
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
  channelId?: number;
  channelName?: string;
}

interface Channel {
  id: number;
  name: string;
  description: string;
  icon: React.ReactNode;
  postCount: number;
}

export default function CategoriesPage() {
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const [user, setUser] = useState<any>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [featuredPosts, setFeaturedPosts] = useState<Post[]>([]);
  const [selectedChannel, setSelectedChannel] = useState<Channel | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [likedPosts, setLikedPosts] = useState<Set<number>>(new Set());
  const [likingId, setLikingId] = useState<number | null>(null);
  const [totalPosts, setTotalPosts] = useState(0);
  
  // 话题筛选状态
  const [topics, setTopics] = useState<{id: number; name: string; postCount: number}[]>([]);
  const [selectedTopic, setSelectedTopic] = useState<{id: number; name: string} | null>(null);
  const [showTopicPicker, setShowTopicPicker] = useState(false);
  
  // 视图模式
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  
  // 分页状态
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;
  
  // 搜索状态 - 当前页面搜索
  const [searchMode, setSearchMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Post[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  
  // 版块配置
  const channels: Channel[] = [
    { id: 1, name: '模组交流', description: '分享模组作品与使用心得', icon: <GameIcon size={18} />, postCount: 0 },
    { id: 2, name: '技术交流', description: '技术问题与解决方案讨论', icon: <CodeIcon size={18} />, postCount: 0 },
    { id: 3, name: '资源分享', description: '精选资源、工具与素材', icon: <PackageIcon size={18} />, postCount: 0 },
    { id: 4, name: '闲聊灌水', description: '轻松畅聊，分享日常趣事', icon: <MessageCircleIcon size={18} />, postCount: 0 },
    { id: 5, name: '杂谈趣事', description: '有趣见闻与故事分享', icon: <FileTextIcon size={18} />, postCount: 0 },
    { id: 6, name: '剪辑创作', description: '视频剪辑技巧与作品展示', icon: <FilmIcon size={18} />, postCount: 0 },
    { id: 7, name: '3D建模', description: '建模作品与技巧交流', icon: <PaletteIcon size={18} />, postCount: 0 },
    { id: 8, name: '建筑设计', description: '建筑设计作品欣赏与讨论', icon: <BuildingIcon size={18} />, postCount: 0 },
    { id: 9, name: '指令技术', description: '命令方块与指令技巧', icon: <TerminalIcon size={18} />, postCount: 0 },
    { id: 10, name: '求助问答', description: '问题求助与解答互助', icon: <HelpCircleIcon size={18} />, postCount: 0 },
  ];

  // ============== 数据加载 ==============
  const loadTopics = async () => {
    try {
      const response = await fetch('/api/topics?limit=20');
      const data = await response.json();
      if (data.success) {
        setTopics(data.topics || []);
      }
    } catch (error) {
      console.error('加载话题失败:', error);
    }
  };

  const loadPosts = async (page: number = currentPage, channel?: Channel) => {
    try {
      const targetChannel = channel || selectedChannel;
      const offset = (page - 1) * pageSize;
      const params = new URLSearchParams({ 
        limit: pageSize.toString(),
        offset: offset.toString()
      });
      
      if (targetChannel && targetChannel.id !== 0) {
        params.append('categoryId', targetChannel.id.toString());
      }
      
      // 添加话题筛选
      if (selectedTopic) {
        params.append('topicId', selectedTopic.id.toString());
      }
      
      const response = await fetch(`/api/posts/list?${params.toString()}`);
      const data = await response.json();
      if (data.success) {
        setPosts(data.posts);
        setTotalPosts(data.total);
      }
    } catch (error) {
      console.error('加载帖子失败:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const loadFeaturedPosts = async () => {
    try {
      const response = await fetch('/api/posts/featured?limit=5');
      const data = await response.json();
      if (data.success) {
        setFeaturedPosts(data.posts || []);
      }
      
      const statsResponse = await fetch('/api/posts/list?limit=1');
      const statsData = await statsResponse.json();
      if (statsData.success) {
        setTotalPosts(statsData.total || 0);
      }
    } catch (error) {
      console.error('加载精选帖子失败:', error);
    }
  };

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    if (selectedChannel) {
      await loadPosts(currentPage);
    } else {
      await loadFeaturedPosts();
    }
  }, [currentPage, selectedChannel]);

  // 执行搜索 - 当前页面搜索
  const handleSearch = async () => {
    const query = searchQuery.trim();
    if (!query) {
      setSearchResults([]);
      return;
    }
    
    setIsSearching(true);
    try {
      const params = new URLSearchParams({ limit: '20', search: query });
      const response = await fetch(`/api/posts/list?${params.toString()}`);
      const data = await response.json();
      if (data.success) {
        setSearchResults(data.posts || []);
      }
    } catch (error) {
      console.error('搜索失败:', error);
    } finally {
      setIsSearching(false);
    }
  };

  // 切换搜索模式
  const toggleSearchMode = () => {
    if (searchMode) {
      setSearchMode(false);
      setSearchQuery('');
      setSearchResults([]);
    } else {
      setSearchMode(true);
    }
  };

  const loadLikedPosts = async () => {
    if (!user) return;
    try {
      const dbResponse = await fetch('/api/posts/liked', {
        headers: { 'Authorization': `Bearer ${user.id}` },
      });
      const dbData = await dbResponse.json();
      if (dbData.success) {
        setLikedPosts(new Set(dbData.posts.map((p: any) => p.id)));
      }
    } catch (error) {
      console.error('加载点赞失败:', error);
    }
  };

  // ============== 交互处理 ==============
  const handleChannelClick = (channel: Channel) => {
    setSelectedChannel(channel);
    setCurrentPage(1);
    setLoading(true);
    loadPosts(1, channel);
  };

  const handleBackToChannels = () => {
    setSelectedChannel(null);
    setPosts([]);
    setCurrentPage(1);
  };

  const handleLike = async (postId: number, event: React.MouseEvent) => {
    event.stopPropagation();
    if (!user) {
      router.push('/login');
      return;
    }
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
        
        if (isLiked) {
          newLikedPosts.delete(postId);
        } else {
          newLikedPosts.add(postId);
        }
        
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

  // ============== 生命周期 ==============
  useEffect(() => {
    loadFeaturedPosts();
    loadTopics();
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
      setTimeout(() => loadLikedPosts(), 0);
    }
  }, [router]);

  useEffect(() => {
    if (selectedChannel) {
      loadPosts(1);
    }
  }, [selectedChannel]);

  // ============== 格式化函数 ==============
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

  const getCategoryColor = (category: string) => {
    const colors: Record<string, string> = {
      '模组交流': 'bg-[#23272f] text-[#9ca3af]',
      '技术交流': 'bg-[#23272f] text-[#9ca3af]',
      '资源分享': 'bg-[#23272f] text-[#9ca3af]',
      '闲聊灌水': 'bg-[#23272f] text-[#9ca3af]',
      '杂谈趣事': 'bg-[#23272f] text-[#9ca3af]',
      '剪辑创作': 'bg-[#23272f] text-[#9ca3af]',
      '3D建模': 'bg-[#23272f] text-[#9ca3af]',
      '建筑设计': 'bg-[#23272f] text-[#9ca3af]',
      '指令技术': 'bg-[#23272f] text-[#9ca3af]',
      '求助问答': 'bg-[#23272f] text-[#9ca3af]',
    };
    return colors[category] || 'bg-[#23272f] text-[#9ca3af]';
  };

  const totalPages = Math.ceil(totalPosts / pageSize);

  // ============== 渲染 ==============
  // 桌面端专用布局
  if (isDesktop) {
    return (
      <ResponsiveLayout user={user} title="论坛">
        <DesktopCategories
          user={user}
          channels={channels}
          posts={posts}
          featuredPosts={featuredPosts}
          selectedChannel={selectedChannel}
          onChannelSelect={handleChannelClick}
          onChannelBack={handleBackToChannels}
          searchMode={searchMode}
          searchQuery={searchQuery}
          onSearchQueryChange={setSearchQuery}
          onSearch={handleSearch}
          onToggleSearch={toggleSearchMode}
          onRefresh={handleRefresh}
          loading={loading}
          refreshing={refreshing}
          likedPosts={likedPosts}
          onLike={(id) => handleLike(id, { stopPropagation: () => {} } as React.MouseEvent)}
          likingId={likingId}
          formatTime={formatTime}
        />
      </ResponsiveLayout>
    );
  }

  return (
    <ResponsiveLayout user={user} title="论坛">
      <div className="min-h-screen bg-[#181b22] pb-20">
      {/* 顶部导航栏 */}
      <header className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-2xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            {selectedChannel ? (
              <button 
                onClick={handleBackToChannels}
                className="flex items-center gap-1 text-[#9ca3af] active:text-[#f9fafb]"
              >
                <ChevronRightIcon size={16} className="rotate-180" />
                <span className="text-sm">返回</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[#f9fafb]">发现</span>
              </div>
            )}
            
            {selectedChannel && (
              <h1 className="text-base font-semibold text-[#f9fafb]">{selectedChannel.name}</h1>
            )}
            
            <div className="flex items-center gap-1">
              <OnlineUsers userId={user?.id} />
              
              <button
                onClick={toggleSearchMode}
                className={`p-2 ${searchMode ? 'text-[#f9fafb]' : 'text-[#6b7280]'} active:text-[#9ca3af]`}
              >
                <SearchIcon size={18} />
              </button>
              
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
      <div className="max-w-2xl mx-auto">
        {/* 版块选择视图 */}
        {!selectedChannel && !searchMode && (
          <div className="px-4 pt-4">
            {/* 搜索入口 */}
            <div className="mb-4">
              <div 
                className="flex items-center gap-3 p-3 bg-[#0f1117] rounded-xl cursor-pointer active:bg-[#23272f]"
                onClick={toggleSearchMode}
              >
                <SearchIcon size={18} className="text-[#6b7280]" />
                <span className="text-sm text-[#6b7280]">搜索</span>
              </div>
            </div>

            {/* 快捷入口 */}
            <div className="mb-4 grid grid-cols-3 gap-2">
              <button
                onClick={() => router.push('/channels')}
                className="p-3 bg-[#0f1117] rounded-xl text-left active:bg-[#23272f]"
              >
                <div className="flex flex-col items-center gap-2">
                  <div className="w-10 h-10 bg-gray-900 rounded-xl flex items-center justify-center text-white shadow-sm">
                    <HashIcon size={18} />
                  </div>
                  <div className="text-center">
                    <p className="text-xs font-medium text-[#f9fafb]">频道</p>
                  </div>
                </div>
              </button>
              
              <button
                onClick={() => router.push('/channel-pro')}
                className="p-3 bg-[#0f1117] rounded-xl text-left active:bg-[#23272f]"
              >
                <div className="flex flex-col items-center gap-2">
                  <div className="w-10 h-10 bg-[#181b22] border border-gray-900 rounded-xl flex items-center justify-center shadow-sm">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-[#f9fafb]">
                      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
                    </svg>
                  </div>
                  <div className="text-center">
                    <p className="text-xs font-medium text-[#f9fafb]">频道por</p>
                  </div>
                </div>
              </button>
              
              <button
                onClick={() => {
                  setSelectedChannel({ id: 0, name: '全部帖子', description: '', icon: null, postCount: 0 });
                  setLoading(true);
                }}
                className="p-3 bg-[#0f1117] rounded-xl text-left active:bg-[#23272f]"
              >
                <div className="flex flex-col items-center gap-2">
                  <div className="w-10 h-10 bg-gray-900 rounded-xl flex items-center justify-center text-white shadow-sm">
                    <BookOpenIcon size={18} />
                  </div>
                  <div className="text-center">
                    <p className="text-xs font-medium text-[#f9fafb]">全部帖子</p>
                  </div>
                </div>
              </button>
            </div>

            {/* 版块网格 */}
            <div className="mb-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-[#6b7280]">版块</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {channels.map((channel) => (
                  <button
                    key={channel.id}
                    onClick={() => handleChannelClick(channel)}
                    className="p-3 bg-[#181b22] border border-[#23272f] rounded-xl text-left active:bg-[#0f1117] active:border-[#2d323c]"
                  >
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 bg-[#23272f] rounded-lg flex items-center justify-center text-[#9ca3af]">
                        {channel.icon}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="text-sm font-medium text-[#f9fafb] truncate">{channel.name}</h3>
                        <p className="text-xs text-[#6b7280] truncate">{channel.description}</p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* 广告位 */}
            <div className="mb-4">
              <AdBanner slotId="categories_top" type="banner" className="rounded-xl overflow-hidden" />
            </div>

            {/* 热门推荐 */}
            <div className="mb-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-[#6b7280]">推荐</span>
                <button 
                  onClick={() => {
                    setSelectedChannel({ id: 0, name: '全部帖子', description: '', icon: null, postCount: 0 });
                    setLoading(true);
                  }}
                  className="text-xs text-[#6b7280]"
                >
                  更多
                </button>
              </div>
              
              {featuredPosts.length > 0 ? (
                <div className="space-y-2">
                  {featuredPosts.map((post) => (
                    <button
                      key={post.id}
                      onClick={() => router.push(`/posts/${post.id}`)}
                      className="w-full p-3 bg-[#0f1117] rounded-xl text-left active:bg-[#23272f]"
                    >
                      <div className="flex items-start gap-3">
                        <div className="flex-1 min-w-0">
                          <h3 className="text-sm font-medium text-[#f9fafb] line-clamp-2 mb-1">{post.title}</h3>
                          <div className="flex items-center gap-2 text-xs text-[#6b7280]">
                            <span>{post.author}</span>
                            <span>·</span>
                            <span>{formatTime(post.createdAt)}</span>
                            <span>·</span>
                            <span>{post.likes} 赞</span>
                          </div>
                        </div>
                        {post.image && (
                          <div className="w-14 h-14 rounded-lg overflow-hidden flex-shrink-0 bg-[#23272f]">
                            <img src={post.image} alt="" className="w-full h-full object-cover" />
                          </div>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="p-6 bg-[#0f1117] rounded-xl text-center">
                  <div className="w-10 h-10 mx-auto mb-2 text-[#6b7280]">
                    <CompassIcon size={24} />
                  </div>
                  <p className="text-sm text-[#6b7280]">暂无内容</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 搜索模式视图 */}
        {searchMode && !selectedChannel && (
          <div className="px-4 pt-4">
            {/* 搜索框 */}
            <div className="flex items-center gap-3 mb-4">
              <div className="flex-1 relative">
                <SearchIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6b7280]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                  placeholder="搜索帖子..."
                  className="w-full pl-9 pr-8 py-2.5 bg-[#23272f] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-gray-300"
                  autoFocus
                />
                {searchQuery && (
                  <button
                    onClick={() => { setSearchQuery(''); setSearchResults([]); }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6b7280] hover:text-[#9ca3af]"
                  >
                    <XIcon size={14} />
                  </button>
                )}
              </div>
              <button
                onClick={handleSearch}
                disabled={isSearching || !searchQuery.trim()}
                className="px-4 py-2.5 bg-gray-900 text-white text-sm font-medium rounded-xl disabled:opacity-50"
              >
                {isSearching ? '...' : '搜索'}
              </button>
              <button
                onClick={toggleSearchMode}
                className="p-2.5 text-[#6b7280] hover:text-[#9ca3af]"
              >
                <XIcon size={18} />
              </button>
            </div>
            
            {/* 搜索结果 */}
            {isSearching ? (
              <PostSkeletonList count={3} />
            ) : searchResults.length > 0 ? (
              <div className="space-y-3">
                {searchResults.map((post) => (
                  <button
                    key={post.id}
                    onClick={() => router.push(`/posts/${post.id}`)}
                    className="w-full p-4 bg-[#181b22] border border-[#23272f] rounded-xl text-left hover:border-[#2d323c] active:bg-[#0f1117] transition-all"
                  >
                    <h3 className="text-sm font-medium text-[#f9fafb] line-clamp-1 mb-1">{post.title}</h3>
                    <p className="text-xs text-[#9ca3af] line-clamp-2 mb-2">{post.content}</p>
                    <div className="flex items-center gap-3 text-xs text-[#6b7280]">
                      <span>{post.authorUsername || post.author}</span>
                      <span>·</span>
                      <span>{formatTime(post.createdAt)}</span>
                      <span>·</span>
                      <span>{post.likes} 赞</span>
                    </div>
                  </button>
                ))}
              </div>
            ) : searchQuery.trim() ? (
              <div className="text-center py-12 bg-[#0f1117] rounded-xl">
                <div className="w-16 h-16 mx-auto mb-4 bg-[#23272f] rounded-full flex items-center justify-center">
                  <SearchIcon size={24} className="text-[#6b7280]" />
                </div>
                <p className="text-[#9ca3af] mb-2">未找到相关帖子</p>
                <p className="text-sm text-[#6b7280]">换个关键词试试</p>
              </div>
            ) : (
              <div className="text-center py-12 bg-[#0f1117] rounded-xl">
                <div className="w-16 h-16 mx-auto mb-4 bg-[#23272f] rounded-full flex items-center justify-center">
                  <SearchIcon size={24} className="text-[#6b7280]" />
                </div>
                <p className="text-[#9ca3af]">输入关键词搜索帖子</p>
              </div>
            )}
          </div>
        )}

        {/* 帖子列表视图 */}
        {selectedChannel && (
          <PullToRefresh onRefresh={handleRefresh} disabled={loading}>
            <div className="px-4 pt-4">
              {/* 话题筛选 */}
              {topics.length > 0 && (
                <div className="mb-3">
                  <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-hide">
                    <button
                      onClick={() => {
                        setSelectedTopic(null);
                        loadPosts(1, selectedChannel);
                      }}
                      className={`flex-shrink-0 px-3 py-1.5 rounded-full text-sm transition-all ${
                        !selectedTopic
                          ? 'bg-gray-900 text-white'
                          : 'bg-[#23272f] text-[#9ca3af] hover:bg-[#2d323c]'
                      }`}
                    >
                      全部
                    </button>
                    {topics.slice(0, 10).map((topic) => (
                      <button
                        key={topic.id}
                        onClick={() => {
                          setSelectedTopic(topic);
                          setLoading(true);
                          loadPosts(1, selectedChannel);
                        }}
                        className={`flex-shrink-0 px-3 py-1.5 rounded-full text-sm transition-all flex items-center gap-1 ${
                          selectedTopic?.id === topic.id
                            ? 'bg-purple-500 text-white'
                            : 'bg-[#23272f] text-[#9ca3af] hover:bg-[#2d323c]'
                        }`}
                      >
                        <HashIcon size={12} />
                        {topic.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              
              {/* 视图切换 */}
              {posts.length > 0 && (
                <div className="flex items-center justify-end mb-3">
                  <div className="lg-soft flex items-center rounded-lg p-0.5 border border-[rgba(255,255,255,0.06)]">
                    <button
                      onClick={() => setViewMode('list')}
                      className={`p-1.5 rounded-md ${
                        viewMode === 'list' ? 'bg-[#181b22] text-[#f9fafb] shadow-sm' : 'text-[#9ca3af]'
                      }`}
                    >
                      <ListIcon size={14} />
                    </button>
                    <button
                      onClick={() => setViewMode('grid')}
                      className={`p-1.5 rounded-md ${
                        viewMode === 'grid' ? 'bg-[#181b22] text-[#f9fafb] shadow-sm' : 'text-[#9ca3af]'
                      }`}
                    >
                      <GridIcon size={14} />
                    </button>
                  </div>
                </div>
              )}

              {loading ? (
                <PostSkeletonList count={3} mode={viewMode} />
              ) : posts.length === 0 ? (
                <div className="text-center py-12">
                  <div className="w-12 h-12 mx-auto mb-3 bg-[#23272f] rounded-xl flex items-center justify-center text-[#6b7280]">
                    <HelpCircleIcon size={20} />
                  </div>
                  <p className="text-[#9ca3af] mb-1">暂无帖子</p>
                  <p className="text-sm text-[#6b7280] mb-3">成为第一个发布的人</p>
                  <button
                    onClick={() => router.push('/publish')}
                    className="px-4 py-2 bg-gray-900 text-white text-sm font-medium rounded-lg"
                  >
                    发布帖子
                  </button>
                </div>
              ) : (
                <div className={viewMode === 'grid' ? 'grid grid-cols-2 gap-2' : 'space-y-2'}>
                  {posts.map((post) => (
                    <div key={post.id}>
                      <PostCard
                        post={post}
                        mode={viewMode}
                        onLike={handleLike}
                        isLiked={likedPosts.has(post.id)}
                        isLiking={likingId === post.id}
                        formatTime={formatTime}
                        getCategoryColor={getCategoryColor}
                      />
                    </div>
                  ))}
                </div>
              )}

              {/* 分页 */}
              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-2 py-6">
                  <button
                    onClick={() => {
                      if (currentPage > 1) {
                        setCurrentPage(currentPage - 1);
                        loadPosts(currentPage - 1);
                      }
                    }}
                    disabled={currentPage === 1}
                    className="px-3 py-1.5 text-sm text-[#9ca3af] disabled:opacity-40"
                  >
                    上一页
                  </button>
                  
                  {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                    let pageNum: number;
                    if (totalPages <= 5) {
                      pageNum = i + 1;
                    } else if (currentPage <= 3) {
                      pageNum = i + 1;
                    } else if (currentPage >= totalPages - 2) {
                      pageNum = totalPages - 4 + i;
                    } else {
                      pageNum = currentPage - 2 + i;
                    }
                    
                    return (
                      <button
                        key={pageNum}
                        onClick={() => {
                          setCurrentPage(pageNum);
                          loadPosts(pageNum);
                        }}
                        className={`w-7 h-7 rounded-lg text-sm ${
                          currentPage === pageNum
                            ? 'bg-gray-900 text-white'
                            : 'text-[#9ca3af]'
                        }`}
                      >
                        {pageNum}
                      </button>
                    );
                  })}
                  
                  <button
                    onClick={() => {
                      if (currentPage < totalPages) {
                        setCurrentPage(currentPage + 1);
                        loadPosts(currentPage + 1);
                      }
                    }}
                    disabled={currentPage === totalPages}
                    className="px-3 py-1.5 text-sm text-[#9ca3af] disabled:opacity-40"
                  >
                    下一页
                  </button>
                </div>
              )}
            </div>
          </PullToRefresh>
        )}
      </div>

      {!isDesktop && <BottomNavigation activeTab="categories" />}
    </div>
    </ResponsiveLayout>
  );
}
