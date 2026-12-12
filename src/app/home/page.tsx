'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import AnnouncementPopup from '@/components/AnnouncementPopup';
import AdBanner from '@/components/AdBanner';

// Drift 浏览器协议域名
const COZE_PROJECT_DOMAIN_DEFAULT = process.env.COZE_PROJECT_DOMAIN_DEFAULT || 'https://example.com';
import WelcomeAnimation, { shouldShowWelcome } from '@/components/welcome-animation';
import PostCard from '@/components/post-card';
import { PostSkeletonList } from '@/components/post-skeleton';
import PullToRefresh from '@/components/PullToRefresh';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import DesktopHome from '@/components/desktop/DesktopHome';
import { useIsDesktop } from '@/hooks/use-device';
import { 
  StarIcon, 
  FilterIcon,
  RefreshIcon,
  CoinIcon,
  CalendarIcon,
  FlameIcon,
  AwardIcon,
  XIcon,
  MegaphoneIcon,
  HelpCircleIcon,
} from '@/components/icons';
import OnlineUsers from '@/components/OnlineUsers';
import LevelBadge from '@/components/level-badge';
import { getLevelByExperience, getLevelProgress, getExperienceToNextLevel } from '@/lib/level-system';
import { ZhongkaoMobileCountdownCard } from '@/components/zhongkao/ZhongkaoTheme';
import KLPBBSLatest from '@/components/KLPBBSLatest';

// 图标组件
function SearchIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <circle cx="11" cy="11" r="8"/>
      <path d="m21 21-4.35-4.35"/>
    </svg>
  );
}

function DriftIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
      <circle cx="12" cy="12" r="10" fill="#4a90d9"/>
      <path d="M12 6v6l4 2" stroke="#fff" strokeWidth="2" strokeLinecap="round"/>
    </svg>
  );
}

function GridIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <rect x="3" y="3" width="7" height="7"/>
      <rect x="14" y="3" width="7" height="7"/>
      <rect x="14" y="14" width="7" height="7"/>
      <rect x="3" y="14" width="7" height="7"/>
    </svg>
  );
}

function ListIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <line x1="8" y1="6" x2="21" y2="6"/>
      <line x1="8" y1="12" x2="21" y2="12"/>
      <line x1="8" y1="18" x2="21" y2="18"/>
      <line x1="3" y1="6" x2="3.01" y2="6"/>
      <line x1="3" y1="12" x2="3.01" y2="12"/>
      <line x1="3" y1="18" x2="3.01" y2="18"/>
    </svg>
  );
}

function ChevronRightIcon({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <path d="m9 18 6-6-6-6"/>
    </svg>
  );
}

function BookmarkIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>
    </svg>
  );
}

function GiftIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <path d="M20 12v10H4V12"/>
      <path d="M2 7h20v5H2z"/>
      <path d="M12 22V7"/>
      <path d="M12 7H7.5a2.5 2.5 0 0 1 0-5C11 2 12 7 12 7z"/>
      <path d="M12 7h4.5a2.5 2.5 0 0 0 0-5C13 2 12 7 12 7z"/>
    </svg>
  );
}

function MusicIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <path d="M9 18V5l12-2v13"/>
      <circle cx="6" cy="18" r="3"/>
      <circle cx="18" cy="16" r="3"/>
    </svg>
  );
}

function MessageSquareIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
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

interface Banner {
  id: number;
  title: string;
  description?: string | null;
  imageUrl: string;
  link?: string | null;
  isActive: boolean;
}

export default function HomePage() {
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const [user, setUser] = useState<any>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isGuest, setIsGuest] = useState(false);
  const [posts, setPosts] = useState<Post[]>([]);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [likedPosts, setLikedPosts] = useState<Set<number>>(new Set());
  const [likingId, setLikingId] = useState<number | null>(null);
  const [currentBannerIndex, setCurrentBannerIndex] = useState(0);
  const [experienceMessage, setExperienceMessage] = useState<string | null>(null);
  
  // 欢迎动画
  const [showWelcome, setShowWelcome] = useState(false);
  
  // 页面动画状态
  const [pageLoaded, setPageLoaded] = useState(false);
  
  // 视图模式
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  
  // 内容标签
  const [contentTab, setContentTab] = useState<'featured' | 'latest' | 'following'>('featured');
  
  // 筛选状态
  const [selectedCategory, setSelectedCategory] = useState<number | null>(null);
  const [adminOnly, setAdminOnly] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  
  // 签到状态
  const [hasSignedInToday, setHasSignedInToday] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  
  // 搜索状态 - 当前页面搜索
  const [searchMode, setSearchMode] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<Post[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  
  // 板块列表
  const categories = [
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

  // 功能入口配置 - 真实功能
  const quickActions = [
    { id: 'sign', label: '每日签到', icon: <CalendarIcon size={20} />, action: () => handleSignIn(), color: 'bg-gradient-to-br from-orange-400 to-amber-500' },
    { id: 'channels', label: '全部版块', icon: <BookmarkIcon size={20} />, path: '/categories', color: 'bg-gradient-to-br from-blue-400 to-indigo-500' },
    { id: 'games', label: '游戏中心', icon: (
      <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><line x1="6" x2="10" y1="11" y2="11" /><line x1="8" x2="8" y1="9" y2="13" /><line x1="15" x2="15.01" y1="12" y2="12" /><line x1="18" x2="18.01" y1="10" y2="10" /><path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59c-.006.052-.01.101-.017.152C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258-.007-.05-.011-.1-.017-.151A4 4 0 0 0 17.32 5z" /></svg>
    ), path: '/games', color: 'bg-gradient-to-br from-amber-400 to-orange-600' },
    { id: 'resources', label: 'MC资源站', icon: <GridIcon size={20} />, path: '/resources', color: 'bg-gradient-to-br from-emerald-400 to-green-600' },
    { id: 'store', label: '积分商城', icon: <GiftIcon size={20} />, path: '/store', color: 'bg-gradient-to-br from-rose-400 to-pink-500' },
    { id: 'music', label: '音乐播放', icon: <MusicIcon size={20} />, path: '/music', color: 'bg-gradient-to-br from-teal-400 to-cyan-500' },
    { id: 'announcements', label: '官方公告', icon: <MegaphoneIcon size={20} />, path: '/announcements', color: 'bg-gradient-to-br from-amber-500 to-yellow-600' },
    { id: 'guide', label: '新手引导', icon: <HelpCircleIcon size={20} />, path: '/guide/welcome', color: 'bg-gradient-to-br from-purple-400 to-violet-500' },
    { id: 'drift', label: 'Drift浏览器', icon: (
      <svg width={20} height={20} viewBox="0 0 16 16" fill="currentColor">
        <circle cx="8" cy="8" r="7" fill="#4a90d9" />
        <path d="M8 3a5 5 0 1 0 0 10A5 5 0 0 0 8 3zm0 8.5a3.5 3.5 0 1 1 0-7 3.5 3.5 0 0 1 0 7z" fill="white" />
        <circle cx="8" cy="8" r="1.5" fill="white" />
      </svg>
    ), action: () => {
      if (token && user) {
        const params = new URLSearchParams({
          domain: COZE_PROJECT_DOMAIN_DEFAULT.replace('https://', ''),
          token: token,
          redirect: encodeURIComponent(`${COZE_PROJECT_DOMAIN_DEFAULT}/home`),
          method: 'jwt',
          storage: 'localStorage',
          tokenKey: 'forum_token',
          once: 'false'
        });
        window.location.href = `drift://auth?${params.toString()}`;
      } else {
        // 未登录时跳转到 Drift 下载页
        window.open('https://github.com/your-org/drift-browser/releases', '_blank');
      }
    }, color: 'bg-gradient-to-br from-blue-400 to-indigo-600' },
  ];

  // 获取用户等级信息
  const levelInfo = getLevelByExperience(user?.experience || 0);
  const levelProgress = getLevelProgress(user?.experience || 0);
  const expToNext = getExperienceToNextLevel(user?.experience || 0);

  // ============== 数据加载 ==============
  const loadPosts = async () => {
    try {
      const params = new URLSearchParams({ limit: '10' });
      if (selectedCategory) {
        params.append('categoryId', selectedCategory.toString());
      }
      if (adminOnly) {
        params.append('adminOnly', 'true');
      }
      
      const response = await fetch(`/api/posts/featured?${params.toString()}`);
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
  };

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadPosts();
  }, [selectedCategory, adminOnly]);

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

  const checkSignInStatus = async () => {
    if (!user?.id) return;
    try {
      const response = await fetch('/api/user/sign-in', {
        headers: { 'Authorization': `Bearer ${user.id}` },
      });
      if (!response.ok) return;
      const data = await response.json();
      if (data.success) setHasSignedInToday(data.hasSignedInToday);
    } catch (error) {
      console.error('检查签到状态失败:', error);
    }
  };

  const handleSignIn = async () => {
    if (signingIn || hasSignedInToday || !user) return;
    setSigningIn(true);
    try {
      const response = await fetch('/api/user/sign-in', {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${user.id}` },
      });
      const data = await response.json();
      if (data.success && data.experienceGained) {
        setExperienceMessage(data.message);
        setHasSignedInToday(true);
        user.experience = data.currentExperience;
        setUser({ ...user });
        localStorage.setItem('user', JSON.stringify(user));
      } else {
        setExperienceMessage(data.error || '今天已经签到过了');
      }
      setTimeout(() => setExperienceMessage(null), 3000);
    } catch (error) {
      setExperienceMessage('签到失败');
      setTimeout(() => setExperienceMessage(null), 3000);
    } finally {
      setSigningIn(false);
    }
  };

  const handleOpenInDrift = () => {
    if (!user) {
      alert('请先登录后再使用 Drift 浏览器快捷登录功能');
      return;
    }
    const domain = window.location.hostname;
    const params = new URLSearchParams({
      domain,
      token: localStorage.getItem('token') || '',
      redirect: encodeURIComponent(window.location.href),
      method: 'jwt',
      storage: 'localStorage',
      tokenKey: 'token',
    });
    window.location.href = `drift://auth?${params.toString()}`;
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

  const loadBanners = async () => {
    try {
      const response = await fetch('/api/banners');
      const data = await response.json();
      if (data.success && data.banners?.length > 0) {
        setBanners(data.banners);
      } else {
        setBanners([]);
      }
    } catch (error) {
      console.error('加载横幅失败:', error);
      setBanners([]);
    }
  };

  // ============== 交互处理 ==============
  const handleLike = async (postId: number, event: React.MouseEvent) => {
    event.stopPropagation();
    if (!user || isGuest) {
      localStorage.removeItem('guest_mode');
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
    loadPosts();
  }, [selectedCategory, adminOnly]);

  useEffect(() => {
    const interval = setInterval(() => {
      if (banners.length > 1) {
        setCurrentBannerIndex((prev) => (prev + 1) % banners.length);
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [banners.length]);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    const savedToken = localStorage.getItem('token');
    const guestMode = localStorage.getItem('guest_mode');
    
    if (userStr && savedToken) {
      setUser(JSON.parse(userStr));
      setToken(savedToken);
    } else if (guestMode === 'true') {
      setIsGuest(true);
    }
    
    if (userStr && shouldShowWelcome()) {
      setShowWelcome(true);
    }
    
    loadPosts();
    loadBanners();
    setTimeout(() => {
      if (userStr) {
        loadLikedPosts();
        checkSignInStatus();
      }
      setPageLoaded(true);
    }, 0);
  }, [router]);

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
      '模组交流': 'bg-[#23272f] text-[#e5e7eb]',
      '技术交流': 'bg-blue-500/10 text-blue-300',
      '资源分享': 'bg-green-500/10 text-green-300',
      '闲聊': 'bg-pink-500/10 text-pink-300',
      '杂谈': 'bg-purple-500/10 text-purple-300',
      '剪辑交流': 'bg-orange-500/10 text-orange-300',
      '3D建模': 'bg-cyan-500/10 text-cyan-300',
      '建筑交流': 'bg-amber-500/10 text-amber-300',
      '指令交流': 'bg-indigo-500/10 text-indigo-300',
      '求助': 'bg-red-500/10 text-red-300',
    };
    return colors[category] || 'bg-[#23272f] text-[#e5e7eb]';
  };

  // ============== 渲染 ==============

  // Desktop: use dedicated desktop home component
  if (isDesktop) {
    return (
      <ResponsiveLayout user={user} title="首页">
        {isGuest && (
          <div className="sticky top-0 z-50 lg-topbar">
            <div className="px-6 py-2.5 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <svg className="w-4 h-4 text-[#6b7280]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </svg>
                <span className="text-xs font-medium">访客模式</span>
                <span className="text-[11px] text-[#6b7280]">登录解锁完整体验</span>
              </div>
              <button
                onClick={() => {
                  localStorage.removeItem('guest_mode');
                  router.push('/login');
                }}
                className="px-3 py-1 text-[11px] font-medium bg-[#181b22] text-[#f9fafb] rounded-full hover:bg-[#23272f] transition-colors"
              >
                登录
              </button>
            </div>
          </div>
        )}
        <DesktopHome user={user} isGuest={isGuest} />
      </ResponsiveLayout>
    );
  }

  // Mobile: existing mobile layout
  return (
    <div className="min-h-screen bg-[#0f1117] pb-20">
      {/* 访客模式提示栏 */}
      {isGuest && (
        <div className="sticky top-0 z-50 lg-topbar">
          <div className="max-w-2xl mx-auto px-4 py-2.5 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <svg className="w-4 h-4 text-[#6b7280]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
              </svg>
              <span className="text-xs font-medium">访客模式</span>
              <span className="text-[11px] text-[#6b7280] hidden sm:inline">登录解锁完整体验</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  localStorage.removeItem('guest_mode');
                  router.push('/login');
                }}
                className="px-3 py-1 text-[11px] font-medium bg-[#181b22] text-[#f9fafb] rounded-full hover:bg-[#23272f] transition-colors"
              >
                登录
              </button>
              <button
                onClick={() => {
                  localStorage.removeItem('guest_mode');
                  router.push('/login');
                }}
                className="p-1 text-[#6b7280] hover:text-white transition-colors"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      )}
      
      {/* 公告弹窗 */}
      <AnnouncementPopup />
      
      {/* 欢迎动画 */}
      <WelcomeAnimation 
        show={showWelcome} 
        onComplete={() => setShowWelcome(false)} 
      />
      
      {/* 顶部导航栏 - 简约现代风格 */}
      <header 
        className="sticky top-0 z-40 lg-topbar"
        style={{
          opacity: pageLoaded ? 1 : 0,
          transform: pageLoaded ? 'translateY(0)' : 'translateY(-20px)',
          filter: pageLoaded ? 'blur(0)' : 'blur(8px)',
          transition: 'all 0.6s cubic-bezier(0.16, 1, 0.3, 1)',
        }}
      >
        <div className="max-w-2xl mx-auto px-4 py-3">
          <div className="flex items-center gap-3">
            {/* Logo */}
            <div className="flex items-center gap-2">
              <img 
                src="/assets/logo.webp" 
                alt="Logo" 
                className="w-8 h-8 object-contain"
              />
              <span className="font-bold text-[#f9fafb]">社区</span>
            </div>
            
            {/* 搜索框 - 当前页面搜索 */}
            {searchMode ? (
              <div className="flex-1 flex items-center gap-2">
                <div className="flex-1 relative">
                  <SearchIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6b7280]" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                    placeholder="搜索帖子..."
                    className="w-full pl-9 pr-8 py-2 bg-[#23272f] rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-gray-300"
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
                  className="px-3 py-1.5 bg-gray-900 text-white text-sm font-medium rounded-full disabled:opacity-50"
                >
                  {isSearching ? '...' : '搜索'}
                </button>
                <button
                  onClick={toggleSearchMode}
                  className="p-2 text-[#6b7280] hover:text-[#9ca3af]"
                >
                  <XIcon size={18} />
                </button>
              </div>
            ) : (
              <div 
                className="flex-1 flex items-center gap-2 bg-[#23272f] rounded-full px-4 py-2 cursor-pointer hover:bg-[#2d323c] active:scale-[0.98] transition-all duration-200"
                onClick={toggleSearchMode}
              >
                <SearchIcon size={16} className="text-[#6b7280]" />
                <span className="text-sm text-[#6b7280]">搜索</span>
              </div>
            )}
            
            {/* 火币数量 */}
            {!isGuest && (
              <button 
                onClick={() => router.push('/fire-coins')}
                className="flex items-center gap-1.5 px-3 py-2 bg-gradient-to-r from-orange-50 to-amber-50 rounded-full border border-orange-500/20 hover:from-orange-100 hover:to-amber-100 transition-all active:scale-95"
              >
                <CoinIcon size={14} className="text-orange-500" />
                <span className="text-xs font-bold text-orange-400">{user?.contribution_points || 0}</span>
              </button>
            )}
            
            {/* 在线人数 */}
            <OnlineUsers userId={user?.id} />
          </div>
        </div>
      </header>

      {/* 主内容区域 */}
      <div className="max-w-2xl mx-auto">
        {/* 中考主题倒计时卡片 */}
        <ZhongkaoMobileCountdownCard />

        {/* 经验提示 */}
        {experienceMessage && (
          <div 
            className="fixed top-20 left-1/2 -translate-x-1/2 z-50"
            style={{ animation: 'bounceIn 0.5s cubic-bezier(0.16, 1, 0.3, 1)' }}
          >
            <div className="bg-gradient-to-r from-green-500 to-emerald-500 text-white px-5 py-2.5 rounded-full shadow-lg text-sm font-medium">
              {experienceMessage}
            </div>
          </div>
        )}

        {/* 活动横幅 / 签到横幅 */}
        <div
          data-layout-element="home_banner"
          className="px-4 pt-4"
          style={{
            opacity: pageLoaded ? 1 : 0,
            transform: pageLoaded ? 'scale(1)' : 'scale(0.95)',
            filter: pageLoaded ? 'blur(0)' : 'blur(4px)',
            transition: 'all 0.6s cubic-bezier(0.16, 1, 0.3, 1) 0.1s',
          }}
        >
          {banners.length > 0 ? (
            <div
              onClick={() => banners[currentBannerIndex].link && router.push(banners[currentBannerIndex].link!)}
              className="relative aspect-[2.5/1] rounded-2xl overflow-hidden bg-gray-900 cursor-pointer group"
            >
              {banners[currentBannerIndex].imageUrl && (
                <div
                  className="absolute inset-0 bg-cover bg-center transition-transform duration-700 group-hover:scale-105"
                  style={{ backgroundImage: `url(${banners[currentBannerIndex].imageUrl})` }}
                >
                  <div className="absolute inset-0 bg-gradient-to-r from-black/60 via-black/30 to-transparent" />
                </div>
              )}
              <div className="absolute inset-0 flex items-center px-5">
                <div className="max-w-[60%]">
                  <div className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-orange-500 rounded text-[10px] font-bold text-white mb-2">
                    <FlameIcon size={10} />
                    活动
                  </div>
                  <h2 className="text-lg font-bold text-white mb-1 drop-shadow-md line-clamp-1">
                    {banners[currentBannerIndex].title}
                  </h2>
                  {banners[currentBannerIndex].description && (
                    <p className="text-xs text-white/80 line-clamp-1">{banners[currentBannerIndex].description}</p>
                  )}
                  <button className="mt-3 px-4 py-1.5 bg-orange-500 text-white text-xs font-medium rounded-full hover:bg-orange-600 active:scale-95 transition-all">
                    立即参与
                  </button>
                </div>
              </div>
              {banners.length > 1 && (
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
                  {banners.map((_, index) => (
                    <button
                      key={index}
                      onClick={(e) => { e.stopPropagation(); setCurrentBannerIndex(index); }}
                      className={`h-1.5 rounded-full transition-all ${
                        index === currentBannerIndex ? 'w-5 bg-orange-500' : 'w-1.5 bg-[#181b22]/50'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
          ) : isGuest ? (
            /* 访客模式 - 登录引导卡片 */
            <div className="relative aspect-[2.5/1] rounded-2xl overflow-hidden bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900">
              <div className="absolute inset-0 overflow-hidden">
                <div className="absolute -top-20 -right-20 w-40 h-40 bg-gray-700/30 rounded-full blur-3xl" />
                <div className="absolute -bottom-20 -left-20 w-40 h-40 bg-gray-600/20 rounded-full blur-3xl" />
              </div>
              <div className="absolute inset-0 flex items-center justify-between px-6">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-gray-700 rounded text-[10px] font-bold text-white mb-2">
                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                    访客模式
                  </div>
                  <h2 className="text-xl font-bold text-white mb-1">
                    加入方块社区
                  </h2>
                  <p className="text-sm text-white/70">
                    登录解锁发帖、评论、签到等完整功能
                  </p>
                </div>
                <button 
                  onClick={() => {
                    localStorage.removeItem('guest_mode');
                    router.push('/login');
                  }}
                  className="px-6 py-3 rounded-xl text-sm font-medium bg-[#181b22] text-[#f9fafb] hover:bg-[#23272f] active:scale-95 transition-all shadow-lg"
                >
                  立即登录
                </button>
              </div>
            </div>
          ) : (
            /* 签到横幅 */
            <div 
              className="relative aspect-[2.5/1] rounded-2xl overflow-hidden bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900 cursor-pointer group"
              onClick={handleSignIn}
            >
              {/* 装饰元素 */}
              <div className="absolute inset-0 overflow-hidden">
                <div className="absolute -top-20 -right-20 w-40 h-40 bg-orange-500/30 rounded-full blur-3xl" style={{ animation: 'pulse 3s ease-in-out infinite' }} />
                <div className="absolute -bottom-20 -left-20 w-40 h-40 bg-amber-500/20 rounded-full blur-3xl" style={{ animation: 'pulse 3s ease-in-out infinite 1s' }} />
              </div>
              
              <div className="absolute inset-0 flex items-center justify-between px-6">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-orange-500 rounded text-[10px] font-bold text-white mb-2">
                    <AwardIcon size={10} />
                    每日签到
                  </div>
                  <h2 className="text-xl font-bold text-white mb-1">
                    {hasSignedInToday ? '今日已签到' : '签到获取经验值'}
                  </h2>
                  <p className="text-sm text-white/70">
                    {hasSignedInToday ? '明天再来哦~' : '每日签到可获得3经验值'}
                  </p>
                  
                  {/* 用户等级进度 */}
                  {user && (
                    <div className="mt-3 flex items-center gap-3">
                      <LevelBadge points={user?.experience || 0} size="small" />
                      <div className="flex-1 max-w-32">
                        <div className="h-1.5 bg-[#181b22]/20 rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-gradient-to-r from-orange-400 to-amber-400 rounded-full transition-all duration-500"
                            style={{ width: `${levelProgress}%` }}
                          />
                        </div>
                      </div>
                      <span className="text-xs text-white/60">{user?.experience || 0} exp</span>
                    </div>
                  )}
                </div>
                
                {/* 签到按钮 */}
                <button 
                  onClick={(e) => { e.stopPropagation(); handleSignIn(); }}
                  disabled={signingIn || hasSignedInToday}
                  className={`
                    px-6 py-3 rounded-xl text-sm font-medium transition-all
                    ${hasSignedInToday
                      ? 'bg-[#181b22]/10 text-white/50 cursor-not-allowed'
                      : 'bg-orange-500 text-white hover:bg-orange-600 active:scale-95 shadow-lg shadow-orange-500/30'
                    }
                  `}
                >
                  {signingIn ? '签到中...' : hasSignedInToday ? '已签到' : '立即签到'}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 功能快捷入口 */}
        <div 
          className="px-4 py-4"
          style={{
            opacity: pageLoaded ? 1 : 0,
            transform: pageLoaded ? 'translateY(0)' : 'translateY(20px)',
            transition: 'all 0.5s cubic-bezier(0.16, 1, 0.3, 1) 0.15s',
          }}
        >
          <div className="grid grid-cols-4 gap-3">
            {(isGuest ? quickActions.filter(a => a.id !== 'sign' && a.id !== 'drift') : quickActions).map((action, index) => (
              <button
                key={action.id}
                onClick={() => {
                  if (action.action) action.action();
                  else if (action.path) router.push(action.path);
                }}
                className="flex flex-col items-center gap-2 py-3.5 rounded-2xl bg-[#181b22] border border-[#23272f]/50 hover:border-[#2d323c] hover:bg-[#1a1f2b] active:scale-95 transition-all duration-300 group"
                style={{
                  opacity: pageLoaded ? 1 : 0,
                  transform: pageLoaded ? 'scale(1)' : 'scale(0.8)',
                  transition: 'all 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
                  transitionDelay: `${0.2 + index * 0.05}s`,
                }}
              >
                <div className={`w-11 h-11 rounded-xl ${action.color} flex items-center justify-center text-white shadow-lg shadow-black/20 group-hover:scale-110 transition-transform duration-300`}>
                  {action.icon}
                </div>
                <span className="text-[11px] font-medium text-[#e5e7eb] group-hover:text-[#f9fafb] transition-colors">{action.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* 首页广告 */}
        <div 
          className="px-4 pb-2"
          style={{
            opacity: pageLoaded ? 1 : 0,
            transition: 'all 0.5s ease 0.25s',
          }}
        >
          <AdBanner slotId="home_top" type="banner" className="rounded-xl overflow-hidden" />
        </div>

        {/* 苦力怕论坛最新帖子 */}
        <div 
          className="px-4 pb-3"
          style={{
            opacity: pageLoaded ? 1 : 0,
            transform: pageLoaded ? 'translateY(0)' : 'translateY(10px)',
            transition: 'all 0.5s cubic-bezier(0.16, 1, 0.3, 1) 0.28s',
          }}
        >
          <KLPBBSLatest variant="mobile" maxItems={8} />
        </div>

        {/* 内容分区标签 */}
        <div 
          className="px-4 py-2"
          style={{
            opacity: pageLoaded ? 1 : 0,
            transform: pageLoaded ? 'translateY(0)' : 'translateY(10px)',
            transition: 'all 0.5s cubic-bezier(0.16, 1, 0.3, 1) 0.3s',
          }}
        >
          <div className="flex items-center justify-between">
            <div className="flex bg-[#181b22] border border-[#23272f]/50 rounded-xl p-1">
              {[
                { key: 'featured', label: '精选' },
                { key: 'latest', label: '最新' },
                { key: 'following', label: '关注' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setContentTab(tab.key as any)}
                  className={`px-4 py-2 text-sm font-medium rounded-lg transition-all duration-300 ${
                    contentTab === tab.key
                      ? 'bg-[#f59e0b] text-[#0f1117] shadow-sm'
                      : 'text-[#9ca3af] hover:text-[#e5e7eb]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            
            {/* 操作按钮组 */}
            <div className="flex items-center gap-1">
              {/* 视图切换 - iOS风格分段控件 */}
              <div className="relative lg-soft flex items-center rounded-lg p-0.5 border border-[rgba(255,255,255,0.06)]">
                {/* 滑动指示器 */}
                <div 
                  className="absolute top-0.5 bottom-0.5 bg-[#181b22] rounded-md shadow-sm transition-all duration-300 ease-out-expo"
                  style={{
                    left: viewMode === 'list' ? '2px' : 'calc(50% - 2px)',
                    width: 'calc(50% - 4px)',
                  }}
                />
                <button
                  onClick={() => setViewMode('list')}
                  className={`relative z-10 p-1.5 rounded-md transition-colors duration-200 ${
                    viewMode === 'list' ? 'text-[#f9fafb]' : 'text-[#9ca3af]'
                  }`}
                >
                  <ListIcon size={14} />
                </button>
                <button
                  onClick={() => setViewMode('grid')}
                  className={`relative z-10 p-1.5 rounded-md transition-colors duration-200 ${
                    viewMode === 'grid' ? 'text-[#f9fafb]' : 'text-[#9ca3af]'
                  }`}
                >
                  <GridIcon size={14} />
                </button>
              </div>
              
              <button
                onClick={() => setShowFilters(!showFilters)}
                className={`p-2 rounded-lg transition-all duration-200 active:scale-90 ${
                  showFilters || selectedCategory || adminOnly
                    ? 'bg-gray-900 text-white'
                    : 'bg-[#23272f] text-[#9ca3af] hover:bg-[#2d323c]'
                }`}
              >
                <FilterIcon size={14} />
              </button>
              
              <button
                onClick={handleRefresh}
                disabled={refreshing}
                className="p-2 bg-[#23272f] text-[#9ca3af] hover:bg-[#2d323c] rounded-lg transition-colors active:scale-90"
              >
                <RefreshIcon size={14} className={refreshing ? 'animate-spin' : ''} />
              </button>
            </div>
          </div>
          
          {/* 筛选面板 */}
          {showFilters && (
            <div 
              className="mt-3 p-3 bg-[#181b22] rounded-xl border border-[#23272f] space-y-3"
              style={{ animation: 'fadeInDown 0.3s ease-out' }}
            >
              <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
                {categories.map((cat) => (
                  <button
                    key={cat.id || 'all'}
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`flex-shrink-0 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                      selectedCategory === cat.id
                        ? 'bg-gray-900 text-white'
                        : 'bg-[#23272f] text-[#9ca3af] hover:bg-[#2d323c]'
                    }`}
                  >
                    {cat.icon} {cat.name}
                  </button>
                ))}
              </div>
              
              <label className="flex items-center justify-between py-1">
                <span className="text-xs text-[#9ca3af]">仅管理员帖子</span>
                <button
                  onClick={() => setAdminOnly(!adminOnly)}
                  className={`relative w-9 h-5 rounded-full transition-colors ${
                    adminOnly ? 'bg-gray-900' : 'bg-[#2d323c]'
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
        </div>

        {/* 搜索结果 / 帖子列表 */}
        <PullToRefresh onRefresh={handleRefresh} disabled={loading || searchMode}>
          <div className="px-4 pt-2">
            {/* 搜索模式下的结果展示 */}
            {searchMode ? (
              isSearching ? (
                <PostSkeletonList count={3} mode={viewMode} />
              ) : searchResults.length > 0 ? (
                <div className={viewMode === 'grid' ? 'grid grid-cols-2 gap-3' : 'space-y-3'}>
                  {searchResults.map((post, index) => (
                    <div 
                      key={post.id} 
                      style={{
                        opacity: pageLoaded ? 1 : 0,
                        transform: pageLoaded ? 'translateY(0)' : 'translateY(20px)',
                        transition: 'all 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
                        transitionDelay: `${index * 0.05}s`,
                      }}
                    >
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
              ) : searchQuery.trim() ? (
                <div className="text-center py-12 lg-card rounded-2xl">
                  <div className="w-16 h-16 mx-auto mb-4 bg-[#23272f] rounded-2xl flex items-center justify-center">
                    <SearchIcon size={24} className="text-[#6b7280]" />
                  </div>
                  <p className="text-[#9ca3af] mb-2">未找到相关帖子</p>
                  <p className="text-sm text-[#6b7280]">换个关键词试试</p>
                </div>
              ) : (
                <div className="text-center py-12 lg-card rounded-2xl">
                  <div className="w-16 h-16 mx-auto mb-4 bg-[#23272f] rounded-2xl flex items-center justify-center">
                    <SearchIcon size={24} className="text-[#6b7280]" />
                  </div>
                  <p className="text-[#9ca3af]">输入关键词搜索帖子</p>
                </div>
              )
            ) : loading ? (
              <PostSkeletonList count={3} mode={viewMode} />
            ) : posts.length === 0 ? (
              <div 
                className="text-center py-12 lg-card rounded-2xl"
                style={{ animation: 'fadeInUp 0.4s ease-out' }}
              >
                <div className="w-16 h-16 mx-auto mb-4 bg-[#23272f] rounded-2xl flex items-center justify-center">
                  <StarIcon size={24} className="text-[#6b7280]" />
                </div>
                <p className="text-[#9ca3af] mb-3">暂无内容</p>
                <button
                  onClick={() => router.push('/categories')}
                  className="px-4 py-2 bg-gray-900 text-white text-sm font-medium rounded-lg hover:bg-gray-800 transition-colors active:scale-95"
                >
                  浏览全部
                </button>
              </div>
            ) : (
              <div className={viewMode === 'grid' ? 'grid grid-cols-2 gap-3' : 'space-y-3'}>
                {posts.map((post, index) => (
                  <div 
                    key={post.id} 
                    style={{
                      opacity: pageLoaded ? 1 : 0,
                      transform: pageLoaded ? 'translateY(0)' : 'translateY(20px)',
                      transition: 'all 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
                      transitionDelay: `${0.35 + index * 0.05}s`,
                    }}
                  >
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
          </div>

          <div className="h-4" />
        </PullToRefresh>
      </div>

      <BottomNavigation activeTab="home" />
      
      {/* 浮动聊天按钮 */}
      <button
        onClick={() => router.push('/chat')}
        className="fixed bottom-24 right-4 z-40 w-14 h-14 rounded-full bg-gradient-to-br from-amber-500 to-orange-600 shadow-lg shadow-amber-500/30 flex items-center justify-center hover:scale-110 active:scale-95 transition-transform"
        style={{ animation: 'chatButtonPulse 2s ease-in-out infinite' }}
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
        </svg>
        <span className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 rounded-full text-white text-[10px] font-bold flex items-center justify-center">
          !
        </span>
      </button>
      
      {/* CSS动画 */}
      <style jsx global>{`
        @keyframes bounceIn {
          0% {
            opacity: 0;
            transform: translateX(-50%) scale(0.3);
          }
          50% {
            transform: translateX(-50%) scale(1.05);
          }
          70% {
            transform: translateX(-50%) scale(0.9);
          }
          100% {
            opacity: 1;
            transform: translateX(-50%) scale(1);
          }
        }
        @keyframes fadeInDown {
          from {
            opacity: 0;
            transform: translateY(-10px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @keyframes fadeInUp {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @keyframes pulse {
          0%, 100% {
            opacity: 0.3;
            transform: scale(1);
          }
          50% {
            opacity: 0.5;
            transform: scale(1.1);
          }
        }
        @keyframes chatButtonPulse {
          0%, 100% {
            box-shadow: 0 4px 12px rgba(245, 158, 11, 0.3);
          }
          50% {
            box-shadow: 0 4px 20px rgba(245, 158, 11, 0.5);
          }
        }
      `}</style>
    </div>
  );
}
