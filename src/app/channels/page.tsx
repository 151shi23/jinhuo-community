'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import { 
  ChevronLeftIcon, 
  SearchIcon, 
  PlusIcon, 
  ChannelIcon,
  FlameIcon,
  ChevronRightIcon,
} from '@/components/icons';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

interface Channel {
  id: number;
  name: string;
  description?: string;
  iconUrl?: string;
  creatorId: number;
  creatorUsername?: string;
  isOfficial: boolean;
  postCount: number;
  todayPostCount: number;
  createdAt: string;
  isAdmin?: boolean;
}

export default function ChannelsPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [isVisible, setIsVisible] = useState(false);
  const pageRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [isScrolling, setIsScrolling] = useState(false);
  const scrollTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/login');
      return;
    }
    const userData = JSON.parse(userStr);
    setUser(userData);
    loadChannels(userData);
    
    // 页面进入动画
    requestAnimationFrame(() => {
      setIsVisible(true);
    });
  }, [router]);

  useEffect(() => {
    if (user) loadChannels(user);
  }, [searchQuery, user]);

  // 滚动动态模糊
  const handleScroll = useCallback(() => {
    setIsScrolling(true);
    if (scrollTimeoutRef.current) {
      clearTimeout(scrollTimeoutRef.current);
    }
    scrollTimeoutRef.current = setTimeout(() => {
      setIsScrolling(false);
    }, 150);
  }, []);

  useEffect(() => {
    const scrollContainer = scrollRef.current;
    if (scrollContainer) {
      scrollContainer.addEventListener('scroll', handleScroll, { passive: true });
      return () => scrollContainer.removeEventListener('scroll', handleScroll);
    }
  }, [handleScroll]);

  const loadChannels = async (userData: any) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (searchQuery) params.append('search', searchQuery);
      params.append('userId', userData?.id || '');
      
      const response = await fetch(`/api/channels?${params.toString()}`);
      const data = await response.json();
      if (data.success) setChannels(data.channels);
    } catch (error) {
      console.error('加载频道失败:', error);
    } finally {
      setLoading(false);
    }
  };

  // 分离官方频道和用户频道
  const officialChannels = channels.filter(ch => ch.isOfficial);
  const userChannels = channels.filter(ch => !ch.isOfficial);

  // 卡片点击处理
  const handleCardClick = (e: React.MouseEvent, channelId: number) => {
    // 创建涟漪效果
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const size = Math.max(rect.width, rect.height) * 2;
    
    const ripple = document.createElement('span');
    ripple.style.cssText = `
      position: absolute;
      width: ${size}px;
      height: ${size}px;
      left: ${x - size / 2}px;
      top: ${y - size / 2}px;
      border-radius: 50%;
      background: rgba(0, 0, 0, 0.06);
      transform: scale(0);
      animation: rippleExpand 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      pointer-events: none;
    `;
    
    (e.currentTarget as HTMLElement).appendChild(ripple);
    ripple.addEventListener('animationend', () => ripple.remove());
    
    setTimeout(() => router.push(`/channels/${channelId}`), 120);
  };

  return (
    <ResponsiveLayout user={user} title="频道列表" showRightPanel={false}>
    <div 
      ref={pageRef}
      className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0"
      style={{
        opacity: isVisible ? 1 : 0,
        transform: isVisible ? 'translateX(0) scale(1)' : 'translateX(40px) scale(0.98)',
        filter: isVisible ? 'blur(0)' : 'blur(8px)',
        transition: 'all 0.5s cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      {/* 顶部导航 - 高斯模糊增强 */}
      <header className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-2xl mx-auto px-4 h-12 flex items-center justify-between">
          <button 
            onClick={() => router.back()} 
            className="flex items-center gap-1 text-[#9ca3af] hover:text-[#f9fafb] active:scale-90"
            style={{ transition: 'transform 150ms cubic-bezier(0.34, 1.56, 0.64, 1)' }}
          >
            <ChevronLeftIcon size={20} />
          </button>
          <h1 className="text-base font-semibold text-[#f9fafb]">频道</h1>
          <button
            onClick={() => router.push('/channels/create')}
            className="text-sm font-medium text-[#f9fafb] hover:text-[#e5e7eb] active:scale-90 transition-all duration-150"
          >
            创建
          </button>
        </div>
      </header>

      {/* 可滚动内容区域 */}
      <div 
        ref={scrollRef}
        className="overflow-y-auto"
        style={{
          filter: isScrolling ? 'blur(0.5px)' : 'blur(0)',
          transition: 'filter 0.15s ease-out',
        }}
      >
        {/* 搜索栏 */}
        <div 
          className="px-4 py-3"
          style={{
            opacity: isVisible ? 1 : 0,
            transform: isVisible ? 'translateY(0)' : 'translateY(-10px)',
            filter: isVisible ? 'blur(0)' : 'blur(4px)',
            transition: 'all 0.4s cubic-bezier(0.16, 1, 0.3, 1) 0.1s',
          }}
        >
          <div className="relative">
            <SearchIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6b7280]" />
            <input
              type="text"
              placeholder="搜索频道..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 bg-[#181b22] border border-[#23272f] rounded-xl text-sm focus:outline-none focus:border-[#2d323c] focus:ring-2 focus:ring-gray-100 transition-all duration-200"
            />
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <div className="w-8 h-8 border-2 border-[#2d323c] border-t-gray-900 rounded-full animate-spin" />
          </div>
        ) : (
          <div className="px-4 space-y-6">
            {/* 官方频道 */}
            {officialChannels.length > 0 && (
              <div
                style={{
                  opacity: isVisible ? 1 : 0,
                  transform: isVisible ? 'translateX(0)' : 'translateX(-20px)',
                  filter: isVisible ? 'blur(0)' : 'blur(4px)',
                  transition: 'all 0.45s cubic-bezier(0.16, 1, 0.3, 1) 0.15s',
                }}
              >
                <h2 className="text-xs font-medium text-[#9ca3af] uppercase tracking-wider mb-3">官方频道</h2>
                <div className="space-y-2">
                  {officialChannels.map((channel, index) => (
                    <div
                      key={channel.id}
                      onClick={(e) => handleCardClick(e, channel.id)}
                      className="relative overflow-hidden lg-card rounded-2xl p-4 cursor-pointer 
                        hover:border-[#2d323c] hover:shadow-lg active:scale-[0.98] 
                        transition-all duration-300 ease-out group"
                      style={{
                        opacity: isVisible ? 1 : 0,
                        transform: isVisible ? 'translateX(0) scale(1)' : 'translateX(30px) scale(0.95)',
                        filter: isVisible ? 'blur(0)' : 'blur(6px)',
                        transition: 'all 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
                        transitionDelay: `${0.2 + index * 0.05}s`,
                      }}
                    >
                      <div className="flex items-center gap-3">
                        <div 
                          className="w-12 h-12 rounded-xl bg-gray-900 flex items-center justify-center text-white shadow-sm overflow-hidden
                            group-hover:scale-105 transition-transform duration-300"
                        >
                          {channel.iconUrl ? (
                            <img src={channel.iconUrl} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <ChannelIcon size={20} />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm font-semibold text-[#f9fafb] truncate">{channel.name}</h3>
                            <span className="text-[10px] px-1.5 py-0.5 bg-[#23272f] text-[#9ca3af] rounded">官方</span>
                          </div>
                          <p className="text-xs text-[#9ca3af] mt-0.5 truncate">{channel.description || '暂无描述'}</p>
                          <div className="flex items-center gap-3 mt-1.5 text-xs text-[#6b7280]">
                            <span>{channel.postCount} 帖子</span>
                            {channel.todayPostCount > 0 && (
                              <span className="text-orange-500 flex items-center gap-0.5">
                                <FlameIcon size={10} /> 今日 {channel.todayPostCount}
                              </span>
                            )}
                          </div>
                        </div>
                        <ChevronRightIcon 
                          size={16} 
                          className="text-[#6b7280] group-hover:text-[#6b7280] group-hover:translate-x-0.5 transition-all duration-200" 
                        />
                      </div>
                      {/* 悬停高光 */}
                      <div 
                        className="absolute inset-0 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                        style={{
                          background: 'linear-gradient(135deg, rgba(255,255,255,0.3) 0%, transparent 50%)',
                        }}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 用户频道 */}
            {userChannels.length > 0 && (
              <div
                style={{
                  opacity: isVisible ? 1 : 0,
                  transform: isVisible ? 'translateX(0)' : 'translateX(-20px)',
                  filter: isVisible ? 'blur(0)' : 'blur(4px)',
                  transition: 'all 0.45s cubic-bezier(0.16, 1, 0.3, 1) 0.25s',
                }}
              >
                <h2 className="text-xs font-medium text-[#9ca3af] uppercase tracking-wider mb-3">
                  全部频道 ({userChannels.length})
                </h2>
                <div className="grid grid-cols-2 gap-2">
                  {userChannels.map((channel, index) => (
                    <div
                      key={channel.id}
                      onClick={(e) => handleCardClick(e, channel.id)}
                      className="relative overflow-hidden lg-card rounded-2xl p-4 cursor-pointer 
                        hover:border-[#2d323c] hover:shadow-lg active:scale-[0.98] 
                        transition-all duration-300 ease-out group"
                      style={{
                        opacity: isVisible ? 1 : 0,
                        transform: isVisible ? 'translateY(0) scale(1)' : 'translateY(20px) scale(0.95)',
                        filter: isVisible ? 'blur(0)' : 'blur(6px)',
                        transition: 'all 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
                        transitionDelay: `${0.3 + index * 0.03}s`,
                      }}
                    >
                      <div 
                        className="w-10 h-10 rounded-xl bg-[#23272f] flex items-center justify-center text-[#9ca3af] mb-3 overflow-hidden
                          group-hover:scale-105 group-hover:bg-[#2d323c] transition-all duration-300"
                      >
                        {channel.iconUrl ? (
                          <img src={channel.iconUrl} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <ChannelIcon size={18} />
                        )}
                      </div>
                      <h3 className="text-sm font-semibold text-[#f9fafb] truncate">{channel.name}</h3>
                      <p className="text-xs text-[#9ca3af] mt-0.5 truncate">{channel.description || '暂无描述'}</p>
                      <div className="flex items-center gap-2 mt-2 text-xs text-[#6b7280]">
                        <span>{channel.postCount}</span>
                        {channel.todayPostCount > 0 && (
                          <span className="text-orange-500">{channel.todayPostCount} 今日</span>
                        )}
                        {channel.isAdmin && (
                          <span className="text-[10px] px-1.5 py-0.5 bg-gray-900 text-white rounded">管理</span>
                        )}
                      </div>
                      {/* 悬停高光 */}
                      <div 
                        className="absolute inset-0 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-300"
                        style={{
                          background: 'linear-gradient(135deg, rgba(255,255,255,0.4) 0%, transparent 50%)',
                        }}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 无频道提示 */}
            {channels.length === 0 && !loading && (
              <div 
                className="text-center py-12"
                style={{
                  opacity: isVisible ? 1 : 0,
                  transform: isVisible ? 'scale(1)' : 'scale(0.9)',
                  filter: isVisible ? 'blur(0)' : 'blur(4px)',
                  transition: 'all 0.4s cubic-bezier(0.16, 1, 0.3, 1) 0.2s',
                }}
              >
                <div className="w-16 h-16 mx-auto mb-4 bg-[#23272f] rounded-2xl flex items-center justify-center">
                  <ChannelIcon size={24} className="text-[#6b7280]" />
                </div>
                <p className="text-[#9ca3af] mb-3">
                  {searchQuery ? '未找到匹配的频道' : '还没有频道'}
                </p>
                {!searchQuery && (
                  <button
                    onClick={() => router.push('/channels/create')}
                    className="px-6 py-2.5 bg-gray-900 text-white text-sm font-medium rounded-xl 
                      hover:bg-gray-800 active:scale-95 transition-all duration-200"
                  >
                    创建第一个频道
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>

      <BottomNavigation />
    </div>
    </ResponsiveLayout>
  );
}
