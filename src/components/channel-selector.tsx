'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

export interface Channel {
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
  adminCount?: number;
}

interface ChannelSelectorProps {
  selectedChannelId: number | null;
  onSelectChannel: (channelId: number | null) => void;
  mode: 'all' | 'channel'; // 'all' = 全部帖子模式, 'channel' = 分频道模式
  onToggleMode: () => void;
}

export default function ChannelSelector({ 
  selectedChannelId, 
  onSelectChannel, 
  mode, 
  onToggleMode 
}: ChannelSelectorProps) {
  const router = useRouter();
  const [channels, setChannels] = useState<Channel[]>([]);
  const [loading, setLoading] = useState(true);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    loadChannels();
  }, []);

  const loadChannels = async (search?: string) => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) {
        params.append('search', search);
      }
      
      const response = await fetch(`/api/channels?${params.toString()}`);
      const data = await response.json();
      if (data.success) {
        setChannels(data.channels);
      }
    } catch (error) {
      console.error('加载频道失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (query: string) => {
    setSearchQuery(query);
    if (query.length >= 1 || query.length === 0) {
      loadChannels(query);
    }
  };

  const handleCreateChannel = () => {
    router.push('/channels/create');
  };

  return (
    <div className="lg-card rounded-2xl p-4 mb-4">
      {/* 模式切换 */}
      <div className="flex items-center justify-between mb-4">
        <span className="text-sm font-medium text-[#e5e7eb]">展示模式</span>
        <div className="flex items-center bg-[#23272f] rounded-lg p-1">
          <button
            onClick={() => mode !== 'all' && onToggleMode()}
            className={`px-3 py-1.5 text-sm rounded-md transition-all ${
              mode === 'all' 
                ? 'bg-[#181b22] text-[#f9fafb] shadow-sm font-medium' 
                : 'text-[#9ca3af] hover:text-[#e5e7eb]'
            }`}
          >
            全部帖子
          </button>
          <button
            onClick={() => mode !== 'channel' && onToggleMode()}
            className={`px-3 py-1.5 text-sm rounded-md transition-all ${
              mode === 'channel' 
                ? 'bg-[#181b22] text-[#f9fafb] shadow-sm font-medium' 
                : 'text-[#9ca3af] hover:text-[#e5e7eb]'
            }`}
          >
            分频道
          </button>
        </div>
      </div>

      {/* 仅在分频道模式下显示频道选择 */}
      {mode === 'channel' && (
        <>
          {/* 搜索和创建按钮 */}
          <div className="flex items-center gap-2 mb-3">
            <div className="flex-1 relative">
              <input
                type="text"
                placeholder="搜索频道..."
                value={searchQuery}
                onChange={(e) => handleSearch(e.target.value)}
                onFocus={() => setShowSearch(true)}
                onBlur={() => setTimeout(() => setShowSearch(false), 200)}
                className="w-full px-4 py-2 pr-10 text-sm border border-[#2d323c] rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-400 focus:border-transparent"
              />
              <svg 
                className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#6b7280]"
                fill="none" 
                stroke="currentColor" 
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <button
              onClick={handleCreateChannel}
              className="flex-shrink-0 px-3 py-2 bg-amber-500 text-white text-sm rounded-lg hover:bg-amber-600 transition-colors"
            >
              + 创建
            </button>
          </div>

          {/* 频道列表 */}
          {loading ? (
            <div className="flex justify-center py-4">
              <div className="w-6 h-6 border-2 border-[#2d323c] border-t-amber-500 rounded-full animate-spin"></div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {/* 全部频道选项 */}
              <button
                onClick={() => onSelectChannel(null)}
                className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-all ${
                  selectedChannelId === null
                    ? 'bg-amber-500 text-white'
                    : 'bg-[#23272f] text-[#e5e7eb] hover:bg-[#2d323c]'
                }`}
              >
                <span className="text-base">📢</span>
                <span className="font-medium">全部频道</span>
              </button>

              {/* 其他频道 */}
              {channels.map((channel) => (
                <button
                  key={channel.id}
                  onClick={() => onSelectChannel(channel.id)}
                  className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-all ${
                    selectedChannelId === channel.id
                      ? 'bg-amber-500 text-white'
                      : 'bg-[#23272f] text-[#e5e7eb] hover:bg-[#2d323c]'
                  }`}
                >
                  {channel.iconUrl ? (
                    <img src={channel.iconUrl} alt={channel.name} className="w-5 h-5 rounded-full object-cover" />
                  ) : (
                    <span className="text-base">{channel.isOfficial ? '📢' : '💬'}</span>
                  )}
                  <span className="font-medium">{channel.name}</span>
                  {channel.todayPostCount > 0 && (
                    <span className={`text-xs px-1.5 py-0.5 rounded-full ${
                      selectedChannelId === channel.id 
                        ? 'bg-[#181b22]/20 text-white' 
                        : 'bg-amber-500/15 text-amber-300'
                    }`}>
                      {channel.todayPostCount}+
                    </span>
                  )}
                  {channel.isAdmin && (
                    <span className={`text-xs px-1.5 py-0.5 rounded-full ${
                      selectedChannelId === channel.id 
                        ? 'bg-[#181b22]/20 text-white' 
                        : 'bg-blue-500/15 text-blue-300'
                    }`}>
                      管理
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
