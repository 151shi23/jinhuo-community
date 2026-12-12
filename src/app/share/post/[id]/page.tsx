'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import UserAvatar from '@/components/user-avatar';
import LevelBadge from '@/components/level-badge';

interface Comment {
  id: number;
  author: string;
  authorUsername?: string;
  content: string;
  createdAt: string;
  likes: number;
}

interface Post {
  id: number;
  userId: number;
  title: string;
  content: string;
  author: string;
  authorUsername?: string;
  experience: number;
  category: string;
  createdAt: string;
  likes: number;
  comments: Comment[];
  image?: string;
  images?: Array<{ url: string; type?: string }>;
  isPinned?: boolean;
  isFeatured?: boolean;
  channelName?: string;
  topics?: Array<{ id: number; name: string }>;
}

function formatTime(dateStr: string): string {
  try {
    const date = new Date(dateStr);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return '刚刚';
    if (minutes < 60) return `${minutes}分钟前`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}小时前`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `${days}天前`;
    return date.toLocaleDateString('zh-CN');
  } catch {
    return dateStr;
  }
}

export default function SharePostPage() {
  const params = useParams();
  const postId = params.id as string;
  const [post, setPost] = useState<Post | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (postId) {
      fetch(`/api/posts/${postId}`)
        .then((res) => res.json())
        .then((data) => {
          if (data.success) {
            setPost(data.post);
          } else {
            setError(data.error || '帖子不存在');
          }
        })
        .catch(() => setError('加载失败'))
        .finally(() => setLoading(false));
    }
  }, [postId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-[#2d323c] border-t-[#f59e0b] rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !post) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center p-4">
        <div className="text-center">
          <svg className="w-16 h-16 text-[#23272f] mx-auto mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <p className="text-[#6b7280] mb-4">{error || '帖子不存在或已删除'}</p>
          <Link href="/home" className="text-sm text-[#f59e0b] hover:underline">
            返回首页
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0f1117]">
      {/* Top bar */}
      <div className="sticky top-0 z-10 lg-topbar">
        <div className="max-w-3xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-full bg-[#f59e0b]/20 flex items-center justify-center">
              <svg className="w-3.5 h-3.5 text-[#f59e0b]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
              </svg>
            </div>
            <span className="text-xs text-[#9ca3af]">分享内容</span>
          </div>
          <Link
            href={`/posts/${postId}`}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#f59e0b] bg-[#f59e0b]/10 rounded-full hover:bg-[#f59e0b]/20 transition-colors"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
            </svg>
            查看原帖
          </Link>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-3xl mx-auto px-4 py-6">
        {/* Post card */}
        <article className="lg-card rounded-2xl overflow-hidden">
          {/* Tags */}
          <div className="flex items-center gap-2 px-5 py-2.5 bg-[#0f1117]/60 border-b border-[#23272f]">
            {post.isPinned && (
              <span className="text-[10px] font-semibold text-amber-400 bg-amber-500/20 px-1.5 py-0.5 rounded-full">置顶</span>
            )}
            {post.isFeatured && (
              <span className="text-[10px] font-semibold text-amber-300 bg-amber-500/10 px-1.5 py-0.5 rounded-full">精选</span>
            )}
            {post.category && (
              <span className="text-[10px] text-[#9ca3af] bg-[#23272f] px-1.5 py-0.5 rounded-full">{post.category}</span>
            )}
            {post.channelName && (
              <span className="text-[10px] text-[#9ca3af] bg-[#23272f] px-1.5 py-0.5 rounded-full">{post.channelName}</span>
            )}
          </div>

          <div className="p-5">
            {/* Author */}
            <div className="flex items-center gap-2.5 mb-4">
              <UserAvatar userId={post.userId} name={post.authorUsername || post.author} size="small" />
              <div>
                <div className="flex items-center gap-1.5">
                  <LevelBadge points={post.experience || 0} size="small" />
                  <span className="text-sm font-medium text-[#f9fafb]">{post.authorUsername || post.author}</span>
                </div>
                <span className="text-xs text-[#6b7280]">{formatTime(post.createdAt)}</span>
              </div>
            </div>

            {/* Title */}
            <h1 className="text-lg font-bold text-[#f9fafb] mb-3 leading-relaxed">{post.title}</h1>

            {/* Topics */}
            {post.topics && post.topics.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-3">
                {post.topics.map((topic) => (
                  <span key={topic.id} className="text-xs text-[#9ca3af] bg-[#23272f] px-2 py-0.5 rounded-full">
                    #{topic.name}
                  </span>
                ))}
              </div>
            )}

            {/* Content */}
            <div className="text-sm text-[#e5e7eb] leading-relaxed whitespace-pre-wrap break-words">
              {post.content}
            </div>

            {/* Images */}
            {post.images && post.images.length > 0 && (
              <div className="mt-4 grid grid-cols-2 gap-2">
                {post.images.map((img, i) => (
                  <div key={i} className="rounded-xl overflow-hidden">
                    <img src={img.url} alt="" className="w-full h-auto object-cover" />
                  </div>
                ))}
              </div>
            )}
            {post.image && !post.images?.length && (
              <div className="mt-4 rounded-xl overflow-hidden">
                <img src={post.image} alt="" className="w-full h-auto object-cover" />
              </div>
            )}

            {/* Stats */}
            <div className="mt-5 pt-4 border-t border-[#23272f] flex items-center gap-4 text-xs text-[#6b7280]">
              <span className="flex items-center gap-1">
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                </svg>
                {post.likes} 赞
              </span>
              <span className="flex items-center gap-1">
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
                {post.comments?.length || 0} 评论
              </span>
            </div>
          </div>
        </article>

        {/* Comments preview */}
        {post.comments && post.comments.length > 0 && (
          <div className="mt-4 lg-card rounded-2xl p-5">
            <h2 className="text-sm font-semibold text-[#f9fafb] mb-3">
              评论 ({post.comments.length})
            </h2>
            <div className="space-y-3">
              {post.comments.slice(0, 10).map((comment) => (
                <div key={comment.id} className="flex gap-2.5">
                  <div className="w-7 h-7 rounded-full bg-[#23272f] flex items-center justify-center flex-shrink-0 text-xs text-[#9ca3af] font-medium">
                    {(comment.authorUsername || comment.author)?.charAt(0)?.toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-[#e5e7eb]">{comment.authorUsername || comment.author}</span>
                      <span className="text-[10px] text-[#6b7280]">{formatTime(comment.createdAt)}</span>
                    </div>
                    <p className="text-sm text-[#e5e7eb] mt-0.5 break-words">{comment.content}</p>
                  </div>
                </div>
              ))}
              {post.comments.length > 10 && (
                <p className="text-xs text-[#6b7280] text-center pt-2">
                  还有 {post.comments.length - 10} 条评论...
                </p>
              )}
            </div>
          </div>
        )}

        {/* CTA */}
        <div className="mt-6 text-center">
          <Link
            href={`/posts/${postId}`}
            className="lg-accent inline-flex items-center gap-2 px-6 py-3 text-sm font-medium"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
            </svg>
            前往社区查看完整内容
          </Link>
          <p className="mt-2 text-xs text-[#6b7280]">登录后可以点赞、评论和参与讨论</p>
        </div>
      </div>
    </div>
  );
}
