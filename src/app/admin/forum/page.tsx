'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { LoadingIcon, TrashIcon, BackIcon, CheckIcon, XIcon, UserIcon, MessageIcon } from '@/components/ui-icons';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';

interface Post {
  id: number;
  title: string;
  content: string;
  author: string;
  category: string;
  createdAt: string;
  likes: number;
  comments: number;
  status: string;
  reject_reason: string | null;
  isMascot?: boolean;  // 是否是吉祥物发布的帖子
  isFeatured?: boolean;  // 是否是精选帖子
  isPinned?: boolean;  // 是否是置顶帖子
  channelId?: number;  // 所属频道ID
  channelName?: string;  // 所属频道名称
  image?: string;  // 帖子图片
  customConfig?: string;  // 自定义配置JSON
  hasCustomConfig?: boolean;  // 是否有自定义配置
  // 新增字段
  topics?: { id: number; name: string }[];  // 话题
  location?: string;  // 位置
  mentions?: { mentionedUserId: number; mentionedUsername: string }[];  // @用户
  poll?: {  // 投票
    id: number;
    question: string;
    options: { id: number; text: string; votes: number }[];
  };
  video?: {  // 视频
    id: number;
    videoUrl: string;
    duration?: number;
  };
}

interface Comment {
  id: number;
  postId: number;
  postTitle: string;
  author: string;
  content: string;
  createdAt: string;
  likes: number;
  isMascot?: boolean;  // 是否是吉祥物的评论
}

interface User {
  id: number;
  email: string;
  username: string;
  banStatus: string;
  banReason: string | null;
  createdAt: string;
  contributionPoints: number;
  postCount: number;
  commentCount: number;
}

type AdminTab = 'posts' | 'comments' | 'users';
type PostStatusTab = 'pending' | 'approved' | 'rejected';
type UserStatusTab = 'all' | 'active' | 'banned';

export default function AdminForumPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isModerator, setIsModerator] = useState(false);
  const [adminTab, setAdminTab] = useState<AdminTab>('posts');
  const [postStatusTab, setPostStatusTab] = useState<PostStatusTab>('pending');
  const [userStatusTab, setUserStatusTab] = useState<UserStatusTab>('all');
  
  const [posts, setPosts] = useState<Post[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  
  const [loading, setLoading] = useState(true);
  const [moderatingId, setModeratingId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [showRejectDialog, setShowRejectDialog] = useState(false);
  const [rejectingPostId, setRejectingPostId] = useState<number | null>(null);
  
  const [showBanDialog, setShowBanDialog] = useState(false);
  const [banReason, setBanReason] = useState('');
  const [banningUserId, setBanningUserId] = useState<number | null>(null);
  const [checkingAuth, setCheckingAuth] = useState(true);

  useEffect(() => {
    const initPage = async () => {
      const userStr = localStorage.getItem('user');
      if (!userStr) {
        router.push('/login');
        return;
      }
      const userData = JSON.parse(userStr);
      
      // 检查是否是管理员
      const adminCheck = ADMIN_EMAILS.includes(userData.email);
      
      if (adminCheck) {
        setUser(userData);
        setIsAdmin(true);
        setCheckingAuth(false);
        loadData();
      } else {
        // 不是管理员，检查是否是审核员
        try {
          const response = await fetch(`/api/admin/check-moderator/${encodeURIComponent(userData.email)}`);
          const data = await response.json();
          
          if (data.success && data.isModerator) {
            setUser(userData);
            setIsModerator(true);
            setCheckingAuth(false);
            loadData();
          } else {
            // 不是审核员，重定向到首页
            alert('您没有权限访问此页面');
            router.push('/home');
          }
        } catch (error) {
          console.error('检查审核员权限失败:', error);
          alert('权限检查失败');
          router.push('/home');
        }
      }
    };
    
    initPage();
  }, [router]);

  useEffect(() => {
    if (adminTab === 'posts') {
      loadPosts();
    } else if (adminTab === 'comments') {
      loadComments();
    } else if (adminTab === 'users') {
      loadUsers();
    }
  }, [adminTab, postStatusTab, userStatusTab]);

  const loadData = async () => {
    if (adminTab === 'posts') {
      loadPosts();
    } else if (adminTab === 'comments') {
      loadComments();
    } else if (adminTab === 'users') {
      loadUsers();
    }
  };

  const loadPosts = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/posts/list?limit=100&includeAll=true`);
      const data = await response.json();
      if (data.success) {
        setPosts(data.posts || []);
      }
    } catch (error) {
      console.error('加载帖子失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadComments = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/admin/comments?limit=100');
      const data = await response.json();
      if (data.success) {
        setComments(data.comments || []);
      }
    } catch (error) {
      console.error('加载评论失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadUsers = async () => {
    try {
      setLoading(true);
      const response = await fetch(`/api/admin/users?limit=100&status=${userStatusTab}`);
      const data = await response.json();
      if (data.success) {
        setUsers(data.users || []);
      }
    } catch (error) {
      console.error('加载用户失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleApprovePost = async (postId: number) => {
    if (!confirm('确定要通过这个帖子吗？')) return;
    
    setModeratingId(postId);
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
        alert('审核通过');
        loadPosts();
      } else {
        alert(data.error || '审核失败');
      }
    } catch (error) {
      console.error('审核失败:', error);
      alert('审核失败');
    } finally {
      setModeratingId(null);
    }
  };

  const handleRejectPostClick = (postId: number) => {
    setRejectingPostId(postId);
    setShowRejectDialog(true);
  };

  const handleRejectPost = async () => {
    if (!rejectReason.trim()) {
      alert('请填写拒绝理由');
      return;
    }
    
    setModeratingId(rejectingPostId);
    try {
      const response = await fetch(`/api/posts/${rejectingPostId}/moderate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'reject',
          rejectReason,
          moderatorId: user.id,
          moderatorEmail: user.email,
        }),
      });
      const data = await response.json();
      if (data.success) {
        alert('已拒绝该帖子');
        setShowRejectDialog(false);
        setRejectReason('');
        loadPosts();
      } else {
        alert(data.error || '审核失败');
      }
    } catch (error) {
      console.error('审核失败:', error);
      alert('审核失败');
    } finally {
      setModeratingId(null);
    }
  };

  const handleDeletePost = async (postId: number) => {
    if (!confirm('确定要删除这个帖子吗？')) return;
    
    try {
      const params = new URLSearchParams();
      if (user.id) params.append('userId', user.id.toString());
      if (user.email) params.append('userEmail', user.email);
      
      const response = await fetch(`/api/posts/${postId}?${params.toString()}`, {
        method: 'DELETE',
      });
      const data = await response.json();
      if (data.success) {
        alert('删除成功');
        loadPosts();
      } else {
        alert(data.error || '删除失败');
      }
    } catch (error) {
      console.error('删除失败:', error);
      alert('删除失败');
    }
  };

  const handleFeaturePost = async (postId: number, isFeatured: boolean) => {
    const action = isFeatured ? 'unfeature' : 'feature';
    const confirmMsg = isFeatured 
      ? '确定要取消精选这个帖子吗？' 
      : '确定要设为精选吗？精选帖子将显示在首页';
    
    if (!confirm(confirmMsg)) return;
    
    setModeratingId(postId);
    try {
      const response = await fetch(`/api/admin/posts/${postId}/feature`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          adminId: user.id,
        }),
      });
      const data = await response.json();
      if (data.success) {
        alert(isFeatured ? '已取消精选' : '已设为精选');
        loadPosts();
      } else {
        alert(data.error || '操作失败');
      }
    } catch (error) {
      console.error('操作失败:', error);
      alert('操作失败');
    } finally {
      setModeratingId(null);
    }
  };

  const handlePinPost = async (postId: number, isPinned: boolean) => {
    const confirmMsg = isPinned 
      ? '确定要取消置顶这个帖子吗？' 
      : '确定要置顶这个帖子吗？置顶帖子将显示在列表顶部';
    
    if (!confirm(confirmMsg)) return;
    
    setModeratingId(postId);
    try {
      const response = await fetch(`/api/posts/${postId}/pin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          pinned: !isPinned,
        }),
      });
      const data = await response.json();
      if (data.success) {
        alert(isPinned ? '已取消置顶' : '已置顶');
        loadPosts();
      } else {
        alert(data.error || '操作失败');
      }
    } catch (error) {
      console.error('操作失败:', error);
      alert('操作失败');
    } finally {
      setModeratingId(null);
    }
  };

  const handleDeleteComment = async (commentId: number) => {
    if (!confirm('确定要删除这条评论吗？')) return;
    
    try {
      const response = await fetch(`/api/admin/comments/${commentId}?adminId=${user.id}`, {
        method: 'DELETE',
      });
      const data = await response.json();
      if (data.success) {
        alert('删除成功');
        loadComments();
      } else {
        alert(data.error || '删除失败');
      }
    } catch (error) {
      console.error('删除失败:', error);
      alert('删除失败');
    }
  };

  const handleBanUserClick = (userId: number) => {
    setBanningUserId(userId);
    setShowBanDialog(true);
  };

  const handleBanUser = async () => {
    if (!banReason.trim()) {
      alert('请填写封禁理由');
      return;
    }
    
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/admin/users/${banningUserId}/ban`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          action: 'ban',
          banReason,
        }),
      });
      const data = await response.json();
      if (data.success) {
        alert('用户已封禁');
        setShowBanDialog(false);
        setBanReason('');
        loadUsers();
      } else {
        alert(data.error || '操作失败');
      }
    } catch (error) {
      console.error('操作失败:', error);
      alert('操作失败');
    }
  };

  const handleUnbanUser = async (userId: number) => {
    if (!confirm('确定要解封这个用户吗？')) return;
    
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/admin/users/${userId}/ban`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          action: 'unban',
        }),
      });
      const data = await response.json();
      if (data.success) {
        alert('用户已解封');
        loadUsers();
      } else {
        alert(data.error || '操作失败');
      }
    } catch (error) {
      console.error('操作失败:', error);
      alert('操作失败');
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'pending':
        return <span className="px-2 py-1 bg-yellow-500/15 text-yellow-300 rounded-full text-xs">待审核</span>;
      case 'approved':
        return <span className="px-2 py-1 bg-green-500/15 text-green-300 rounded-full text-xs">已通过</span>;
      case 'rejected':
        return <span className="px-2 py-1 bg-red-500/15 text-red-300 rounded-full text-xs">已拒绝</span>;
      default:
        return <span className="px-2 py-1 bg-[#23272f] text-[#e5e7eb] rounded-full text-xs">{status}</span>;
    }
  };

  const filteredPosts = posts.filter(post => post.status === postStatusTab);
  const filteredUsers = users.filter(user => {
    if (userStatusTab === 'all') return true;
    return user.banStatus === userStatusTab;
  });

  // 权限验证中显示加载状态
  if (checkingAuth) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0f1117]">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-[#2d323c] border-t-purple-600 rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-[#9ca3af]">验证权限中...</p>
        </div>
      </div>
    );
  }

  // 安全检查：未登录或非管理员/审核员不能访问
  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0f1117]">
        <div className="text-center">
          <div className="text-red-400 text-xl font-bold mb-4">访问被拒绝</div>
          <div className="text-[#9ca3af] mb-4">您没有权限访问此页面</div>
          <button
            onClick={() => router.push('/home')}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            返回首页
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0f1117] pb-20">
      {/* 顶部栏 */}
      <div className="lg-topbar px-4 py-4 flex items-center space-x-3 sticky top-0 z-10">
        <button onClick={() => router.push('/profile')} className="p-2 hover:bg-[#23272f] rounded-lg">
          <BackIcon className="w-6 h-6 text-[#e5e7eb]" />
        </button>
        <h1 className="text-lg font-semibold text-[#e5e7eb]">管理论坛</h1>
      </div>

      {/* 主要Tab切换 */}
      <div className="lg-soft px-4 py-3 flex space-x-2 border-b border-[rgba(255,255,255,0.05)]">
        <button
          onClick={() => setAdminTab('posts')}
          className={`flex-1 py-2 px-4 rounded-lg font-medium text-sm ${
            adminTab === 'posts' ? 'bg-purple-600 text-white' : 'bg-[#23272f] text-[#9ca3af]'
          }`}
        >
          帖子管理
        </button>
        <button
          onClick={() => setAdminTab('comments')}
          className={`flex-1 py-2 px-4 rounded-lg font-medium text-sm ${
            adminTab === 'comments' ? 'bg-purple-600 text-white' : 'bg-[#23272f] text-[#9ca3af]'
          }`}
        >
          评论管理
        </button>
        {/* 用户管理只有管理员可见 */}
        {isAdmin && (
          <button
            onClick={() => setAdminTab('users')}
            className={`flex-1 py-2 px-4 rounded-lg font-medium text-sm ${
              adminTab === 'users' ? 'bg-purple-600 text-white' : 'bg-[#23272f] text-[#9ca3af]'
            }`}
          >
            用户管理
          </button>
        )}
      </div>

      {/* 帖子管理 */}
      {adminTab === 'posts' && (
        <>
          {/* 帖子状态Tab */}
          <div className="lg-soft px-4 py-3 flex space-x-2 border-b border-[rgba(255,255,255,0.05)]">
            <button
              onClick={() => setPostStatusTab('pending')}
              className={`flex-1 py-2 px-4 rounded-lg font-medium text-sm ${
                postStatusTab === 'pending' ? 'bg-yellow-500/15 text-yellow-300' : 'bg-[#23272f] text-[#9ca3af]'
              }`}
            >
              待审核 ({posts.filter(p => p.status === 'pending').length})
            </button>
            <button
              onClick={() => setPostStatusTab('approved')}
              className={`flex-1 py-2 px-4 rounded-lg font-medium text-sm ${
                postStatusTab === 'approved' ? 'bg-green-500/15 text-green-300' : 'bg-[#23272f] text-[#9ca3af]'
              }`}
            >
              已通过 ({posts.filter(p => p.status === 'approved').length})
            </button>
            <button
              onClick={() => setPostStatusTab('rejected')}
              className={`flex-1 py-2 px-4 rounded-lg font-medium text-sm ${
                postStatusTab === 'rejected' ? 'bg-red-500/15 text-red-300' : 'bg-[#23272f] text-[#9ca3af]'
              }`}
            >
              已拒绝 ({posts.filter(p => p.status === 'rejected').length})
            </button>
          </div>

          {/* 帖子列表 */}
          <div className="px-4 py-4 space-y-4">
            {loading ? (
              <div className="flex justify-center py-12">
                <LoadingIcon className="w-10 h-10 animate-spin text-purple-400" />
              </div>
            ) : filteredPosts.length === 0 ? (
              <div className="text-center py-12">
                <div className="text-[#6b7280] text-5xl mb-4">📋</div>
                <div className="text-[#9ca3af]">暂无帖子</div>
              </div>
            ) : (
              filteredPosts.map((post) => (
                <div key={post.id} className="lg-card rounded-2xl p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1">
                      <div className="flex items-center space-x-2 mb-2 flex-wrap">
                        {post.isFeatured && (
                          <span className="text-xs px-2 py-1 rounded-full bg-amber-500/15 text-amber-300 font-medium shadow-sm">
                            ⭐ 精选
                          </span>
                        )}
                        {post.isPinned && (
                          <span className="text-xs px-2 py-1 rounded-full bg-blue-500/15 text-blue-300 font-medium shadow-sm">
                            📌 置顶
                          </span>
                        )}
                        {post.isMascot && (
                          <span className="text-xs px-2 py-1 rounded-full bg-gradient-to-r from-purple-500 to-pink-500 text-white font-medium shadow-sm">
                            🎊 吉祥物发布
                          </span>
                        )}
                        {getStatusBadge(post.status)}
                        <span className="text-sm text-purple-400">{post.category}</span>
                        {post.channelName && (
                          <span className="text-xs px-2 py-1 rounded-full bg-indigo-500/15 text-indigo-300 font-medium">
                            📢 {post.channelName}
                          </span>
                        )}
                        <span className="text-xs text-[#6b7280]">{post.createdAt}</span>
                      </div>
                      <h3 className="font-medium text-[#e5e7eb] mb-2">{post.title}</h3>
                      <div className="text-sm text-[#9ca3af] mb-2">作者：{post.author}</div>
                      <div className="text-[#9ca3af] text-sm whitespace-pre-wrap mb-2">
                        {post.content}
                      </div>
                      {/* 显示帖子图片 */}
                      {post.image && (
                        <div className="mt-3 mb-2">
                          <img 
                            src={post.image} 
                            alt="帖子图片" 
                            className="max-w-full h-auto max-h-60 rounded-lg border border-[#2d323c]"
                            onError={(e) => {
                              const target = e.target as HTMLImageElement;
                              target.style.display = 'none';
                            }}
                          />
                        </div>
                      )}
                      
                      {/* 视频显示 */}
                      {post.video && post.video.videoUrl && (
                        <div className="mt-3 mb-2">
                          <div className="flex items-center gap-2 text-xs text-blue-400 mb-2">
                            <span>🎬</span>
                            <span>视频帖子</span>
                            {post.video.duration && (
                              <span className="text-[#6b7280]">
                                ({Math.floor(post.video.duration / 60)}:{String(Math.floor(post.video.duration % 60)).padStart(2, '0')})
                              </span>
                            )}
                          </div>
                          <video 
                            src={post.video.videoUrl} 
                            controls 
                            className="max-w-full h-auto max-h-60 rounded-lg border border-[#2d323c]"
                          />
                        </div>
                      )}
                      
                      {/* 话题显示 */}
                      {post.topics && post.topics.length > 0 && (
                        <div className="mt-2 mb-2 flex flex-wrap gap-2">
                          {post.topics.map((topic) => (
                            <span 
                              key={topic.id}
                              className="text-xs px-2 py-1 rounded-full bg-blue-500/10 text-blue-400"
                            >
                              #{topic.name}
                            </span>
                          ))}
                        </div>
                      )}
                      
                      {/* 位置显示 */}
                      {post.location && (
                        <div className="mt-2 mb-2 flex items-center gap-1 text-xs text-[#9ca3af]">
                          <span>📍</span>
                          <span>{post.location}</span>
                        </div>
                      )}
                      
                      {/* @用户显示 */}
                      {post.mentions && post.mentions.length > 0 && (
                        <div className="mt-2 mb-2 flex flex-wrap items-center gap-1 text-xs text-[#9ca3af]">
                          <span>👥</span>
                          {post.mentions.map((mention, index) => (
                            <span key={mention.mentionedUserId}>
                              @{mention.mentionedUsername}
                              {index < post.mentions!.length - 1 && '、'}
                            </span>
                          ))}
                        </div>
                      )}
                      
                      {/* 投票显示 */}
                      {post.poll && (
                        <div className="mt-3 mb-2 p-3 bg-[#0f1117] rounded-lg border border-[#2d323c]">
                          <div className="text-xs text-purple-400 font-medium mb-2 flex items-center">
                            <span className="mr-1">📊</span> 投票: {post.poll.question}
                          </div>
                          <div className="space-y-1">
                            {post.poll.options.map((option) => (
                              <div key={option.id} className="text-xs text-[#9ca3af] flex items-center justify-between bg-[#181b22] p-2 rounded">
                                <span>{option.text}</span>
                                <span className="text-[#6b7280]">{option.votes}票</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      {/* 显示自定义配置 */}
                      {post.hasCustomConfig && post.customConfig && (
                        <div className="mt-3 p-3 bg-purple-500/10 rounded-lg border border-purple-500/25">
                          <div className="text-xs text-purple-400 font-medium mb-2 flex items-center">
                            <span className="mr-1">🎨</span> 自定义配置
                          </div>
                          <pre className="text-xs text-[#9ca3af] overflow-x-auto whitespace-pre-wrap">
                            {(() => {
                              try {
                                const config = JSON.parse(post.customConfig);
                                return JSON.stringify(config, null, 2);
                              } catch {
                                return post.customConfig;
                              }
                            })()}
                          </pre>
                        </div>
                      )}
                      {post.reject_reason && (
                        <div className="text-sm text-red-400 mt-2 p-2 bg-red-500/10 rounded-lg">
                          拒绝理由：{post.reject_reason}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 操作按钮 */}
                  <div className="flex items-center space-x-3 mt-4 pt-4 border-t">
                    {postStatusTab === 'pending' && (
                      <>
                        <button
                          onClick={() => handleApprovePost(post.id)}
                          disabled={moderatingId === post.id}
                          className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg flex items-center justify-center space-x-2 disabled:opacity-50 hover:bg-green-700"
                        >
                          <CheckIcon className="w-5 h-5" />
                          <span>{moderatingId === post.id ? '审核中...' : '通过'}</span>
                        </button>
                        <button
                          onClick={() => handleRejectPostClick(post.id)}
                          disabled={moderatingId === post.id}
                          className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg flex items-center justify-center space-x-2 disabled:opacity-50 hover:bg-red-700"
                        >
                          <XIcon className="w-5 h-5" />
                          <span>拒绝</span>
                        </button>
                      </>
                    )}
                    {postStatusTab === 'approved' && (
                      <>
                        <button
                          onClick={() => handleFeaturePost(post.id, post.isFeatured || false)}
                          disabled={moderatingId === post.id}
                          className={`flex-1 px-4 py-2 text-white rounded-lg flex items-center justify-center space-x-2 disabled:opacity-50 ${
                            post.isFeatured ? 'bg-gray-600 hover:bg-gray-700' : 'bg-amber-500 hover:bg-amber-600'
                          }`}
                        >
                          <span className="text-lg">{post.isFeatured ? '✓' : '⭐'}</span>
                          <span>{moderatingId === post.id ? '操作中...' : (post.isFeatured ? '取消精选' : '设为精选')}</span>
                        </button>
                        <button
                          onClick={() => handlePinPost(post.id, post.isPinned || false)}
                          disabled={moderatingId === post.id}
                          className={`flex-1 px-4 py-2 text-white rounded-lg flex items-center justify-center space-x-2 disabled:opacity-50 ${
                            post.isPinned ? 'bg-gray-600 hover:bg-gray-700' : 'bg-blue-600 hover:bg-blue-700'
                          }`}
                        >
                          <span className="text-lg">{post.isPinned ? '📌' : '📍'}</span>
                          <span>{moderatingId === post.id ? '操作中...' : (post.isPinned ? '取消置顶' : '置顶')}</span>
                        </button>
                      </>
                    )}
                    <button
                      onClick={() => handleDeletePost(post.id)}
                      className="p-2 text-red-500 hover:bg-red-500/10 rounded-lg"
                    >
                      <TrashIcon className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      )}

      {/* 评论管理 */}
      {adminTab === 'comments' && (
        <div className="px-4 py-4 space-y-4">
          {loading ? (
            <div className="flex justify-center py-12">
              <LoadingIcon className="w-10 h-10 animate-spin text-purple-400" />
            </div>
          ) : comments.length === 0 ? (
            <div className="text-center py-12">
              <div className="text-[#6b7280] text-5xl mb-4">💬</div>
              <div className="text-[#9ca3af]">暂无评论</div>
            </div>
          ) : (
            comments.map((comment) => (
              <div key={comment.id} className="lg-card rounded-2xl p-4">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1">
                    <div className="flex items-center space-x-2 mb-2">
                      <MessageIcon className="w-4 h-4 text-blue-400" />
                      <span className="text-sm text-blue-400">{comment.postTitle}</span>
                      <span className="text-xs text-[#6b7280]">{comment.createdAt}</span>
                    </div>
                    <div className="text-sm text-[#9ca3af] mb-2 flex items-center space-x-2">
                      <span>评论者：{comment.author}</span>
                      {comment.isMascot && (
                        <span className="text-xs px-2 py-0.5 rounded-full bg-gradient-to-r from-purple-500 to-pink-500 text-white font-medium shadow-sm">
                          🎊 吉祥物精选
                        </span>
                      )}
                    </div>
                    <div className="text-[#9ca3af] text-sm whitespace-pre-wrap">
                      {comment.content}
                    </div>
                  </div>
                </div>

                {/* 操作按钮 */}
                <div className="flex items-center justify-between mt-4 pt-4 border-t">
                  <div className="flex items-center space-x-4 text-sm text-[#9ca3af]">
                    <span>👍 {comment.likes}</span>
                  </div>
                  <button
                    onClick={() => handleDeleteComment(comment.id)}
                    className="px-4 py-2 bg-red-600 text-white rounded-lg text-sm hover:bg-red-700"
                  >
                    删除评论
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* 用户管理 */}
      {adminTab === 'users' && (
        <>
          {/* 用户状态Tab */}
          <div className="lg-soft px-4 py-3 flex space-x-2 border-b border-[rgba(255,255,255,0.05)]">
            <button
              onClick={() => setUserStatusTab('all')}
              className={`flex-1 py-2 px-4 rounded-lg font-medium text-sm ${
                userStatusTab === 'all' ? 'bg-purple-500/15 text-purple-300' : 'bg-[#23272f] text-[#9ca3af]'
              }`}
            >
              全部 ({users.length})
            </button>
            <button
              onClick={() => setUserStatusTab('active')}
              className={`flex-1 py-2 px-4 rounded-lg font-medium text-sm ${
                userStatusTab === 'active' ? 'bg-green-500/15 text-green-300' : 'bg-[#23272f] text-[#9ca3af]'
              }`}
            >
              正常 ({users.filter(u => u.banStatus === 'active').length})
            </button>
            <button
              onClick={() => setUserStatusTab('banned')}
              className={`flex-1 py-2 px-4 rounded-lg font-medium text-sm ${
                userStatusTab === 'banned' ? 'bg-red-500/15 text-red-300' : 'bg-[#23272f] text-[#9ca3af]'
              }`}
            >
              已封禁 ({users.filter(u => u.banStatus === 'banned').length})
            </button>
          </div>

          {/* 用户列表 */}
          <div className="px-4 py-4 space-y-4">
            {loading ? (
              <div className="flex justify-center py-12">
                <LoadingIcon className="w-10 h-10 animate-spin text-purple-400" />
              </div>
            ) : filteredUsers.length === 0 ? (
              <div className="text-center py-12">
                <div className="text-[#6b7280] text-5xl mb-4">👥</div>
                <div className="text-[#9ca3af]">暂无用户</div>
              </div>
            ) : (
              filteredUsers.map((user) => (
                <div key={user.id} className="lg-card rounded-2xl p-4">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center space-x-3">
                      <div className="w-12 h-12 rounded-full bg-purple-500/15 flex items-center justify-center">
                        <UserIcon className="w-6 h-6 text-purple-400" />
                      </div>
                      <div>
                        <div className="font-medium text-[#e5e7eb]">{user.username}</div>
                        <div className="text-sm text-[#9ca3af]">{user.email}</div>
                        <div className="text-xs text-[#6b7280] mt-1">
                          注册于 {user.createdAt}
                        </div>
                      </div>
                    </div>
                    {user.banStatus === 'banned' ? (
                      <span className="px-2 py-1 bg-red-500/15 text-red-300 rounded-full text-xs">已封禁</span>
                    ) : (
                      <span className="px-2 py-1 bg-green-500/15 text-green-300 rounded-full text-xs">正常</span>
                    )}
                  </div>

                  <div className="grid grid-cols-3 gap-4 mb-4 p-3 bg-[#0f1117] rounded-lg">
                    <div className="text-center">
                      <div className="text-lg font-semibold text-[#e5e7eb]">{user.contributionPoints}</div>
                      <div className="text-xs text-[#9ca3af]">贡献点</div>
                    </div>
                    <div className="text-center">
                      <div className="text-lg font-semibold text-[#e5e7eb]">{user.postCount}</div>
                      <div className="text-xs text-[#9ca3af]">帖子</div>
                    </div>
                    <div className="text-center">
                      <div className="text-lg font-semibold text-[#e5e7eb]">{user.commentCount}</div>
                      <div className="text-xs text-[#9ca3af]">评论</div>
                    </div>
                  </div>

                  {user.banReason && (
                    <div className="text-sm text-red-400 mb-4 p-2 bg-red-500/10 rounded-lg">
                      封禁理由：{user.banReason}
                    </div>
                  )}

                  {/* 操作按钮 */}
                  <div className="flex items-center space-x-3">
                    {user.banStatus === 'active' ? (
                      <button
                        onClick={() => handleBanUserClick(user.id)}
                        className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg text-sm hover:bg-red-700"
                      >
                        封禁用户
                      </button>
                    ) : (
                      <button
                        onClick={() => handleUnbanUser(user.id)}
                        className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg text-sm hover:bg-green-700"
                      >
                        解封用户
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </>
      )}

      {/* 拒绝帖子对话框 */}
      {showRejectDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="lg-modal w-full max-w-md">
            <h3 className="text-lg font-semibold mb-4">拒绝帖子</h3>
            <textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="请输入拒绝理由..."
              className="w-full p-3 border border-[#2d323c] rounded-lg mb-4 h-32 resize-none"
            />
            <div className="flex space-x-3">
              <button
                onClick={() => {
                  setShowRejectDialog(false);
                  setRejectReason('');
                }}
                className="flex-1 px-4 py-2 border border-[#2d323c] rounded-lg text-[#e5e7eb]"
              >
                取消
              </button>
              <button
                onClick={handleRejectPost}
                disabled={moderatingId !== null}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg disabled:opacity-50"
              >
                {moderatingId !== null ? '提交中...' : '确认拒绝'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 封禁用户对话框 */}
      {showBanDialog && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="lg-modal w-full max-w-md">
            <h3 className="text-lg font-semibold mb-4">封禁用户</h3>
            <textarea
              value={banReason}
              onChange={(e) => setBanReason(e.target.value)}
              placeholder="请输入封禁理由..."
              className="w-full p-3 border border-[#2d323c] rounded-lg mb-4 h-32 resize-none"
            />
            <div className="flex space-x-3">
              <button
                onClick={() => {
                  setShowBanDialog(false);
                  setBanReason('');
                }}
                className="flex-1 px-4 py-2 border border-[#2d323c] rounded-lg text-[#e5e7eb]"
              >
                取消
              </button>
              <button
                onClick={handleBanUser}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg"
              >
                确认封禁
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
