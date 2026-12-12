'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  HeartIcon,
  MessageCircleIcon,
  ShareIcon,
  CoinIcon,
  BookmarkIcon,
  MoreIcon,
  ChevronRightIcon,
  UserIcon,
  ShieldIcon,
  ArrowUpIcon,
  LinkIcon,
  ChevronUpIcon,
  ChevronDownIcon,
} from '@/components/icons';
import LevelBadge from '@/components/level-badge';
import { ContentLoader } from '@/components/loading';
import { VideoAccountCard, VideoAccountBadges } from '@/components/video-account-badges';
import DisplayRenderer, { DisplayData } from '@/components/oauth/DisplayRenderer';
import AdBanner from '@/components/AdBanner';
import AIActionButton from '@/components/ai/AIActionButton';
import AIImageGenButton from '@/components/ai/AIImageGenButton';

interface Reply {
  id: number;
  content: string;
  author: string;
  authorUsername?: string;
  createdAt: string;
  likes: number;
  userId: number;
  avatar?: string;
}

interface Comment {
  id: number;
  content: string;
  author: string;
  authorUsername?: string;
  authorEmail: string;
  experience: number;
  createdAt: string;
  likes: number;
  isLiked?: boolean;
  userId: number;
  avatar?: string;
  isAdmin?: boolean;
  replies?: Reply[];
}

interface Post {
  id: number;
  title: string;
  content: string;
  author: string;
  authorUsername?: string;
  authorEmail: string;
  experience: number;
  category: string;
  createdAt: string;
  likes: number;
  comments: Comment[];
  image?: string;
  images?: any[];
  isMascot?: boolean;
  isAdmin?: boolean;
  isTechSupport?: boolean;
  isFeatured?: boolean;
  isLiked?: boolean;
  isPinned?: boolean;
  userId: number;
  channelId?: number;
  channelName?: string;
  aiSummary?: string | null;
  location?: string;
  latitude?: number;
  longitude?: number;
  topics?: { id: number; name: string }[];
  customConfig?: string | null;
  video?: { videoKey: string; duration: number; videoUrl?: string } | null;
  poll?: { id: number; question: string; options: any[] } | null;
}

interface DesktopPostDetailProps {
  user: any;
  post: Post | null;
  comments: Comment[];
  commentText: string;
  onCommentChange: (v: string) => void;
  onSubmitComment: () => void;
  isSubmitting: boolean;
  isLiked: boolean;
  onLike: () => void;
  onNavigate: (path: string) => void;
  formatTime: (d: string) => string;
  getCategoryColor: (c: string) => string;
  onLikeComment: (id: number) => void;
  onTip: () => void;
  onFollow: () => void;
  isFollowing: boolean;
  showAiSummary: boolean;
  onToggleAiSummary: () => void;
  aiSummary: string | null;
  aiSummaryLoading: boolean;
  authorOauthApps?: Array<{
    appName: string;
    appUrl: string;
    description: string;
    iconUrl?: string;
    displayData?: DisplayData | null;
    boundAt: string;
  }>;
  isBookmarked?: boolean;
  onBookmark?: () => void;
  onReplyToComment?: (commentId: number, content: string) => void;
  adjacentPosts?: { prev?: { id: number; title: string }; next?: { id: number; title: string } };
}

// 点赞动画粒子
function LikeParticles({ trigger }: { trigger: number }) {
  const [particles, setParticles] = useState<Array<{ id: number; x: number; y: number; angle: number; scale: number }>>([]);
  useEffect(() => {
    if (trigger === 0) return;
    const newParticles = Array.from({ length: 6 }, (_, i) => ({
      id: Date.now() + i,
      x: 0,
      y: 0,
      angle: (i * 60 + Math.random() * 30) * (Math.PI / 180),
      scale: 0.5 + Math.random() * 0.5,
    }));
    setParticles(newParticles);
    const timer = setTimeout(() => setParticles([]), 600);
    return () => clearTimeout(timer);
  }, [trigger]);
  if (particles.length === 0) return null;
  return (
    <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
      {particles.map((p) => (
        <div
          key={p.id}
          className="absolute w-1.5 h-1.5 rounded-full bg-red-400 animate-ping"
          style={{
            transform: `translate(${Math.cos(p.angle) * 20}px, ${Math.sin(p.angle) * 20}px) scale(${p.scale})`,
            animationDuration: '0.6s',
          }}
        />
      ))}
    </div>
  );
}

// Toast 提示
function Toast({ message, visible }: { message: string; visible: boolean }) {
  if (!visible) return null;
  return (
    <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 bg-gray-900 text-white text-sm px-4 py-2 rounded-xl shadow-lg animate-in fade-in slide-in-from-top-2 duration-200">
      {message}
    </div>
  );
}

// 桌面端自定义组件渲染器
function DesktopCustomComponent({ component }: { component: any }) {
  if (!component || !component.type) return null;

  const { type, props = {} } = component;

  switch (type) {
    case 'text':
      return (
        <div className="text-[#e5e7eb] text-sm" style={props.style || {}}>
          {props.content || props.text || ''}
        </div>
      );
    case 'image':
      return (
        <div className="rounded-xl overflow-hidden">
          <img 
            src={props.src || props.url} 
            alt={props.alt || ''} 
            className="w-full h-auto object-contain max-h-96"
          />
          {props.caption && (
            <p className="text-xs text-[#9ca3af] text-center mt-2">{props.caption}</p>
          )}
        </div>
      );
    case 'video':
      return (
        <div className="rounded-xl overflow-hidden bg-black">
          <video 
            src={props.src || props.url} 
            controls 
            className="w-full max-h-80 object-contain"
          />
        </div>
      );
    case 'button':
      return (
        <button
          onClick={() => props.href && window.open(props.href, '_blank')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            props.variant === 'primary' 
              ? 'bg-gray-900 text-white hover:bg-gray-800' 
              : 'bg-[#23272f] text-[#e5e7eb] hover:bg-[#1a1f2b]'
          }`}
        >
          {props.label || props.text || '按钮'}
        </button>
      );
    case 'link':
      return (
        <a 
          href={props.href || props.url} 
          target="_blank" 
          rel="noopener noreferrer"
          className="text-blue-400 hover:text-blue-300 underline text-sm"
        >
          {props.label || props.text || props.href || '链接'}
        </a>
      );
    case 'divider':
      return <hr className="border-[#23272f] my-4" />;
    case 'card':
      return (
        <div className="lg-soft rounded-xl p-4">
          {props.title && <h4 className="font-medium text-[#f9fafb] mb-2">{props.title}</h4>}
          {props.content && <p className="text-sm text-[#e5e7eb]">{props.content}</p>}
          {props.children && Array.isArray(props.children) && (
            <div className="mt-3 space-y-2">
              {props.children.map((child: any, i: number) => (
                <DesktopCustomComponent key={i} component={child} />
              ))}
            </div>
          )}
        </div>
      );
    case 'list':
      return (
        <ul className="list-disc list-inside text-sm text-[#e5e7eb] space-y-1">
          {(props.items || []).map((item: string, i: number) => (
            <li key={i}>{item}</li>
          ))}
        </ul>
      );
    case 'quote':
      return (
        <blockquote className="border-l-4 border-gray-900 pl-4 py-2 text-[#9ca3af] italic text-sm">
          {props.content || props.text || ''}
        </blockquote>
      );
    case 'code':
      return (
        <pre className="lg-code p-3">
          <code>{props.code || props.content || ''}</code>
        </pre>
      );
    default:
      if (props.children && Array.isArray(props.children)) {
        return (
          <div className="space-y-2">
            {props.children.map((child: any, i: number) => (
              <DesktopCustomComponent key={i} component={child} />
            ))}
          </div>
        );
      }
      return null;
  }
}

export default function DesktopPostDetail({
  user,
  post,
  comments,
  commentText,
  onCommentChange,
  onSubmitComment,
  isSubmitting,
  isLiked,
  onLike,
  onNavigate,
  formatTime,
  getCategoryColor,
  onLikeComment,
  onTip,
  onFollow,
  isFollowing,
  showAiSummary,
  onToggleAiSummary,
  aiSummary,
  aiSummaryLoading,
  authorOauthApps = [],
  isBookmarked = false,
  onBookmark,
  onReplyToComment,
  adjacentPosts,
}: DesktopPostDetailProps) {
  const router = useRouter();
  const [likeAnim, setLikeAnim] = useState(0);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [toast, setToast] = useState({ message: '', visible: false });
  const [replyingTo, setReplyingTo] = useState<number | null>(null);
  const [replyText, setReplyText] = useState('');
  const [expandedReplies, setExpandedReplies] = useState<Set<number>>(new Set());
  const commentInputRef = useRef<HTMLTextAreaElement>(null);

  // 滚动监听
  useEffect(() => {
    const handleScroll = () => {
      setShowScrollTop(window.scrollY > 400);
    };
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const showToast = (message: string) => {
    setToast({ message, visible: true });
    setTimeout(() => setToast({ message: '', visible: false }), 2000);
  };

  const handleLike = () => {
    if (!isLiked) setLikeAnim((v) => v + 1);
    onLike();
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      showToast('链接已复制');
    } catch {
      showToast('复制失败');
    }
  };

  const handleBookmark = () => {
    onBookmark?.();
    showToast(isBookmarked ? '已取消收藏' : '已收藏');
  };

  const handleReplySubmit = (commentId: number) => {
    if (!replyText.trim()) return;
    onReplyToComment?.(commentId, replyText);
    setReplyText('');
    setReplyingTo(null);
    showToast('回复已发送');
  };

  const toggleReplies = (commentId: number) => {
    setExpandedReplies((prev) => {
      const next = new Set(prev);
      if (next.has(commentId)) next.delete(commentId);
      else next.add(commentId);
      return next;
    });
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (!post) {
    return (
      <div className="flex items-center justify-center py-20">
        <ContentLoader size="md" text="加载帖子中" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto relative">
      <Toast message={toast.message} visible={toast.visible} />

      {/* 回到顶部按钮 */}
      {showScrollTop && (
        <button
          onClick={scrollToTop}
          className="fixed bottom-8 right-8 z-40 w-10 h-10 bg-[#181b22] border border-[#2d323c] rounded-full shadow-lg flex items-center justify-center text-[#6b7280] hover:text-[#f9fafb] hover:shadow-xl transition-all hover:-translate-y-0.5"
        >
          <ArrowUpIcon size={18} />
        </button>
      )}

      {/* 帖子详情顶部广告 */}
      <div className="mb-4">
        <AdBanner slotId="post_detail_top" type="banner" className="rounded-xl overflow-hidden" />
      </div>

      <div className="grid grid-cols-3 gap-6">
        {/* 主内容 - 2/3 */}
        <div className="col-span-2">
          {/* 帖子内容 */}
          <article className="lg-card rounded-2xl overflow-hidden">
            {/* 作者信息 */}
            <div className="px-6 py-4 border-b border-[#23272f] flex items-center justify-between">
              <button
                onClick={() => onNavigate(`/users/${post.userId}`)}
                className="flex items-center gap-3 hover:bg-[#0f1117] -mx-2 px-2 py-1 rounded-lg transition-colors"
              >
                <div className="w-10 h-10 rounded-xl bg-[#23272f] flex items-center justify-center">
                  <span className="text-sm font-semibold text-[#6b7280]">
                    {(post.authorUsername || post.author || 'U')[0].toUpperCase()}
                  </span>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[#f9fafb]">{post.authorUsername || post.author}</span>
                    <LevelBadge points={post.experience} size="small" />
                  </div>
                  <span className="text-xs text-[#6b7280]">{formatTime(post.createdAt)}</span>
                </div>
              </button>
              <div className="flex items-center gap-2">
                {post.userId !== user?.id && (
                  <button
                    onClick={onFollow}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                      isFollowing
                        ? 'bg-[#23272f] text-[#9ca3af] hover:bg-[#1a1f2b]'
                        : 'bg-gray-900 text-white hover:bg-gray-800'
                    }`}
                  >
                    {isFollowing ? '已关注' : '关注'}
                  </button>
                )}
                <button
                  onClick={onTip}
                  className="p-1.5 rounded-lg text-[#6b7280] hover:text-orange-500 hover:bg-orange-500/10 transition-colors"
                  title="打赏"
                >
                  <CoinIcon size={16} />
                </button>
              </div>
            </div>

            {/* 标题 */}
            <div className="px-6 pt-5">
              <h1 className="text-xl font-bold text-[#f9fafb] leading-relaxed">{post.title}</h1>
              <div className="flex items-center gap-2 mt-2">
                <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${getCategoryColor(post.category)}`}>
                  {post.category}
                </span>
                {post.channelName && (
                  <button
                    onClick={() => post.channelId && router.push(`/channel-pro/${post.channelId}`)}
                    className="text-xs px-2.5 py-1 rounded-full bg-[#23272f] text-[#9ca3af] font-medium hover:bg-[#1a1f2b] transition-colors cursor-pointer"
                  >
                    {post.channelName}
                  </button>
                )}
              </div>
            </div>

            {/* AI 摘要 */}
            {aiSummary && (
              <div className="px-6 pt-4">
                <button onClick={onToggleAiSummary} className="w-full text-left">
                  <div className={`p-3 bg-[#0f1117] rounded-xl text-sm text-[#9ca3af] ${showAiSummary ? '' : 'line-clamp-2'}`}>
                    <span className="text-xs font-medium text-[#6b7280] mr-2">AI 摘要</span>
                    {aiSummaryLoading ? '生成中...' : aiSummary}
                  </div>
                </button>
              </div>
            )}

            {/* 正文 */}
            <div className="px-6 py-5">
              <div className="text-sm text-[#e5e7eb] leading-relaxed whitespace-pre-wrap">
                {post.content}
              </div>
              
              {/* 自定义组件渲染 */}
              {post.customConfig && (() => {
                try {
                  const config = typeof post.customConfig === 'string' 
                    ? JSON.parse(post.customConfig) 
                    : post.customConfig;
                  if (config?.components && Array.isArray(config.components)) {
                    return (
                      <div className="mt-4 space-y-3">
                        {config.components.map((component: any, index: number) => (
                          <DesktopCustomComponent key={index} component={component} />
                        ))}
                      </div>
                    );
                  }
                } catch (e) {
                  return null;
                }
                return null;
              })()}
            </div>

            {/* 图片 */}
            {post.images && post.images.length > 0 && (
              <div className="px-6 pb-5">
                <div className={`grid gap-2 ${post.images.length === 1 ? 'grid-cols-1' : 'grid-cols-2'}`}>
                  {post.images.map((img, i) => (
                    <img key={i} src={img} alt="" className="rounded-xl max-h-80 object-cover w-full hover:scale-[1.02] transition-transform cursor-zoom-in" />
                  ))}
                </div>
              </div>
            )}
            {post.image && !post.images && (
              <div className="px-6 pb-5">
                <img src={post.image} alt="" className="rounded-xl max-h-80 object-cover hover:scale-[1.02] transition-transform cursor-zoom-in" />
              </div>
            )}

            {/* 互动栏 */}
            <div className="px-6 py-4 border-t border-[#23272f] flex items-center gap-6">
              <button
                onClick={handleLike}
                className={`relative flex items-center gap-1.5 text-sm transition-all ${
                  isLiked ? 'text-red-500' : 'text-[#6b7280] hover:text-red-500'
                }`}
              >
                <div className={`relative transition-transform ${isLiked ? 'scale-110' : 'scale-100'}`}>
                  <HeartIcon size={20} filled={isLiked} />
                  <LikeParticles trigger={likeAnim} />
                </div>
                <span>{post.likes}</span>
              </button>
              <button
                onClick={() => commentInputRef.current?.focus()}
                className="flex items-center gap-1.5 text-sm text-[#6b7280] hover:text-[#f9fafb] transition-colors"
              >
                <MessageCircleIcon size={20} />
                <span>{comments.length}</span>
              </button>
              <button
                onClick={handleCopyLink}
                className="flex items-center gap-1.5 text-sm text-[#6b7280] hover:text-[#f9fafb] transition-colors"
                title="复制链接"
              >
                <LinkIcon size={18} />
              </button>
              <button
                onClick={handleBookmark}
                className={`flex items-center gap-1.5 text-sm transition-colors ${
                  isBookmarked ? 'text-orange-500' : 'text-[#6b7280] hover:text-orange-500'
                }`}
                title={isBookmarked ? '已收藏' : '收藏'}
              >
                <BookmarkIcon size={18} filled={isBookmarked} />
              </button>
              <AIActionButton postId={String(post.id)} postTitle={post.title} variant="summarize" />
              <AIImageGenButton />
              <button
                onClick={() => {
                  const shareUrl = `${window.location.origin}/share/post/${post.id}`;
                  if (navigator.clipboard) {
                    navigator.clipboard.writeText(shareUrl).then(() => {
                      showToast('分享链接已复制到剪贴板');
                    }).catch(() => {
                      prompt('复制分享链接:', shareUrl);
                    });
                  } else {
                    prompt('复制分享链接:', shareUrl);
                  }
                }}
                className="flex items-center gap-1.5 text-sm text-[#6b7280] hover:text-[#f59e0b] transition-colors"
                title="分享"
              >
                <ShareIcon size={18} />
                <span className="text-xs">分享</span>
              </button>
            </div>
          </article>

          {/* 评论区 */}
          <div className="mt-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-[#f9fafb]">评论 ({comments.length})</h3>
            </div>

            {/* 评论输入 - 悬浮感 */}
            <div className="lg-card rounded-2xl p-4 mb-4">
              <textarea
                ref={commentInputRef}
                value={commentText}
                onChange={(e) => onCommentChange(e.target.value)}
                placeholder={user ? '写下你的评论...' : '登录后才能评论'}
                disabled={!user}
                className="w-full text-sm text-[#e5e7eb] placeholder-[#6b7280] focus:outline-none resize-none disabled:opacity-50"
                rows={3}
              />
              <div className="flex justify-end mt-3">
                <button
                  onClick={onSubmitComment}
                  disabled={!commentText.trim() || isSubmitting || !user}
                  className="px-5 py-2 bg-gray-900 text-white text-sm font-medium rounded-xl hover:bg-gray-800 disabled:opacity-40 transition-colors"
                >
                  {isSubmitting ? '发送中...' : '发送评论'}
                </button>
              </div>
            </div>

            {/* 评论列表 */}
            <div className="space-y-3">
              {comments.map((comment) => (
                <div key={comment.id} className="lg-card lg-hover rounded-xl p-4">
                  <div className="flex items-start gap-3">
                    <button
                      onClick={() => onNavigate(`/users/${comment.userId}`)}
                      className="flex-shrink-0 w-8 h-8 rounded-lg bg-[#23272f] flex items-center justify-center hover:ring-2 hover:ring-gray-200 transition-all"
                    >
                      {comment.avatar ? (
                        <img src={comment.avatar} alt="" className="w-full h-full object-cover rounded-lg" />
                      ) : (
                        <span className="text-xs font-medium text-[#6b7280]">
                          {(comment.authorUsername || comment.author || 'U')[0].toUpperCase()}
                        </span>
                      )}
                    </button>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <span className="text-sm font-medium text-[#f9fafb]">
                          {comment.authorUsername || comment.author}
                        </span>
                        {comment.isAdmin && <ShieldIcon size={12} className="text-[#f9fafb]" />}
                        <VideoAccountBadges userId={comment.userId} size="small" />
                        <span className="text-xs text-[#6b7280]">{formatTime(comment.createdAt)}</span>
                      </div>
                      <p className="text-sm text-[#e5e7eb]">{comment.content}</p>
                      <div className="flex items-center gap-4 mt-2">
                        <button
                          onClick={() => onLikeComment(comment.id)}
                          className={`flex items-center gap-1 text-xs transition-colors ${
                            comment.isLiked ? 'text-red-500' : 'text-[#6b7280] hover:text-red-500'
                          }`}
                        >
                          <HeartIcon size={12} filled={comment.isLiked} />
                          {comment.likes}
                        </button>
                        <button
                          onClick={() => {
                            if (!user) { showToast('请先登录'); return; }
                            setReplyingTo(replyingTo === comment.id ? null : comment.id);
                            setReplyText('');
                          }}
                          className="text-xs text-[#6b7280] hover:text-[#f9fafb] transition-colors"
                        >
                          回复
                        </button>
                        {(comment.replies?.length || 0) > 0 && (
                          <button
                            onClick={() => toggleReplies(comment.id)}
                            className="text-xs text-[#6b7280] hover:text-[#9ca3af] transition-colors flex items-center gap-1"
                          >
                            {expandedReplies.has(comment.id) ? <ChevronUpIcon size={12} /> : <ChevronDownIcon size={12} />}
                            {comment.replies?.length} 条回复
                          </button>
                        )}
                      </div>

                      {/* 回复输入框 */}
                      {replyingTo === comment.id && (
                        <div className="mt-3 flex gap-2">
                          <input
                            type="text"
                            value={replyText}
                            onChange={(e) => setReplyText(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleReplySubmit(comment.id)}
                            placeholder={`回复 ${comment.authorUsername || comment.author}...`}
                            className="flex-1 px-3 py-2 bg-[#0f1117] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-gray-900/10"
                            autoFocus
                          />
                          <button
                            onClick={() => handleReplySubmit(comment.id)}
                            disabled={!replyText.trim()}
                            className="px-3 py-2 bg-gray-900 text-white text-xs font-medium rounded-lg hover:bg-gray-800 disabled:opacity-40 transition-colors"
                          >
                            发送
                          </button>
                        </div>
                      )}

                      {/* 二级回复列表 */}
                      {expandedReplies.has(comment.id) && comment.replies && comment.replies.length > 0 && (
                        <div className="mt-3 pl-4 border-l-2 border-[#23272f] space-y-2">
                          {comment.replies.map((reply) => (
                            <div key={reply.id} className="flex items-start gap-2">
                              <div className="w-6 h-6 rounded bg-[#23272f] flex items-center justify-center flex-shrink-0">
                                {reply.avatar ? (
                                  <img src={reply.avatar} alt="" className="w-full h-full object-cover rounded" />
                                ) : (
                                  <span className="text-[10px] font-medium text-[#6b7280]">{(reply.authorUsername || reply.author || 'U')[0].toUpperCase()}</span>
                                )}
                              </div>
                              <div className="flex-1">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-xs font-medium text-[#f9fafb]">{reply.authorUsername || reply.author}</span>
                                  <span className="text-[10px] text-[#6b7280]">{formatTime(reply.createdAt)}</span>
                                </div>
                                <p className="text-xs text-[#9ca3af] mt-0.5">{reply.content}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 上一篇/下一篇 */}
          {adjacentPosts && (adjacentPosts.prev || adjacentPosts.next) && (
            <div className="mt-8 grid grid-cols-2 gap-4">
              {adjacentPosts.prev ? (
                <button
                  onClick={() => onNavigate(`/posts/${adjacentPosts.prev!.id}`)}
                  className="text-left p-4 bg-[#181b22] rounded-xl border border-[#23272f] hover:border-[#2d323c] hover:shadow-sm transition-all"
                >
                  <span className="text-xs text-[#6b7280] flex items-center gap-1">
                    <ChevronUpIcon size={12} /> 上一篇
                  </span>
                  <p className="text-sm font-medium text-[#f9fafb] mt-1 line-clamp-1">{adjacentPosts.prev.title}</p>
                </button>
              ) : <div />}
              {adjacentPosts.next ? (
                <button
                  onClick={() => onNavigate(`/posts/${adjacentPosts.next!.id}`)}
                  className="text-right p-4 bg-[#181b22] rounded-xl border border-[#23272f] hover:border-[#2d323c] hover:shadow-sm transition-all"
                >
                  <span className="text-xs text-[#6b7280] flex items-center gap-1 justify-end">
                    下一篇 <ChevronDownIcon size={12} />
                  </span>
                  <p className="text-sm font-medium text-[#f9fafb] mt-1 line-clamp-1">{adjacentPosts.next.title}</p>
                </button>
              ) : <div />}
            </div>
          )}
        </div>

        {/* 右侧栏 - 1/3 */}
        <aside className="col-span-1">
          <div className="sticky top-20 space-y-4">
            {/* 作者卡片 */}
            <div className="lg-card rounded-2xl p-5">
              <button
                onClick={() => onNavigate(`/users/${post.userId}`)}
                className="w-full text-center"
              >
                <div className="w-14 h-14 mx-auto mb-3 rounded-xl bg-[#23272f] flex items-center justify-center">
                  <span className="text-xl font-semibold text-[#6b7280]">
                    {(post.authorUsername || post.author || 'U')[0].toUpperCase()}
                  </span>
                </div>
                <p className="text-sm font-semibold text-[#f9fafb]">{post.authorUsername || post.author}</p>
                <div className="text-xs text-[#6b7280] mt-1">
                  <LevelBadge points={post.experience} size="small" />
                </div>
              </button>
              {post.userId !== user?.id && (
                <button
                  onClick={onFollow}
                  className={`w-full mt-4 py-2 rounded-xl text-sm font-medium transition-all ${
                    isFollowing
                      ? 'bg-[#23272f] text-[#9ca3af] hover:bg-[#1a1f2b]'
                      : 'bg-gray-900 text-white hover:bg-gray-800'
                  }`}
                >
                  {isFollowing ? '已关注' : '关注'}
                </button>
              )}
            </div>

            {/* 作者可信认证应用 */}
            {authorOauthApps && authorOauthApps.length > 0 && (
              <DisplayRenderer apps={authorOauthApps} layout="compact" />
            )}

            {/* 作者短视频账号 */}
            {post && (
              <VideoAccountCard userId={post.userId} />
            )}

            {/* 快捷操作 */}
            <div className="lg-card rounded-2xl p-4">
              <h4 className="text-xs font-semibold text-[#6b7280] uppercase tracking-wider mb-3">快捷操作</h4>
              <div className="space-y-2">
                <button
                  onClick={() => commentInputRef.current?.focus()}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-[#9ca3af] hover:bg-[#0f1117] transition-colors text-left"
                >
                  <MessageCircleIcon size={16} className="text-[#6b7280]" />
                  写评论
                </button>
                <button
                  onClick={handleBookmark}
                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors text-left ${
                    isBookmarked ? 'text-[#f9fafb] bg-[#23272f]' : 'text-[#9ca3af] hover:bg-[#0f1117]'
                  }`}
                >
                  <BookmarkIcon size={16} className={isBookmarked ? 'text-[#f9fafb]' : 'text-[#6b7280]'} />
                  {isBookmarked ? '已收藏' : '收藏帖子'}
                </button>
                <button
                  onClick={handleCopyLink}
                  className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-[#9ca3af] hover:bg-[#0f1117] transition-colors text-left"
                >
                  <LinkIcon size={16} className="text-[#6b7280]" />
                  复制链接
                </button>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* 帖子详情底部广告 */}
      <div className="mt-6">
        <AdBanner slotId="post_detail_bottom" type="banner" className="rounded-xl overflow-hidden" />
      </div>
    </div>
  );
}
