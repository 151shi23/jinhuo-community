'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import { getNewYearThemeConfig } from '@/lib/newyear-theme';
import UserAvatar from '@/components/user-avatar';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

interface Channel {
  id: number;
  name: string;
  iconUrl?: string;
  isOfficial: boolean;
  postCount: number;
  todayPostCount: number;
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
  status: string;
  rejectReason?: string;
}

export default function ChannelManagePage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [themeConfig, setThemeConfig] = useState({ isActive: false, colors: { primary: '#3B82F6', accent: '#8B5CF6', background: '#F9FAFB' } });
  
  const [channels, setChannels] = useState<Channel[]>([]);
  const [selectedChannel, setSelectedChannel] = useState<Channel | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [postsLoading, setPostsLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState<number | null>(null);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/login');
      return;
    }
    setUser(JSON.parse(userStr));
    setThemeConfig(getNewYearThemeConfig());
  }, [router]);

  useEffect(() => {
    if (user) {
      loadAdminChannels();
    }
  }, [user]);

  const loadAdminChannels = async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/channels?userId=${user.id}`);
      const data = await response.json();
      if (data.success) {
        // 只显示用户是管理员的频道
        const adminChannels = data.channels.filter((ch: Channel & { isAdmin: boolean }) => ch.isAdmin);
        setChannels(adminChannels);
        
        // 如果只有一个频道，自动选择
        if (adminChannels.length === 1) {
          selectChannel(adminChannels[0]);
        }
      }
    } catch (error) {
      console.error('加载频道失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const selectChannel = (channel: Channel) => {
    setSelectedChannel(channel);
    loadChannelPosts(channel.id);
  };

  const loadChannelPosts = async (channelId: number) => {
    setPostsLoading(true);
    try {
      const response = await fetch(`/api/posts/list?channelId=${channelId}&limit=50&includeAll=true`);
      const data = await response.json();
      if (data.success) {
        setPosts(data.posts);
      }
    } catch (error) {
      console.error('加载帖子失败:', error);
    } finally {
      setPostsLoading(false);
    }
  };

  const handleApprovePost = async (postId: number) => {
    setActionLoading(postId);
    try {
      const response = await fetch(`/api/posts/${postId}/moderate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'approve',
          moderatorId: user.id,
          moderatorEmail: user.email,
        }),
      });

      const data = await response.json();
      if (data.success) {
        setPosts(posts.map(p => 
          p.id === postId ? { ...p, status: 'approved' } : p
        ));
      } else {
        alert(data.error || '审核失败');
      }
    } catch (error) {
      console.error('审核失败:', error);
      alert('审核失败');
    } finally {
      setActionLoading(null);
    }
  };

  const handleRejectPost = async (postId: number) => {
    const reason = prompt('请输入拒绝理由：');
    if (!reason) return;

    setActionLoading(postId);
    try {
      const response = await fetch(`/api/posts/${postId}/moderate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'reject',
          rejectReason: reason,
          moderatorId: user.id,
          moderatorEmail: user.email,
        }),
      });

      const data = await response.json();
      if (data.success) {
        setPosts(posts.map(p => 
          p.id === postId ? { ...p, status: 'rejected', rejectReason: reason } : p
        ));
      } else {
        alert(data.error || '审核失败');
      }
    } catch (error) {
      console.error('审核失败:', error);
      alert('审核失败');
    } finally {
      setActionLoading(null);
    }
  };

  const handleDeletePost = async (postId: number) => {
    if (!confirm('确定要删除这篇帖子吗？')) return;

    setActionLoading(postId);
    try {
      const response = await fetch(`/api/posts/${postId}?userId=${user.id}`, {
        method: 'DELETE',
      });

      const data = await response.json();
      if (data.success) {
        setPosts(posts.filter(p => p.id !== postId));
      } else {
        alert(data.error || '删除失败');
      }
    } catch (error) {
      console.error('删除失败:', error);
      alert('删除失败');
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#2d323c] border-t-amber-500 rounded-full animate-spin"></div>
      </div>
    );
  }

  if (channels.length === 0) {
    return (
      <div className={`min-h-screen ${themeConfig.isActive ? 'bg-gradient-to-br from-red-50 via-white to-orange-50/30' : 'bg-[#0f1117]'} pb-20 lg:pb-0`}>
        <div className={`sticky top-0 z-40 ${themeConfig.isActive ? 'lg-topbar !border-b-2 !border-red-500/25' : 'lg-topbar'}`}>
          <div className="max-w-7xl mx-auto px-4">
            <div className="flex items-center justify-between h-14">
              <h1 className={`text-lg font-semibold ${themeConfig.isActive ? 'text-red-300' : 'text-[#f9fafb]'}`}>
                频道管理
              </h1>
            </div>
          </div>
        </div>
        <div className="max-w-2xl mx-auto px-4 py-12 text-center">
          <div className="text-[#6b7280] text-5xl mb-4">🚫</div>
          <p className="text-[#9ca3af]">您还不是任何频道的管理员</p>
          <button
            onClick={() => router.push('/channels/create')}
            className={`mt-4 px-6 py-2 rounded-lg text-white ${themeConfig.isActive ? 'bg-red-600 hover:bg-red-700' : 'bg-amber-500 hover:bg-amber-600'}`}
          >
            创建频道
          </button>
        </div>
        <BottomNavigation />
      </div>
    );
  }

  return (
    <ResponsiveLayout user={user} title="频道管理" showRightPanel={false}>
    <div className={`min-h-screen ${themeConfig.isActive ? 'bg-gradient-to-br from-red-50 via-white to-orange-50/30' : 'bg-[#0f1117]'} pb-20 lg:pb-0`}>
      {/* 顶部导航 */}
      <div className={`sticky top-0 z-40 ${themeConfig.isActive ? 'lg-topbar !border-b-2 !border-red-500/25' : 'lg-topbar'}`}>
        <div className="max-w-7xl mx-auto px-4">
          <div className="flex items-center justify-between h-14">
            <h1 className={`text-lg font-semibold ${themeConfig.isActive ? 'text-red-300' : 'text-[#f9fafb]'}`}>
              频道管理
            </h1>
            <span className="text-sm text-[#9ca3af]">{user?.email}</span>
          </div>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-4">
        {/* 频道选择 */}
        {channels.length > 1 && (
          <div className="lg-card rounded-2xl p-4 mb-4">
            <label className="block text-sm font-medium text-[#e5e7eb] mb-2">选择频道</label>
            <div className="flex flex-wrap gap-2">
              {channels.map((ch) => (
                <button
                  key={ch.id}
                  onClick={() => selectChannel(ch)}
                  className={`px-3 py-2 rounded-lg text-sm transition-all ${
                    selectedChannel?.id === ch.id
                      ? 'bg-amber-500 text-white'
                      : 'bg-[#23272f] text-[#e5e7eb] hover:bg-[#2d323c]'
                  }`}
                >
                  {ch.name}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 帖子管理 */}
        {selectedChannel && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#f9fafb]">
                {selectedChannel.name} - 帖子管理
              </h2>
              <button
                onClick={() => loadChannelPosts(selectedChannel.id)}
                className="text-sm text-[#9ca3af] hover:text-[#e5e7eb]"
              >
                刷新
              </button>
            </div>

            {postsLoading ? (
              <div className="flex justify-center py-12">
                <div className="w-8 h-8 border-2 border-[#2d323c] border-t-amber-500 rounded-full animate-spin"></div>
              </div>
            ) : posts.length === 0 ? (
              <div className="lg-card rounded-2xl p-8 text-center">
                <div className="text-[#6b7280] text-4xl mb-2">📝</div>
                <p className="text-[#9ca3af]">该频道暂无帖子</p>
              </div>
            ) : (
              <div className="space-y-3">
                {posts.map((post) => (
                  <div key={post.id} className="lg-card rounded-2xl p-4">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className={`text-xs px-2 py-0.5 rounded-full ${
                          post.status === 'approved' ? 'bg-green-500/15 text-green-300' :
                          post.status === 'pending' ? 'bg-yellow-500/15 text-yellow-300' :
                          'bg-red-500/15 text-red-300'
                        }`}>
                          {post.status === 'approved' ? '已通过' : post.status === 'pending' ? '待审核' : '已拒绝'}
                        </span>
                        <span className="text-xs text-[#9ca3af]">{post.category}</span>
                      </div>
                      <span className="text-xs text-[#6b7280]">{post.createdAt}</span>
                    </div>
                    
                    <h3 className="text-base font-medium text-[#f9fafb] mb-1">{post.title}</h3>
                    <p className="text-sm text-[#9ca3af] line-clamp-2 mb-3">{post.content}</p>
                    
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <UserAvatar userId={post.userId} name={post.authorUsername || post.author} size="small" />
                        <span className="text-xs text-[#9ca3af]">{post.authorUsername || post.author}</span>
                      </div>
                      
                      <div className="flex items-center gap-2">
                        {post.status === 'pending' && (
                          <>
                            <button
                              onClick={() => handleApprovePost(post.id)}
                              disabled={actionLoading === post.id}
                              className="px-3 py-1 bg-green-500 text-white text-xs rounded-lg hover:bg-green-600 disabled:opacity-50"
                            >
                              通过
                            </button>
                            <button
                              onClick={() => handleRejectPost(post.id)}
                              disabled={actionLoading === post.id}
                              className="px-3 py-1 bg-red-500 text-white text-xs rounded-lg hover:bg-red-600 disabled:opacity-50"
                            >
                              拒绝
                            </button>
                          </>
                        )}
                        <button
                          onClick={() => router.push(`/posts/${post.id}`)}
                          className="px-3 py-1 bg-[#23272f] text-[#e5e7eb] text-xs rounded-lg hover:bg-[#2d323c]"
                        >
                          查看
                        </button>
                        <button
                          onClick={() => handleDeletePost(post.id)}
                          disabled={actionLoading === post.id}
                          className="px-3 py-1 bg-[#23272f] text-red-400 text-xs rounded-lg hover:bg-[#2d323c] disabled:opacity-50"
                        >
                          删除
                        </button>
                      </div>
                    </div>
                    
                    {post.rejectReason && (
                      <div className="mt-2 p-2 bg-red-500/10 rounded-lg text-xs text-red-400">
                        拒绝原因：{post.rejectReason}
                      </div>
                    )}
                  </div>
                ))}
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
