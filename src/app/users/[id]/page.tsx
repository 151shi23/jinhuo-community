'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import LevelBadge from '@/components/level-badge';
import { VideoAccountCard } from '@/components/video-account-badges';
import { 
  ChevronLeftIcon, 
  HeartIcon,
  MessageIcon,
  CalendarIcon,
  ChevronRightIcon,
} from '@/components/icons';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

interface Post {
  id: number;
  title: string;
  content: string;
  category: string;
  createdAt: string;
  likes: number;
  comments: number;
}

interface FollowInfo {
  followersCount: number;
  followingCount: number;
  isFollowing: boolean;
  isMutual: boolean;
  isFollowedByTarget: boolean;
}

export default function UserProfilePage() {
  const router = useRouter();
  const params = useParams();
  const userId = params.id as string;

  const [user, setUser] = useState<any>(null);
  const [currentUser, setCurrentUser] = useState<any>(null);
  const [stats, setStats] = useState({ posts: 0, comments: 0 });
  const [followInfo, setFollowInfo] = useState<FollowInfo>({
    followersCount: 0,
    followingCount: 0,
    isFollowing: false,
    isMutual: false,
    isFollowedByTarget: false,
  });
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      setCurrentUser(JSON.parse(userStr));
    }
    if (userId) {
      loadUserInfo();
      loadUserPosts();
    }
  }, [userId]);

  useEffect(() => {
    if (userId && currentUser) {
      loadFollowInfo();
    }
  }, [userId, currentUser]);

  const loadFollowInfo = async () => {
    try {
      const queryParams = new URLSearchParams();
      if (currentUser) {
        queryParams.append('currentUserId', currentUser.id);
      }
      const response = await fetch(`/api/users/${userId}/follow?${queryParams.toString()}`);
      const data = await response.json();
      if (data.success) {
        setFollowInfo({
          followersCount: data.followersCount,
          followingCount: data.followingCount,
          isFollowing: data.isFollowing,
          isMutual: data.isMutual,
          isFollowedByTarget: data.isFollowedByTarget,
        });
      }
    } catch (error) {
      console.error('加载关注信息失败:', error);
    }
  };

  const handleFollow = async () => {
    if (!currentUser) {
      router.push('/login');
      return;
    }

    setFollowLoading(true);
    try {
      if (followInfo.isFollowing) {
        const response = await fetch(`/api/users/${userId}/follow?userId=${currentUser.id}`, {
          method: 'DELETE',
        });
        const data = await response.json();
        if (data.success) {
          setFollowInfo(prev => ({
            ...prev,
            isFollowing: false,
            isMutual: false,
            followersCount: prev.followersCount - 1,
          }));
        } else {
          alert(data.error || '取消关注失败');
        }
      } else {
        const response = await fetch(`/api/users/${userId}/follow`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: currentUser.id }),
        });
        const data = await response.json();
        if (data.success) {
          const wasFollowedByTarget = followInfo.isFollowedByTarget;
          setFollowInfo(prev => ({
            ...prev,
            isFollowing: true,
            isMutual: data.isMutual,
            followersCount: prev.followersCount + 1,
          }));
          if (wasFollowedByTarget || data.isMutual) {
            setTimeout(() => {
              alert(`🎉 已与 ${user?.displayName || user?.email?.split('@')[0] || '对方'} 互相关注！`);
            }, 100);
          }
        } else {
          alert(data.error || '关注失败');
        }
      }
    } catch (error) {
      console.error('操作失败:', error);
      alert('操作失败');
    } finally {
      setFollowLoading(false);
    }
  };

  const loadUserInfo = async () => {
    try {
      const response = await fetch(`/api/users/${userId}`);
      const data = await response.json();
      if (data.success) {
        setUser(data.user);
        setStats(data.stats);
      } else {
        alert(data.error || '加载用户信息失败');
      }
    } catch (error) {
      console.error('加载用户信息失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadUserPosts = async () => {
    setLoadingPosts(true);
    try {
      const response = await fetch(`/api/users/${userId}/posts?limit=20`);
      const data = await response.json();
      if (data.success) {
        setPosts(data.posts || []);
      }
    } catch (error) {
      console.error('加载用户帖子失败:', error);
    } finally {
      setLoadingPosts(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#2d323c] border-t-gray-900 rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <div className="text-center">
          <p className="text-[#9ca3af] mb-4">用户不存在</p>
          <button
            onClick={() => router.back()}
            className="px-4 py-2 bg-gray-900 text-white rounded-lg text-sm"
          >
            返回
          </button>
        </div>
      </div>
    );
  }

  return (
    <ResponsiveLayout user={user} title="用户主页" showRightPanel={false}>
    <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0">
      {/* 顶部导航栏 */}
      <header className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-2xl mx-auto px-4 h-12 flex items-center justify-between">
          <button onClick={() => router.back()} className="flex items-center gap-1 text-[#9ca3af] hover:text-[#f9fafb]">
            <ChevronLeftIcon size={20} />
          </button>
          <h1 className="text-base font-semibold text-[#f9fafb]">用户主页</h1>
          <div className="w-5" />
        </div>
      </header>

      {/* 用户信息卡片 */}
      <div className="lg-soft border-b border-[rgba(255,255,255,0.05)]">
        <div className="max-w-2xl mx-auto px-4 py-6">
          {/* 头像和基本信息 */}
          <div className="flex items-start gap-4">
            <div className="w-20 h-20 rounded-2xl bg-[#23272f] flex items-center justify-center overflow-hidden flex-shrink-0">
              {user.avatarUrl ? (
                <img src={user.avatarUrl} alt="" className="w-full h-full object-cover" />
              ) : (
                <span className="text-3xl text-[#6b7280]">
                  {user.displayName?.charAt(0).toUpperCase() || user.email?.charAt(0).toUpperCase()}
                </span>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1 flex-wrap">
                <h2 className="text-lg font-bold text-[#f9fafb]">{user.displayName}</h2>
                <LevelBadge points={user.experience || 0} size="small" />
              </div>
              <p className="text-sm text-[#9ca3af] mb-2">@{user.email?.split('@')[0]}</p>
              
              {/* 标签 */}
              <div className="flex items-center gap-1.5 flex-wrap">
                {user.isMascot && (
                  <span className="text-[10px] px-2 py-0.5 bg-[#23272f] text-[#e5e7eb] rounded-full">
                    吉祥物
                  </span>
                )}
                {user.isTechSupport && (
                  <span className="text-[10px] px-2 py-0.5 bg-green-500/10 text-green-300 rounded-full">
                    技术支持
                  </span>
                )}
                {user.isAdmin && (
                  <span className="text-[10px] px-2 py-0.5 bg-gray-900 text-white rounded-full">
                    管理员
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* 个性签名 */}
          {user.bio && (
            <p className="mt-4 text-sm text-[#9ca3af] bg-[#0f1117] rounded-xl px-4 py-3">
              {user.bio}
            </p>
          )}

          {/* 短视频平台账号 */}
          <div className="mt-4">
            <VideoAccountCard userId={parseInt(userId)} />
          </div>

          {/* 关注提示条 */}
          {currentUser && currentUser.id !== parseInt(userId) && followInfo.isFollowedByTarget && !followInfo.isFollowing && (
            <div className="mt-4 bg-orange-500/10 text-[#e5e7eb] px-4 py-3 rounded-xl flex items-center justify-between">
              <span className="text-sm font-medium">{user.displayName || user.email?.split('@')[0]} 关注了你</span>
              <button
                onClick={handleFollow}
                disabled={followLoading}
                className="px-3 py-1.5 bg-gray-900 text-white rounded-lg text-xs font-medium disabled:opacity-50"
              >
                回关
              </button>
            </div>
          )}

          {/* 统计数据 */}
          <div className="flex items-center justify-around mt-5 pt-5 border-t border-[#23272f]">
            <div className="text-center">
              <div className="text-xl font-bold text-[#f9fafb]">{followInfo.followersCount}</div>
              <div className="text-xs text-[#9ca3af] mt-0.5">粉丝</div>
            </div>
            <div className="text-center">
              <div className="text-xl font-bold text-[#f9fafb]">{followInfo.followingCount}</div>
              <div className="text-xs text-[#9ca3af] mt-0.5">关注</div>
            </div>
            <div className="text-center">
              <div className="text-xl font-bold text-[#f9fafb]">{stats.posts}</div>
              <div className="text-xs text-[#9ca3af] mt-0.5">帖子</div>
            </div>
            <div className="text-center">
              <div className="text-xl font-bold text-[#f9fafb]">{stats.comments}</div>
              <div className="text-xs text-[#9ca3af] mt-0.5">评论</div>
            </div>
          </div>

          {/* 关注按钮 */}
          {currentUser && currentUser.id !== parseInt(userId) && (
            <button
              onClick={handleFollow}
              disabled={followLoading}
              className={`w-full mt-4 py-3 rounded-xl text-sm font-medium transition-colors ${
                followInfo.isFollowing
                  ? 'bg-[#23272f] text-[#e5e7eb]'
                  : 'bg-gray-900 text-white'
              } disabled:opacity-50`}
            >
              {followLoading ? '处理中...' : followInfo.isFollowing 
                ? (followInfo.isMutual ? '互相关注' : '已关注') 
                : '关注'}
            </button>
          )}
        </div>
      </div>

      {/* 用户帖子 */}
      <div className="max-w-2xl mx-auto px-4 py-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-[#f9fafb]">发布的帖子</h3>
          <span className="text-xs text-[#6b7280]">{posts.length} 篇</span>
        </div>

        {loadingPosts ? (
          <div className="flex justify-center py-8">
            <div className="w-6 h-6 border-2 border-[#2d323c] border-t-gray-900 rounded-full animate-spin" />
          </div>
        ) : posts.length === 0 ? (
          <div className="text-center py-12 lg-card rounded-2xl">
            <div className="w-12 h-12 mx-auto mb-3 bg-[#23272f] rounded-xl flex items-center justify-center">
              <CalendarIcon size={20} className="text-[#6b7280]" />
            </div>
            <p className="text-sm text-[#9ca3af]">还没有发布过帖子</p>
          </div>
        ) : (
          <div className="space-y-2">
            {posts.map((post) => (
              <div
                key={post.id}
                onClick={() => router.push(`/posts/${post.id}`)}
                className="lg-card lg-hover rounded-2xl p-4 cursor-pointer"
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] px-2 py-0.5 bg-[#23272f] text-[#9ca3af] rounded-full">
                    {post.category}
                  </span>
                  <span className="text-xs text-[#6b7280]">{post.createdAt}</span>
                </div>
                <h4 className="text-sm font-semibold text-[#f9fafb] mb-1 line-clamp-1">{post.title}</h4>
                <p className="text-xs text-[#9ca3af] line-clamp-2 mb-3">{post.content}</p>
                <div className="flex items-center gap-4 text-xs text-[#6b7280]">
                  <span className="flex items-center gap-1">
                    <HeartIcon size={12} /> {post.likes}
                  </span>
                  <span className="flex items-center gap-1">
                    <MessageIcon size={12} /> {post.comments}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <BottomNavigation activeTab="profile" />
    </div>
    </ResponsiveLayout>
  );
}
