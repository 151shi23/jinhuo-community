'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

// 图标组件
function ChevronLeftIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="m15 18-6-6 6-6"/>
    </svg>
  );
}

function HeartIcon({ size = 16, filled = false, className = '' }: { size?: number; filled?: boolean; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.5" className={className}>
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
    </svg>
  );
}

function MessageCircleIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
    </svg>
  );
}

function PlusIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <line x1="12" y1="5" x2="12" y2="19"/>
      <line x1="5" y1="12" x2="19" y2="12"/>
    </svg>
  );
}

function MoreIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="1"/>
      <circle cx="19" cy="12" r="1"/>
      <circle cx="5" cy="12" r="1"/>
    </svg>
  );
}

function ImageIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
      <circle cx="8.5" cy="8.5" r="1.5"/>
      <polyline points="21 15 16 10 5 21"/>
    </svg>
  );
}

function XIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <line x1="18" y1="6" x2="6" y2="18"/>
      <line x1="6" y1="6" x2="18" y2="18"/>
    </svg>
  );
}

function PinIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <line x1="12" y1="17" x2="12" y2="22"/>
      <path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"/>
    </svg>
  );
}

function TrashIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 6h18"/>
      <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/>
      <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>
    </svg>
  );
}

interface Comment {
  id: number;
  content: string;
  replyTo: number | null;
  createdAt: string;
  author: {
    id: number;
    username: string;
  };
}

interface Post {
  id: number;
  content: string;
  images: string[];
  likes: number;
  commentsCount: number;
  isPinned: boolean;
  createdAt: string;
  author: {
    id: number;
    username: string;
  };
  isLiked: boolean;
}

export default function BoardDetailPage({ params }: { params: Promise<{ id: string; boardId: string }> }) {
  const resolvedParams = use(params);
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [boardName, setBoardName] = useState('');
  const [isMemberOnly, setIsMemberOnly] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isOwner, setIsOwner] = useState(false);
  const [isMuted, setIsMuted] = useState(false);

  // 发布弹窗
  const [showPostDialog, setShowPostDialog] = useState(false);
  const [newContent, setNewContent] = useState('');
  const [posting, setPosting] = useState(false);

  // 评论弹窗
  const [showCommentDialog, setShowCommentDialog] = useState(false);
  const [currentPostId, setCurrentPostId] = useState<number | null>(null);
  const [comments, setComments] = useState<Comment[]>([]);
  const [newComment, setNewComment] = useState('');
  const [loadingComments, setLoadingComments] = useState(false);
  const [submittingComment, setSubmittingComment] = useState(false);

  // 帖子操作菜单
  const [showActionMenu, setShowActionMenu] = useState(false);
  const [actionPostId, setActionPostId] = useState<number | null>(null);
  const [actionPostAuthorId, setActionPostAuthorId] = useState<number | null>(null);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      setUser(JSON.parse(userStr));
    }
  }, []);

  useEffect(() => {
    if (resolvedParams.id && resolvedParams.boardId && user?.id) {
      loadChannelInfo();
      loadPosts();
      checkMuteStatus();
    }
  }, [resolvedParams.id, resolvedParams.boardId, user?.id]);

  const loadChannelInfo = async () => {
    try {
      const response = await fetch(`/api/channel-pro/${resolvedParams.id}?userId=${user.id}`);
      const data = await response.json();
      
      if (data.success) {
        const channel = data.channel;
        setIsOwner(channel.ownerId === user.id);
        setIsAdmin(channel.isAdmin || false);
        
        const board = channel?.boards?.find((b: any) => b.id === parseInt(resolvedParams.boardId));
        if (board) {
          setBoardName(board.name);
          setIsMemberOnly(board.is_member_only);
        }
      }
    } catch (error) {
      console.error('加载频道信息失败:', error);
    }
  };

  const checkMuteStatus = async () => {
    try {
      const response = await fetch(
        `/api/channel-pro/${resolvedParams.id}/mute?userId=${user.id}&targetUserId=${user.id}`
      );
      const data = await response.json();
      if (data.success) {
        setIsMuted(data.isMuted);
      }
    } catch (error) {
      console.error('检查禁言状态失败:', error);
    }
  };

  const loadPosts = async () => {
    setLoading(true);
    try {
      const response = await fetch(
        `/api/channel-pro/${resolvedParams.id}/boards/${resolvedParams.boardId}/posts?userId=${user.id}`
      );
      const data = await response.json();

      if (data.success) {
        setPosts(data.posts);
      } else {
        console.error('获取帖子失败:', data.error);
      }
    } catch (error) {
      console.error('加载帖子失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handlePost = async () => {
    if (!newContent.trim()) {
      alert('请输入内容');
      return;
    }

    if (isMuted) {
      alert('您已被禁言，无法发布帖子');
      return;
    }

    setPosting(true);
    try {
      const response = await fetch(
        `/api/channel-pro/${resolvedParams.id}/boards/${resolvedParams.boardId}/posts`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: user.id,
            content: newContent.trim()
          })
        }
      );

      const data = await response.json();
      if (data.success) {
        setNewContent('');
        setShowPostDialog(false);
        loadPosts();
      } else {
        alert(data.error || '发布失败');
      }
    } catch (error) {
      console.error('发布失败:', error);
      alert('发布失败');
    } finally {
      setPosting(false);
    }
  };

  const handleLike = async (postId: number, isLiked: boolean) => {
    try {
      const response = await fetch(
        `/api/channel-pro/${resolvedParams.id}/boards/${resolvedParams.boardId}/posts/${postId}/like`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: user.id,
            action: isLiked ? 'unlike' : 'like'
          })
        }
      );

      const data = await response.json();
      if (data.success) {
        setPosts(posts.map(p => {
          if (p.id === postId) {
            return {
              ...p,
              isLiked: !isLiked,
              likes: isLiked ? p.likes - 1 : p.likes + 1
            };
          }
          return p;
        }));
      }
    } catch (error) {
      console.error('点赞失败:', error);
    }
  };

  const openComments = async (postId: number) => {
    setCurrentPostId(postId);
    setShowCommentDialog(true);
    await loadComments(postId);
  };

  const loadComments = async (postId: number) => {
    setLoadingComments(true);
    try {
      const response = await fetch(
        `/api/channel-pro/${resolvedParams.id}/boards/${resolvedParams.boardId}/posts/${postId}/comments`
      );
      const data = await response.json();
      if (data.success) {
        setComments(data.comments);
      }
    } catch (error) {
      console.error('加载评论失败:', error);
    } finally {
      setLoadingComments(false);
    }
  };

  const handleSubmitComment = async () => {
    if (!newComment.trim()) return;
    if (isMuted) {
      alert('您已被禁言，无法发表评论');
      return;
    }

    setSubmittingComment(true);
    try {
      const response = await fetch(
        `/api/channel-pro/${resolvedParams.id}/boards/${resolvedParams.boardId}/posts/${currentPostId}/comments`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: user.id,
            content: newComment.trim()
          })
        }
      );

      const data = await response.json();
      if (data.success) {
        setNewComment('');
        await loadComments(currentPostId!);
        // 更新帖子评论数
        setPosts(posts.map(p => {
          if (p.id === currentPostId) {
            return { ...p, commentsCount: p.commentsCount + 1 };
          }
          return p;
        }));
      } else {
        alert(data.error || '评论失败');
      }
    } catch (error) {
      console.error('评论失败:', error);
      alert('评论失败');
    } finally {
      setSubmittingComment(false);
    }
  };

  const openActionMenu = (postId: number, authorId: number) => {
    setActionPostId(postId);
    setActionPostAuthorId(authorId);
    setShowActionMenu(true);
  };

  const handleDeletePost = async () => {
    if (!confirm('确定要删除这条帖子吗？')) return;

    try {
      const response = await fetch(
        `/api/channel-pro/${resolvedParams.id}/boards/${resolvedParams.boardId}/posts/${actionPostId}?userId=${user.id}`,
        { method: 'DELETE' }
      );

      const data = await response.json();
      if (data.success) {
        setPosts(posts.filter(p => p.id !== actionPostId));
        setShowActionMenu(false);
      } else {
        alert(data.error || '删除失败');
      }
    } catch (error) {
      console.error('删除失败:', error);
      alert('删除失败');
    }
  };

  const handlePinPost = async (isPinned: boolean) => {
    try {
      const response = await fetch(
        `/api/channel-pro/${resolvedParams.id}/boards/${resolvedParams.boardId}/posts/${actionPostId}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: user.id,
            isPinned: !isPinned
          })
        }
      );

      const data = await response.json();
      if (data.success) {
        setPosts(posts.map(p => {
          if (p.id === actionPostId) {
            return { ...p, isPinned: !isPinned };
          }
          return p;
        }));
        setShowActionMenu(false);
      } else {
        alert(data.error || '操作失败');
      }
    } catch (error) {
      console.error('操作失败:', error);
      alert('操作失败');
    }
  };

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
    
    return `${date.getMonth() + 1}月${date.getDate()}日`;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#181b22] flex items-center justify-center">
        <div className="text-[#6b7280]">加载中...</div>
      </div>
    );
  }

  return (
    <ResponsiveLayout user={user} title="频道版块" showRightPanel={false}>
    <div className="min-h-screen bg-[#181b22] pb-20 lg:pb-0">
      {/* 头部 */}
      <div className="sticky top-0 z-20 lg-topbar">
        <div className="flex items-center justify-between px-4 h-12">
          <button
            onClick={() => router.back()}
            className="w-8 h-8 flex items-center justify-center"
          >
            <ChevronLeftIcon size={20} />
          </button>
          <h1 className="font-semibold text-[#f9fafb]">{boardName || '板块'}</h1>
          <button
            onClick={() => setShowPostDialog(true)}
            className="w-8 h-8 flex items-center justify-center"
          >
            <PlusIcon size={20} />
          </button>
        </div>
      </div>

      {/* 帖子列表 */}
      <div className="divide-y divide-gray-100">
        {posts.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-[#6b7280]">暂无帖子</p>
            <button
              onClick={() => setShowPostDialog(true)}
              className="mt-4 px-4 py-2 bg-black text-white rounded-lg text-sm"
            >
              发布第一条说说
            </button>
          </div>
        ) : (
          posts.map((post) => (
            <div key={post.id} className="p-4">
              {/* 用户信息 */}
              <div className="flex items-center gap-3 mb-3">
                <div className="w-10 h-10 bg-[#2d323c] rounded-full flex items-center justify-center font-medium text-[#9ca3af]">
                  {post.author.username?.charAt(0).toUpperCase()}
                </div>
                <div className="flex-1">
                  <p className="font-medium text-[#f9fafb]">{post.author.username}</p>
                  <p className="text-xs text-[#6b7280]">{formatTime(post.createdAt)}</p>
                </div>
                {post.isPinned && (
                  <span className="px-2 py-0.5 bg-[#23272f] text-[#9ca3af] text-xs rounded flex items-center gap-1">
                    <PinIcon size={12} />
                    置顶
                  </span>
                )}
                <button
                  onClick={() => openActionMenu(post.id, post.author.id)}
                  className="w-8 h-8 flex items-center justify-center text-[#6b7280]"
                >
                  <MoreIcon size={18} />
                </button>
              </div>

              {/* 内容 */}
              <p className="text-[#e5e7eb] mb-3 whitespace-pre-wrap">{post.content}</p>

              {/* 图片 */}
              {post.images && post.images.length > 0 && (
                <div className={`grid gap-2 mb-3 ${
                  post.images.length === 1 ? 'grid-cols-1' :
                  post.images.length === 2 ? 'grid-cols-2' :
                  'grid-cols-3'
                }`}>
                  {post.images.map((img, idx) => (
                    <img
                      key={idx}
                      src={img}
                      alt=""
                      className="w-full aspect-square object-cover rounded-lg bg-[#23272f]"
                    />
                  ))}
                </div>
              )}

              {/* 互动栏 */}
              <div className="flex items-center gap-6 text-[#6b7280]">
                <button
                  onClick={() => handleLike(post.id, post.isLiked)}
                  className={`flex items-center gap-1 ${post.isLiked ? 'text-red-500' : ''}`}
                >
                  <HeartIcon size={16} filled={post.isLiked} />
                  <span className="text-sm">{post.likes || 0}</span>
                </button>
                <button
                  onClick={() => openComments(post.id)}
                  className="flex items-center gap-1"
                >
                  <MessageCircleIcon size={16} />
                  <span className="text-sm">{post.commentsCount || 0}</span>
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* 发布弹窗 */}
      {showPostDialog && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end">
          <div className="lg-modal w-full rounded-t-2xl p-4 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-lg">发布说说</h3>
              <button
                onClick={() => setShowPostDialog(false)}
                className="w-8 h-8 flex items-center justify-center"
              >
                <XIcon size={18} />
              </button>
            </div>

            {isMuted && (
              <div className="mb-3 p-3 bg-red-500/10 text-red-400 text-sm rounded-lg">
                您已被禁言，无法发布帖子
              </div>
            )}

            <textarea
              value={newContent}
              onChange={(e) => setNewContent(e.target.value)}
              placeholder="说点什么..."
              className="w-full h-32 p-3 border border-[#2d323c] rounded-xl resize-none focus:outline-none focus:border-gray-400"
              maxLength={500}
              disabled={isMuted}
            />

            <div className="flex items-center justify-between mt-3">
              <div className="flex items-center gap-4 text-[#6b7280]">
                <button className="flex items-center gap-1">
                  <ImageIcon size={18} />
                  <span className="text-sm">图片</span>
                </button>
              </div>
              <span className="text-sm text-[#6b7280]">{newContent.length}/500</span>
            </div>

            <button
              onClick={handlePost}
              disabled={posting || !newContent.trim() || isMuted}
              className="w-full mt-4 py-3 bg-black text-white rounded-xl font-medium disabled:bg-gray-300"
            >
              {posting ? '发布中...' : '发布'}
            </button>
          </div>
        </div>
      )}

      {/* 评论弹窗 */}
      {showCommentDialog && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end">
          <div className="lg-modal w-full rounded-t-2xl max-h-[70vh] flex flex-col">
            <div className="flex items-center justify-between p-4 border-b border-[#23272f]">
              <h3 className="font-semibold">评论</h3>
              <button
                onClick={() => setShowCommentDialog(false)}
                className="w-8 h-8 flex items-center justify-center"
              >
                <XIcon size={18} />
              </button>
            </div>

            {/* 评论列表 */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {loadingComments ? (
                <div className="text-center py-10 text-[#6b7280]">加载中...</div>
              ) : comments.length === 0 ? (
                <div className="text-center py-10 text-[#6b7280]">暂无评论</div>
              ) : (
                comments.map((comment) => (
                  <div key={comment.id} className="flex gap-3">
                    <div className="w-8 h-8 bg-[#2d323c] rounded-full flex items-center justify-center text-sm font-medium text-[#9ca3af] flex-shrink-0">
                      {comment.author.username?.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm">{comment.author.username}</span>
                        <span className="text-xs text-[#6b7280]">{formatTime(comment.createdAt)}</span>
                      </div>
                      <p className="text-[#e5e7eb] text-sm mt-1">{comment.content}</p>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* 评论输入框 */}
            <div className="p-4 border-t border-[#23272f]">
              {isMuted && (
                <div className="mb-2 text-red-500 text-xs">您已被禁言，无法发表评论</div>
              )}
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  placeholder="发表评论..."
                  className="flex-1 px-4 py-2 bg-[#23272f] rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-gray-300"
                  disabled={isMuted}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSubmitComment();
                    }
                  }}
                />
                <button
                  onClick={handleSubmitComment}
                  disabled={submittingComment || !newComment.trim() || isMuted}
                  className="px-4 py-2 bg-black text-white rounded-full text-sm font-medium disabled:bg-gray-300"
                >
                  发送
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 帖子操作菜单 */}
      {showActionMenu && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end" onClick={() => setShowActionMenu(false)}>
          <div className="lg-modal w-full rounded-t-2xl p-4" onClick={(e) => e.stopPropagation()}>
            <div className="space-y-2">
              {/* 作者可删除自己的帖子 */}
              {actionPostAuthorId === user?.id && (
                <button
                  onClick={handleDeletePost}
                  className="w-full py-3 text-red-500 font-medium text-center hover:bg-[#0f1117] rounded-lg"
                >
                  删除帖子
                </button>
              )}
              
              {/* 管理员/频道主可置顶和删除 */}
              {(isAdmin || isOwner) && (
                <>
                  {posts.find(p => p.id === actionPostId)?.isPinned ? (
                    <button
                      onClick={() => handlePinPost(true)}
                      className="w-full py-3 text-[#e5e7eb] font-medium text-center hover:bg-[#0f1117] rounded-lg"
                    >
                      取消置顶
                    </button>
                  ) : (
                    <button
                      onClick={() => handlePinPost(false)}
                      className="w-full py-3 text-[#e5e7eb] font-medium text-center hover:bg-[#0f1117] rounded-lg flex items-center justify-center gap-2"
                    >
                      <PinIcon size={16} />
                      置顶帖子
                    </button>
                  )}
                  {actionPostAuthorId !== user?.id && (
                    <button
                      onClick={handleDeletePost}
                      className="w-full py-3 text-red-500 font-medium text-center hover:bg-[#0f1117] rounded-lg"
                    >
                      删除帖子
                    </button>
                  )}
                </>
              )}
              
              <button
                onClick={() => setShowActionMenu(false)}
                className="w-full py-3 text-[#9ca3af] text-center hover:bg-[#0f1117] rounded-lg"
              >
                取消
              </button>
            </div>
          </div>
        </div>
      )}

      <BottomNavigation />
    </div>
    </ResponsiveLayout>
  );
}
