'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import UserAvatar from '@/components/user-avatar';
import LevelBadge from '@/components/level-badge';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';
import AdBanner from '@/components/AdBanner';
import AdFeed from '@/components/AdFeed';
import {
  ChevronLeftIcon,
  SettingsIcon,
  HeartIcon,
  MessageCircleIcon,
  PinIcon,
  StarIcon,
  ShieldIcon,
  UsersIcon,
  XIcon,
  SearchIcon,
  PlusIcon,
  TrashIcon,
  CheckIcon,
  BanIcon,
  EditIcon,
} from '@/components/icons';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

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
  status?: string;
  channelId?: number;
  channelName?: string;
}

interface Channel {
  id: number;
  name: string;
  description?: string;
  iconUrl?: string;
  creatorId: number;
  creatorUsername?: string;
  isOfficial: boolean;
  banStatus: string;
  banReason?: string;
  postCount: number;
  todayPostCount: number;
  createdAt: string;
}

interface ChannelAdmin {
  id: number;
  userId: number;
  username?: string;
  email: string;
  role: string;
  createdAt: string;
}

const LoadingSpinner = ({ size = 20 }: { size?: number }) => (
  <div
    className="border-2 border-[#2d323c] border-t-gray-900 rounded-full animate-spin"
    style={{ width: size, height: size }}
  />
);

export default function ChannelDetailPage() {
  const router = useRouter();
  const params = useParams();
  const channelId = parseInt(params.id as string);

  const [user, setUser] = useState<any>(null);
  const [channel, setChannel] = useState<Channel | null>(null);
  const [admins, setAdmins] = useState<ChannelAdmin[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [likedPosts, setLikedPosts] = useState<Set<number>>(new Set());
  const [likingId, setLikingId] = useState<number | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isForumAdmin, setIsForumAdmin] = useState(false);
  const [isModerator, setIsModerator] = useState(false);

  // 设置弹窗状态
  const [showSettings, setShowSettings] = useState(false);
  const [showAddAdmin, setShowAddAdmin] = useState(false);
  const [adminSearchEmail, setAdminSearchEmail] = useState('');
  const [adminSearchResult, setAdminSearchResult] = useState<any>(null);
  const [addingAdmin, setAddingAdmin] = useState(false);

  // 编辑频道状态
  const [editingName, setEditingName] = useState('');
  const [editingDescription, setEditingDescription] = useState('');
  const [saving, setSaving] = useState(false);

  // 封禁状态
  const [showBanModal, setShowBanModal] = useState(false);
  const [banReasonInput, setBanReasonInput] = useState('');
  const [banning, setBanning] = useState(false);

  // 删除帖子
  const [deletingPostId, setDeletingPostId] = useState<number | null>(null);

  // 排序 & 加入频道状态
  const [sortBy, setSortBy] = useState<'latest' | 'hot' | 'pinned'>('latest');
  const [isJoined, setIsJoined] = useState(false);

  // 帖子管理弹窗状态
  const [showPostManagement, setShowPostManagement] = useState(false);
  const [managedPosts, setManagedPosts] = useState<Post[]>([]);
  const [managedPostsLoading, setManagedPostsLoading] = useState(false);
  const [postFilter, setPostFilter] = useState<'pending' | 'approved' | 'all'>('pending');
  const [moderatingPostId, setModeratingPostId] = useState<number | null>(null);
  const [rejectingPostId, setRejectingPostId] = useState<number | null>(null);
  const [rejectReasonInput, setRejectReasonInput] = useState('');

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/login');
      return;
    }
    const userData = JSON.parse(userStr);
    setUser(userData);
    setIsForumAdmin(ADMIN_EMAILS.includes(userData.email));
    if (userData.email) checkIsModerator(userData.email);
  }, [router]);

  const checkIsModerator = async (email: string) => {
    try {
      const response = await fetch(`/api/admin/check-moderator/${encodeURIComponent(email)}`);
      const data = await response.json();
      if (data.success) setIsModerator(data.isModerator);
    } catch (error) {
      console.error('检查审核员状态失败:', error);
    }
  };

  useEffect(() => {
    if (channelId) {
      loadChannelDetail();
      loadChannelPosts();
      // 检查是否已加入
      const joined = localStorage.getItem(`channel_joined_${channelId}`);
      setIsJoined(joined === 'true');
    }
  }, [channelId]);

  useEffect(() => {
    if (user && channel) {
      const userIsAdmin = admins.some(a => a.userId === user.id) || channel.creatorId === user.id;
      setIsAdmin(userIsAdmin);
    }
  }, [user, channel, admins]);

  const loadChannelDetail = async () => {
    try {
      const response = await fetch(`/api/channels/${channelId}`);
      const data = await response.json();
      if (data.success) {
        setChannel(data.channel);
        setAdmins(data.admins);
        setEditingName(data.channel.name);
        setEditingDescription(data.channel.description || '');
        setBanReasonInput(data.channel.banReason || '');
      } else {
        router.push('/categories');
      }
    } catch (error) {
      console.error('加载频道详情失败:', error);
    }
  };

  const loadChannelPosts = async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/posts/list?channelId=${channelId}&limit=20`);
      const data = await response.json();
      if (data.success) setPosts(data.posts);
    } catch (error) {
      console.error('加载频道帖子失败:', error);
    } finally {
      setLoading(false);
    }
  };

  // 排序帖子
  const getSortedPosts = () => {
    const pinned = posts.filter(p => p.isPinned);
    const unpinned = posts.filter(p => !p.isPinned);
    let sorted = unpinned;
    if (sortBy === 'hot') {
      sorted = [...unpinned].sort((a, b) => (b.likes + b.comments) - (a.likes + a.comments));
    } else if (sortBy === 'pinned') {
      return pinned;
    }
    // 最新和热门都显示置顶在前
    return [...pinned, ...sorted];
  };

  // 加入/退出频道
  const toggleJoin = () => {
    const newState = !isJoined;
    setIsJoined(newState);
    localStorage.setItem(`channel_joined_${channelId}`, String(newState));
  };

  const loadLikedPosts = async () => {
    if (!user) return;
    try {
      const response = await fetch('/api/posts/liked', {
        headers: { 'Authorization': `Bearer ${user.id}` },
      });
      const data = await response.json();
      if (data.success) setLikedPosts(new Set(data.posts.map((p: any) => p.id)));
    } catch (error) {
      console.error('加载已点赞帖子失败:', error);
    }
  };

  useEffect(() => {
    if (user) loadLikedPosts();
  }, [user]);

  const handleLike = async (postId: number, event: React.MouseEvent) => {
    event.stopPropagation();
    if (!user) { router.push('/login'); return; }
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

  const handleDeletePost = async (postId: number, event: React.MouseEvent) => {
    event.stopPropagation();
    if (!confirm('确定要删除这篇帖子吗？')) return;

    setDeletingPostId(postId);
    try {
      const params = new URLSearchParams();
      if (user?.id) params.append('userId', user.id.toString());
      if (user?.email) params.append('userEmail', user.email);
      params.append('channelId', channelId.toString());
      
      const response = await fetch(`/api/posts/${postId}?${params.toString()}`, { method: 'DELETE' });
      const data = await response.json();
      if (data.success) {
        setPosts(posts.filter(p => p.id !== postId));
        setChannel({ ...channel!, postCount: channel!.postCount - 1 });
      } else {
        alert(data.error || '删除失败');
      }
    } catch (error) {
      console.error('删除帖子失败:', error);
      alert('删除帖子失败');
    } finally {
      setDeletingPostId(null);
    }
  };

  const handleSearchUser = async () => {
    if (!adminSearchEmail.trim()) return;
    try {
      const response = await fetch(`/api/users/search?email=${encodeURIComponent(adminSearchEmail.trim())}`);
      const data = await response.json();
      setAdminSearchResult(data.success ? data.user : null);
    } catch (error) {
      console.error('搜索用户失败:', error);
      setAdminSearchResult(null);
    }
  };

  const handleAddAdmin = async (targetUserId: number) => {
    setAddingAdmin(true);
    try {
      const response = await fetch(`/api/channels/${channelId}/admins`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, targetUserId, role: 'admin' }),
      });
      const data = await response.json();
      if (data.success) {
        setAdmins([...admins, data.admin]);
        setShowAddAdmin(false);
        setAdminSearchEmail('');
        setAdminSearchResult(null);
      } else {
        alert(data.error || '添加管理员失败');
      }
    } catch (error) {
      console.error('添加管理员失败:', error);
      alert('添加管理员失败');
    } finally {
      setAddingAdmin(false);
    }
  };

  const handleRemoveAdmin = async (targetUserId: number) => {
    if (!confirm('确定要移除此管理员吗？')) return;
    try {
      const response = await fetch(`/api/channels/${channelId}/admins?userId=${user.id}&targetUserId=${targetUserId}`, { method: 'DELETE' });
      const data = await response.json();
      if (data.success) setAdmins(admins.filter(a => a.userId !== targetUserId));
      else alert(data.error || '移除管理员失败');
    } catch (error) {
      console.error('移除管理员失败:', error);
      alert('移除管理员失败');
    }
  };

  const handleSaveChannel = async () => {
    setSaving(true);
    try {
      const response = await fetch(`/api/channels/${channelId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: editingName, description: editingDescription, userId: user.id }),
      });
      const data = await response.json();
      if (data.success) {
        setChannel({ ...channel!, name: editingName, description: editingDescription });
        setShowSettings(false);
      } else {
        alert(data.error || '保存失败');
      }
    } catch (error) {
      console.error('保存失败:', error);
      alert('保存失败');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteChannel = async () => {
    if (!confirm('确定要删除此频道吗？此操作不可撤销！')) return;
    try {
      const response = await fetch(`/api/channels/${channelId}?userId=${user.id}`, { method: 'DELETE' });
      const data = await response.json();
      if (data.success) router.push('/channels');
      else alert(data.error || '删除失败');
    } catch (error) {
      console.error('删除失败:', error);
      alert('删除失败');
    }
  };

  const loadManagedPosts = async () => {
    setManagedPostsLoading(true);
    try {
      const response = await fetch(`/api/posts/list?channelId=${channelId}&limit=100&includeAll=true`);
      const data = await response.json();
      if (data.success) setManagedPosts(data.posts);
    } catch (error) {
      console.error('加载帖子失败:', error);
    } finally {
      setManagedPostsLoading(false);
    }
  };

  const handleApprovePost = async (postId: number) => {
    if (!confirm('确定通过这篇帖子？')) return;
    setModeratingPostId(postId);
    try {
      const response = await fetch(`/api/posts/${postId}/moderate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'approve', moderatorId: user.id, moderatorEmail: user.email }),
      });
      const data = await response.json();
      if (data.success) {
        setManagedPosts(managedPosts.map(p => p.id === postId ? { ...p, status: 'approved' } : p));
        loadChannelPosts();
      } else {
        alert(data.error || '审核失败');
      }
    } catch (error) {
      console.error('审核失败:', error);
      alert('审核失败');
    } finally {
      setModeratingPostId(null);
    }
  };

  const handleRejectPost = async () => {
    if (!rejectReasonInput.trim()) { alert('请填写拒绝理由'); return; }
    setModeratingPostId(rejectingPostId);
    try {
      const response = await fetch(`/api/posts/${rejectingPostId}/moderate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reject', rejectReason: rejectReasonInput, moderatorId: user.id, moderatorEmail: user.email }),
      });
      const data = await response.json();
      if (data.success) {
        setManagedPosts(managedPosts.map(p => p.id === rejectingPostId ? { ...p, status: 'rejected' } : p));
        setRejectingPostId(null);
        setRejectReasonInput('');
      } else {
        alert(data.error || '审核失败');
      }
    } catch (error) {
      console.error('审核失败:', error);
      alert('审核失败');
    } finally {
      setModeratingPostId(null);
    }
  };

  const handleDeleteManagedPost = async (postId: number) => {
    if (!confirm('确定要删除这篇帖子吗？')) return;
    setDeletingPostId(postId);
    try {
      const response = await fetch(`/api/posts/${postId}?userId=${user.id}&channelId=${channelId}`, { method: 'DELETE' });
      const data = await response.json();
      if (data.success) {
        setManagedPosts(managedPosts.filter(p => p.id !== postId));
        setChannel({ ...channel!, postCount: channel!.postCount - 1 });
      } else {
        alert(data.error || '删除失败');
      }
    } catch (error) {
      console.error('删除帖子失败:', error);
      alert('删除帖子失败');
    } finally {
      setDeletingPostId(null);
    }
  };

  const openPostManagement = () => {
    setShowPostManagement(true);
    loadManagedPosts();
  };

  const handleBanChannel = async () => {
    if (!banReasonInput.trim()) { alert('请输入封禁理由'); return; }
    setBanning(true);
    try {
      const response = await fetch(`/api/channels/${channelId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, banStatus: 'banned', banReason: banReasonInput.trim() }),
      });
      const data = await response.json();
      if (data.success) {
        setChannel({ ...channel!, banStatus: 'banned', banReason: banReasonInput.trim() });
        setShowBanModal(false);
      } else {
        alert(data.error || '封禁失败');
      }
    } catch (error) {
      console.error('封禁失败:', error);
      alert('封禁失败');
    } finally {
      setBanning(false);
    }
  };

  const handleUnbanChannel = async () => {
    if (!confirm('确定要解封此频道吗？')) return;
    setBanning(true);
    try {
      const response = await fetch(`/api/channels/${channelId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, banStatus: 'active' }),
      });
      const data = await response.json();
      if (data.success) setChannel({ ...channel!, banStatus: 'active', banReason: undefined });
      else alert(data.error || '解封失败');
    } catch (error) {
      console.error('解封失败:', error);
      alert('解封失败');
    } finally {
      setBanning(false);
    }
  };

  if (!channel) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <LoadingSpinner size={32} />
      </div>
    );
  }

  const isChannelBanned = channel.banStatus === 'banned';
  const canViewBannedChannel = isForumAdmin || isAdmin;

  return (
    <ResponsiveLayout user={user} title="频道详情" showRightPanel={false}>
    <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0">
      {/* 顶部导航栏 */}
      <header className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-2xl mx-auto px-4 h-12 flex items-center justify-between">
          <button onClick={() => router.back()} className="text-[#9ca3af] hover:text-[#f9fafb]">
            <ChevronLeftIcon size={20} />
          </button>
          <h1 className="text-base font-semibold text-[#f9fafb] truncate max-w-[200px]">{channel.name}</h1>
          {(isAdmin || isForumAdmin) ? (
            <button onClick={() => setShowSettings(true)} className="text-[#9ca3af] hover:text-[#f9fafb]">
              <SettingsIcon size={20} />
            </button>
          ) : (
            <div className="w-5" />
          )}
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 py-4">
        {/* 封禁提示 */}
        {isChannelBanned && !canViewBannedChannel ? (
          <div className="lg-card rounded-2xl p-8 text-center">
            <BanIcon size={48} className="mx-auto text-[#6b7280] mb-4" />
            <h2 className="text-xl font-bold text-[#f9fafb] mb-2">频道已被封禁</h2>
            <p className="text-[#9ca3af] mb-4">该频道因违反社区规则已被封禁</p>
            <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4 text-left">
              <p className="text-sm text-red-300">
                <span className="font-medium">封禁理由：</span>
                {channel.banReason || '违反社区规则'}
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* 频道横幅 */}
            <div className="lg-card rounded-2xl mb-4 overflow-hidden">
              {/* 渐变横幅背景 */}
              <div className={`h-28 md:h-36 ${channel.isOfficial ? 'bg-gradient-to-r from-gray-900 via-gray-800 to-gray-700' : 'bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600'} relative`}>
                <div className="absolute inset-0 opacity-10">
                  <div className="absolute top-2 right-4 w-24 h-24 rounded-full border-2 border-white/20" />
                  <div className="absolute bottom-3 left-8 w-16 h-16 rounded-full border-2 border-white/15" />
                  <div className="absolute top-4 left-1/3 w-8 h-8 rounded-full bg-[#181b22]/10" />
                </div>
                {/* 管理按钮 */}
                {(isAdmin || isForumAdmin) && (
                  <button onClick={() => setShowSettings(true)} className="absolute top-3 right-3 p-2 bg-[#181b22]/15 backdrop-blur-sm rounded-xl hover:bg-[#181b22]/25 transition-colors">
                    <SettingsIcon size={18} className="text-white" />
                  </button>
                )}
              </div>
              {/* 频道信息 */}
              <div className="px-4 pb-4 -mt-10 relative">
                <div className="flex items-end gap-3 mb-3">
                  {channel.iconUrl ? (
                    <img src={channel.iconUrl} alt={channel.name} className="w-16 h-16 rounded-2xl object-cover border-4 border-white shadow-lg" />
                  ) : (
                    <div className={`w-16 h-16 rounded-2xl flex items-center justify-center border-4 border-white shadow-lg ${channel.isOfficial ? 'bg-gray-900' : 'bg-blue-600'}`}>
                      {channel.isOfficial ? (
                        <ShieldIcon size={24} className="text-white" />
                      ) : (
                        <UsersIcon size={24} className="text-white" />
                      )}
                    </div>
                  )}
                  <div className="flex-1 min-w-0 pt-8">
                    <div className="flex items-center gap-2">
                      <h2 className="text-lg font-bold text-[#f9fafb] truncate">{channel.name}</h2>
                      {channel.isOfficial && (
                        <span className="shrink-0 text-[10px] px-2 py-0.5 bg-gray-900 text-white rounded-full font-medium">官方</span>
                      )}
                      {isChannelBanned && (
                        <span className="shrink-0 text-[10px] px-2 py-0.5 bg-red-500/15 text-red-300 rounded-full">已封禁</span>
                      )}
                    </div>
                  </div>
                </div>
                <p className="text-sm text-[#9ca3af] mb-3">{channel.description || '暂无描述'}</p>
                <div className="flex items-center gap-3 mb-3">
                  <span className="text-xs text-[#6b7280] flex items-center gap-1"><MessageCircleIcon size={12} />{channel.postCount} 帖子</span>
                  <span className="text-xs text-[#6b7280]">·</span>
                  <span className="text-xs text-[#6b7280]">今日 {channel.todayPostCount}</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={toggleJoin}
                    className={`px-4 py-2 text-sm font-medium rounded-xl transition-all ${
                      isJoined
                        ? 'bg-[#23272f] text-[#9ca3af] hover:bg-[#2d323c]'
                        : 'bg-gray-900 text-white hover:bg-gray-800'
                    }`}
                  >
                    {isJoined ? '已加入' : '+ 加入频道'}
                  </button>
                  <button
                    onClick={() => router.push(`/publish?channelId=${channelId}`)}
                    className="px-4 py-2 text-sm font-medium bg-orange-500 text-white rounded-xl hover:bg-orange-600 transition-colors flex items-center gap-1"
                  >
                    <PlusIcon size={14} />
                    发帖
                  </button>
                </div>
              </div>
            </div>

            {/* 帖子排序 Tab */}
            <div className="lg-card rounded-2xl mb-4 overflow-hidden">
              <div className="flex border-b border-[#23272f]">
                {[
                  { key: 'latest' as const, label: '最新' },
                  { key: 'hot' as const, label: '热门' },
                  { key: 'pinned' as const, label: '置顶' },
                ].map(tab => (
                  <button
                    key={tab.key}
                    onClick={() => setSortBy(tab.key)}
                    className={`flex-1 py-3 text-sm font-medium text-center transition-colors relative ${
                      sortBy === tab.key ? 'text-[#f9fafb]' : 'text-[#6b7280] hover:text-[#9ca3af]'
                    }`}
                  >
                    {tab.label}
                    {sortBy === tab.key && (
                      <div className="absolute bottom-0 left-1/4 right-1/4 h-0.5 bg-gray-900 rounded-full" />
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* 帖子列表 */}
            <div className="space-y-3">
              <AdBanner slotId="channel_top" type="banner" className="mb-2" />

              {loading ? (
                <div className="flex justify-center py-12">
                  <LoadingSpinner size={32} />
                </div>
              ) : getSortedPosts().length === 0 ? (
                <div className="text-center py-16 lg-card rounded-2xl">
                  <div className="w-16 h-16 bg-[#0f1117] rounded-2xl flex items-center justify-center mx-auto mb-4">
                    <MessageCircleIcon size={28} className="text-[#6b7280]" />
                  </div>
                  <p className="text-sm text-[#6b7280] mb-1">
                    {sortBy === 'pinned' ? '暂无置顶帖子' : sortBy === 'hot' ? '暂无热门帖子' : '该频道暂无帖子'}
                  </p>
                  <p className="text-xs text-[#6b7280] mb-4">成为第一个发帖的人吧</p>
                  <button
                    onClick={() => router.push(`/publish?channelId=${channelId}`)}
                    className="px-5 py-2.5 bg-gray-900 text-white text-sm font-medium rounded-xl hover:bg-gray-800 transition-colors"
                  >
                    发布第一篇帖子
                  </button>
                </div>
              ) : (
                <div className="space-y-3">
                  {getSortedPosts().map((post, index) => (
                    <div key={post.id}>
                      {index > 0 && index % 5 === 0 && <AdFeed slotId="channel_feed" className="mb-3" />}
                      <div
                        onClick={() => router.push(`/posts/${post.id}`)}
                        className="lg-card rounded-2xl overflow-hidden cursor-pointer hover:border-[#2d323c] hover:shadow-sm transition-all active:bg-[#0f1117]"
                      >
                        {/* 帖子图片（如果有） */}
                        {post.image && (
                          <div className="aspect-[2.5/1] overflow-hidden">
                            <img src={post.image} alt="" className="w-full h-full object-cover" loading="lazy" />
                          </div>
                        )}
                        <div className="p-4">
                          {/* 标签行 */}
                          <div className="flex items-center gap-1.5 mb-2 flex-wrap">
                            {post.isPinned && (
                              <span className="text-[10px] px-2 py-0.5 bg-red-500/10 text-red-400 rounded-full flex items-center gap-1 font-medium">
                                <PinIcon size={10} /> 置顶
                              </span>
                            )}
                            {post.isFeatured && (
                              <span className="text-[10px] px-2 py-0.5 bg-amber-500/10 text-amber-400 rounded-full flex items-center gap-1 font-medium">
                                <StarIcon size={10} /> 精选
                              </span>
                            )}
                            <span className="text-[10px] px-2 py-0.5 bg-[#0f1117] text-[#9ca3af] rounded-full">{post.category}</span>
                          </div>

                          {/* 标题 + 摘要 */}
                          <h3 className="text-[15px] font-semibold text-[#f9fafb] mb-1 line-clamp-2 leading-snug">{post.title}</h3>
                          <p className="text-sm text-[#6b7280] line-clamp-2 mb-3">{post.content}</p>

                          {/* 底部信息 */}
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <UserAvatar userId={post.userId} name={post.authorUsername || post.author} size="small" />
                              <span className="text-xs text-[#9ca3af]">{post.authorUsername || post.author}</span>
                              <span className="text-xs text-[#6b7280]">·</span>
                              <span className="text-xs text-[#6b7280]">{post.createdAt}</span>
                            </div>
                            <div className="flex items-center gap-3">
                              {(isForumAdmin || isAdmin || isModerator || post.userId === user?.id) && (
                                <button
                                  onClick={(e) => handleDeletePost(post.id, e)}
                                  disabled={deletingPostId === post.id}
                                  className="text-xs text-[#6b7280] hover:text-red-500 transition-colors"
                                >
                                  {deletingPostId === post.id ? '...' : '删除'}
                                </button>
                              )}
                              <button
                                onClick={(e) => handleLike(post.id, e)}
                                disabled={likingId === post.id}
                                className={`flex items-center gap-1 text-xs transition-colors ${likedPosts.has(post.id) ? 'text-red-500' : 'text-[#6b7280] hover:text-red-400'} disabled:opacity-50`}
                              >
                                <HeartIcon size={14} filled={likedPosts.has(post.id)} />
                                <span>{post.likes}</span>
                              </button>
                              <span className="flex items-center gap-1 text-xs text-[#6b7280]">
                                <MessageCircleIcon size={14} />
                                {post.comments}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* 设置弹窗 */}
      {showSettings && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setShowSettings(false)}>
          <div className="lg-modal w-full max-w-md max-h-[80vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="sticky top-0 lg-topbar px-4 h-12 flex items-center justify-between">
              <h2 className="text-base font-semibold">频道设置</h2>
              <button onClick={() => setShowSettings(false)} className="text-[#6b7280] hover:text-[#9ca3af]">
                <XIcon size={20} />
              </button>
            </div>

            <div className="p-4 space-y-6">
              {/* 论坛管理员封禁功能 */}
              {isForumAdmin && (
                <div className="pb-4 border-b border-[#23272f]">
                  <h3 className="text-xs font-semibold text-[#9ca3af] uppercase mb-3">频道管理</h3>
                  {channel.banStatus === 'banned' ? (
                    <button onClick={handleUnbanChannel} disabled={banning} className="w-full py-2.5 bg-green-500 text-white text-sm font-medium rounded-xl disabled:opacity-50">
                      {banning ? '解封中...' : '解封频道'}
                    </button>
                  ) : (
                    <button onClick={() => setShowBanModal(true)} className="w-full py-2.5 bg-red-500 text-white text-sm font-medium rounded-xl">
                      封禁频道
                    </button>
                  )}
                </div>
              )}

              {/* 帖子管理 */}
              {(isAdmin || isForumAdmin || isModerator) && (
                <div className="pb-4 border-b border-[#23272f]">
                  <h3 className="text-xs font-semibold text-[#9ca3af] uppercase mb-3">帖子管理</h3>
                  <button onClick={openPostManagement} className="w-full py-2.5 bg-[#23272f] text-[#e5e7eb] text-sm font-medium rounded-xl flex items-center justify-center gap-2">
                    <EditIcon size={16} />
                    管理频道帖子
                  </button>
                </div>
              )}

              {/* 编辑频道信息 */}
              <div>
                <h3 className="text-xs font-semibold text-[#9ca3af] uppercase mb-3">基本信息</h3>
                <div className="space-y-3">
                  <div>
                    <label className="text-xs text-[#9ca3af] mb-1 block">频道名称</label>
                    <input
                      type="text"
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      maxLength={20}
                      className="w-full px-3 py-2.5 lg-input rounded-xl text-sm focus:outline-none focus:border-[#2d323c]"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-[#9ca3af] mb-1 block">频道描述</label>
                    <textarea
                      value={editingDescription}
                      onChange={(e) => setEditingDescription(e.target.value)}
                      maxLength={200}
                      rows={3}
                      className="w-full px-3 py-2.5 lg-input rounded-xl text-sm focus:outline-none focus:border-[#2d323c] resize-none"
                    />
                  </div>
                  <button
                    onClick={handleSaveChannel}
                    disabled={saving || !editingName.trim()}
                    className="w-full py-2.5 bg-gray-900 text-white text-sm font-medium rounded-xl disabled:opacity-50"
                  >
                    {saving ? '保存中...' : '保存修改'}
                  </button>
                </div>
              </div>

              {/* 管理员管理 */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs font-semibold text-[#9ca3af] uppercase">管理员</h3>
                  <button onClick={() => setShowAddAdmin(!showAddAdmin)} className="text-xs text-[#9ca3af] hover:text-[#f9fafb]">
                    + 添加
                  </button>
                </div>

                {showAddAdmin && (
                  <div className="mb-3 p-3 bg-[#0f1117] rounded-xl space-y-2">
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={adminSearchEmail}
                        onChange={(e) => setAdminSearchEmail(e.target.value)}
                        placeholder="输入用户邮箱"
                        className="flex-1 px-3 py-2 bg-[#181b22] border border-[#23272f] rounded-lg text-xs focus:outline-none"
                      />
                      <button onClick={handleSearchUser} className="px-3 py-2 bg-[#2d323c] text-[#e5e7eb] text-xs rounded-lg">
                        <SearchIcon size={14} />
                      </button>
                    </div>
                    {adminSearchResult && (
                      <div className="flex items-center justify-between p-2 lg-card rounded-lg border border-[rgba(255,255,255,0.07)] border-[#23272f]">
                        <div className="flex items-center gap-2">
                          <UserAvatar userId={adminSearchResult.id} name={adminSearchResult.username || adminSearchResult.email} size="small" />
                          <span className="text-xs font-medium">{adminSearchResult.username || adminSearchResult.email}</span>
                        </div>
                        <button onClick={() => handleAddAdmin(adminSearchResult.id)} disabled={addingAdmin} className="px-3 py-1 bg-gray-900 text-white text-xs rounded-lg disabled:opacity-50">
                          {addingAdmin ? '添加中...' : '添加'}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <div className="space-y-2">
                  {admins.map((admin) => (
                    <div key={admin.id} className="flex items-center justify-between p-2 bg-[#0f1117] rounded-lg">
                      <div className="flex items-center gap-2">
                        <UserAvatar userId={admin.userId} name={admin.username || admin.email} size="small" />
                        <div>
                          <div className="text-xs font-medium">{admin.username || admin.email}</div>
                          <div className="text-[10px] text-[#6b7280]">{admin.role === 'admin' ? '管理员' : '审核员'}</div>
                        </div>
                      </div>
                      {channel.creatorId !== admin.userId && (
                        <button onClick={() => handleRemoveAdmin(admin.userId)} className="text-[10px] text-[#6b7280] hover:text-red-500">
                          移除
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* 删除频道 */}
              {!channel.isOfficial && channel.creatorId === user?.id && (
                <div className="pt-4 border-t border-[#23272f]">
                  <button onClick={handleDeleteChannel} className="w-full py-2.5 border border-red-500/25 text-red-500 text-sm font-medium rounded-xl">
                    删除频道
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 封禁弹窗 */}
      {showBanModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setShowBanModal(false)}>
          <div className="lg-modal w-full max-w-sm" onClick={e => e.stopPropagation()}>
            <div className="px-4 h-12 border-b border-[#23272f] flex items-center">
              <h2 className="text-base font-semibold">封禁频道</h2>
            </div>
            <div className="p-4">
              <label className="text-xs text-[#9ca3af] mb-2 block">封禁理由</label>
              <textarea
                value={banReasonInput}
                onChange={(e) => setBanReasonInput(e.target.value)}
                placeholder="请输入封禁理由..."
                rows={3}
                className="w-full px-3 py-2.5 lg-input rounded-xl text-sm focus:outline-none resize-none"
              />
              <div className="flex gap-3 mt-4">
                <button onClick={() => setShowBanModal(false)} className="flex-1 py-2.5 bg-[#23272f] text-[#e5e7eb] text-sm font-medium rounded-xl">取消</button>
                <button onClick={handleBanChannel} disabled={banning || !banReasonInput.trim()} className="flex-1 py-2.5 bg-red-500 text-white text-sm font-medium rounded-xl disabled:opacity-50">
                  {banning ? '封禁中...' : '确认'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 帖子管理弹窗 */}
      {showPostManagement && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setShowPostManagement(false)}>
          <div className="lg-modal w-full max-w-2xl max-h-[85vh] overflow-hidden" onClick={e => e.stopPropagation()}>
            <div className="sticky top-0 lg-topbar px-4 h-12 flex items-center justify-between">
              <h2 className="text-base font-semibold">帖子管理</h2>
              <button onClick={() => setShowPostManagement(false)} className="text-[#6b7280] hover:text-[#9ca3af]">
                <XIcon size={20} />
              </button>
            </div>

            {/* 筛选标签 */}
            <div className="flex gap-2 px-4 py-3 border-b border-[#23272f]">
              <button onClick={() => setPostFilter('pending')} className={`px-3 py-1.5 text-xs rounded-lg font-medium ${postFilter === 'pending' ? 'bg-amber-500/15 text-amber-300' : 'bg-[#23272f] text-[#9ca3af]'}`}>
                待审核 ({managedPosts.filter(p => p.status === 'pending').length})
              </button>
              <button onClick={() => setPostFilter('approved')} className={`px-3 py-1.5 text-xs rounded-lg font-medium ${postFilter === 'approved' ? 'bg-green-500/15 text-green-300' : 'bg-[#23272f] text-[#9ca3af]'}`}>
                已通过 ({managedPosts.filter(p => p.status === 'approved').length})
              </button>
              <button onClick={() => setPostFilter('all')} className={`px-3 py-1.5 text-xs rounded-lg font-medium ${postFilter === 'all' ? 'bg-gray-900 text-white' : 'bg-[#23272f] text-[#9ca3af]'}`}>
                全部 ({managedPosts.length})
              </button>
            </div>

            {/* 帖子列表 */}
            <div className="overflow-y-auto max-h-[60vh] p-4">
              {managedPostsLoading ? (
                <div className="flex justify-center py-12"><LoadingSpinner size={32} /></div>
              ) : (
                (() => {
                  const filteredPosts = postFilter === 'all' ? managedPosts : managedPosts.filter(p => p.status === postFilter);
                  if (filteredPosts.length === 0) {
                    return (
                      <div className="text-center py-12 text-[#6b7280]">
                        <MessageCircleIcon size={32} className="mx-auto mb-2" />
                        <p className="text-sm">暂无{postFilter === 'pending' ? '待审核' : postFilter === 'approved' ? '已通过' : ''}帖子</p>
                      </div>
                    );
                  }

                  return (
                    <div className="space-y-3">
                      {filteredPosts.map(post => (
                        <div key={post.id} className="lg-soft rounded-xl p-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${post.status === 'pending' ? 'bg-amber-500/15 text-amber-300' : post.status === 'approved' ? 'bg-green-500/15 text-green-300' : 'bg-red-500/15 text-red-300'}`}>
                                  {post.status === 'pending' ? '待审核' : post.status === 'approved' ? '已通过' : '已拒绝'}
                                </span>
                                <span className="text-[10px] text-[#6b7280]">{post.createdAt}</span>
                              </div>
                              <h4 className="text-sm font-medium text-[#f9fafb] truncate">{post.title}</h4>
                              <p className="text-xs text-[#9ca3af] truncate mt-1">{post.content}</p>
                              <div className="flex items-center gap-2 mt-2">
                                <span className="text-xs text-[#6b7280]">作者: {post.authorUsername || post.author}</span>
                              </div>
                            </div>

                            <div className="flex flex-col gap-2">
                              {post.status === 'pending' && (
                                <>
                                  <button onClick={() => handleApprovePost(post.id)} disabled={moderatingPostId === post.id} className="px-3 py-1.5 bg-green-500 text-white text-xs rounded-lg disabled:opacity-50">
                                    {moderatingPostId === post.id ? '审核中...' : '通过'}
                                  </button>
                                  <button onClick={() => { setRejectingPostId(post.id); setRejectReasonInput(''); }} disabled={moderatingPostId === post.id} className="px-3 py-1.5 bg-red-500 text-white text-xs rounded-lg disabled:opacity-50">
                                    拒绝
                                  </button>
                                </>
                              )}
                              <button onClick={() => handleDeleteManagedPost(post.id)} disabled={deletingPostId === post.id} className="px-3 py-1.5 bg-[#2d323c] text-[#e5e7eb] text-xs rounded-lg disabled:opacity-50">
                                {deletingPostId === post.id ? '删除中...' : '删除'}
                              </button>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                })()
              )}
            </div>
          </div>
        </div>
      )}

      {/* 拒绝理由弹窗 */}
      {rejectingPostId !== null && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4" onClick={() => { setRejectingPostId(null); setRejectReasonInput(''); }}>
          <div className="lg-modal w-full max-w-sm" onClick={e => e.stopPropagation()}>
            <div className="px-4 h-12 border-b border-[#23272f] flex items-center">
              <h2 className="text-base font-semibold">拒绝帖子</h2>
            </div>
            <div className="p-4">
              <label className="text-xs text-[#9ca3af] mb-2 block">拒绝理由</label>
              <textarea
                value={rejectReasonInput}
                onChange={(e) => setRejectReasonInput(e.target.value)}
                placeholder="请输入拒绝理由..."
                rows={3}
                className="w-full px-3 py-2.5 lg-input rounded-xl text-sm focus:outline-none resize-none"
              />
              <div className="flex gap-3 mt-4">
                <button onClick={() => { setRejectingPostId(null); setRejectReasonInput(''); }} className="flex-1 py-2.5 bg-[#23272f] text-[#e5e7eb] text-sm font-medium rounded-xl">取消</button>
                <button onClick={handleRejectPost} disabled={!rejectReasonInput.trim()} className="flex-1 py-2.5 bg-red-500 text-white text-sm font-medium rounded-xl disabled:opacity-50">
                  确认拒绝
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <BottomNavigation />
    </div>
    </ResponsiveLayout>
  );
}
