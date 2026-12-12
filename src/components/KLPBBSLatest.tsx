'use client';

import { useState, useEffect, useCallback } from 'react';

// ============ Types ============
interface KLPBBSPost {
  tid: string;
  title: string;
  link: string;
  description: string;
  author: string;
  category: string;
  pubDate: string;
}

interface KLPBBSLatestProps {
  variant?: 'desktop' | 'mobile';
  maxItems?: number;
}

// ============ Constants ============
const SECTIONS = [
  { key: 'all', label: '全部' },
  { key: 'news', label: '资讯' },
  { key: 'resources', label: '资源' },
  { key: 'mods', label: '模组' },
  { key: 'servers', label: '服务器' },
] as const;

// ============ Helpers ============
function formatDate(dateStr: string): string {
  if (!dateStr) return '';
  try {
    const date = new Date(dateStr);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);
    if (hours < 1) return '刚刚';
    if (hours < 24) return `${hours}小时前`;
    if (days < 7) return `${days}天前`;
    return date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

function CategoryBadge({ category }: { category: string }) {
  if (!category) return null;
  return (
    <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#23272f] text-[#6b7280] flex-shrink-0 max-w-[60px] truncate">
      {category}
    </span>
  );
}

// ============ Component ============
export default function KLPBBSLatest({ variant = 'desktop', maxItems }: KLPBBSLatestProps) {
  const [activeSection, setActiveSection] = useState<string>('all');
  const [posts, setPosts] = useState<KLPBBSPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const displayCount = maxItems || (variant === 'desktop' ? 10 : 8);

  const fetchPosts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/klpbbs?action=latest&section=${activeSection}&limit=${displayCount}`);
      const data = await res.json();
      if (data.success) {
        setPosts(data.posts || []);
      } else {
        setError(data.error || '加载失败');
      }
    } catch {
      setError('网络错误');
    } finally {
      setLoading(false);
    }
  }, [activeSection, displayCount]);

  useEffect(() => {
    fetchPosts();
  }, [fetchPosts]);

  // Desktop variant (right panel)
  if (variant === 'desktop') {
    return (
      <div className="lg-card rounded-xl overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 border-b border-[#23272f]">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-semibold text-[#f9fafb] flex items-center gap-2">
              <svg className="w-4 h-4 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z" />
              </svg>
              苦力怕论坛
            </h3>
            <a
              href="https://klpbbs.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs text-[#6b7280] hover:text-amber-400 transition-colors"
            >
              访问原站
            </a>
          </div>
          {/* Section tabs */}
          <div className="flex gap-1 overflow-x-auto scrollbar-hide">
            {SECTIONS.map(section => (
              <button
                key={section.key}
                onClick={() => setActiveSection(section.key)}
                className={`px-2.5 py-1 text-xs rounded-md whitespace-nowrap transition-colors ${
                  activeSection === section.key
                    ? 'bg-amber-500/20 text-amber-400'
                    : 'text-[#9ca3af] hover:text-[#e5e7eb] hover:bg-[#23272f]'
                }`}
              >
                {section.label}
              </button>
            ))}
          </div>
        </div>

        {/* Posts list */}
        <div className="divide-y divide-[#23272f]">
          {loading ? (
            Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="px-4 py-3 animate-pulse">
                <div className="h-4 bg-[#23272f] rounded w-3/4 mb-2" />
                <div className="h-3 bg-[#23272f] rounded w-1/2" />
              </div>
            ))
          ) : error ? (
            <div className="px-4 py-6 text-center">
              <p className="text-xs text-[#6b7280]">{error}</p>
              <button onClick={fetchPosts} className="text-xs text-amber-400 hover:text-amber-300 mt-2">
                重试
              </button>
            </div>
          ) : posts.length === 0 ? (
            <div className="px-4 py-6 text-center">
              <p className="text-xs text-[#6b7280]">暂无帖子</p>
            </div>
          ) : (
            posts.slice(0, displayCount).map((post, index) => (
              <a
                key={post.tid || index}
                href={`/klpbbs-preview?tid=${post.tid}`}
                className="block px-4 py-2.5 hover:bg-[#1a1f2b] transition-colors"
              >
                <div className="flex items-start gap-2">
                  <span className={`text-xs font-mono mt-0.5 w-4 text-center flex-shrink-0 ${
                    index < 3 ? 'text-amber-400 font-bold' : 'text-[#6b7280]'
                  }`}>
                    {index + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-[#e5e7eb] line-clamp-1 hover:text-white transition-colors">
                      {post.title}
                    </p>
                    <div className="flex items-center gap-2 mt-0.5">
                      {post.category && <CategoryBadge category={post.category} />}
                      {post.author && (
                        <span className="text-[10px] text-[#6b7280] truncate max-w-[80px]">{post.author}</span>
                      )}
                      <span className="text-[10px] text-[#6b7280]">{formatDate(post.pubDate)}</span>
                    </div>
                  </div>
                </div>
              </a>
            ))
          )}
        </div>
      </div>
    );
  }

  // Mobile variant
  return (
    <div className="lg-card rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-[#23272f]">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-sm font-semibold text-[#f9fafb] flex items-center gap-2">
            <svg className="w-4 h-4 text-amber-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z" />
            </svg>
            苦力怕论坛最新帖
          </h3>
          <a
            href="https://klpbbs.com"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs text-[#6b7280] hover:text-amber-400 transition-colors flex items-center gap-0.5"
          >
            更多
            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
            </svg>
          </a>
        </div>
        {/* Section tabs */}
        <div className="flex gap-1.5 overflow-x-auto scrollbar-hide">
          {SECTIONS.map(section => (
            <button
              key={section.key}
              onClick={() => setActiveSection(section.key)}
              className={`px-3 py-1.5 text-xs rounded-lg whitespace-nowrap transition-colors ${
                activeSection === section.key
                  ? 'bg-amber-500/20 text-amber-400'
                  : 'bg-[#23272f] text-[#9ca3af] hover:text-[#e5e7eb]'
              }`}
            >
              {section.label}
            </button>
          ))}
        </div>
      </div>

      {/* Posts list */}
      <div className="divide-y divide-[#23272f]">
        {loading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="px-4 py-3 animate-pulse">
              <div className="h-4 bg-[#23272f] rounded w-3/4 mb-2" />
              <div className="h-3 bg-[#23272f] rounded w-1/2" />
            </div>
          ))
        ) : error ? (
          <div className="px-4 py-6 text-center">
            <p className="text-xs text-[#6b7280]">{error}</p>
            <button onClick={fetchPosts} className="text-xs text-amber-400 hover:text-amber-300 mt-2">
              重试
            </button>
          </div>
        ) : posts.length === 0 ? (
          <div className="px-4 py-6 text-center">
            <p className="text-xs text-[#6b7280]">暂无帖子</p>
          </div>
        ) : (
          posts.slice(0, displayCount).map((post, index) => (
            <a
              key={post.tid || index}
              href={`/klpbbs-preview?tid=${post.tid}`}
              className="block px-4 py-3 hover:bg-[#1a1f2b] transition-colors"
            >
              <div className="flex items-start gap-2.5">
                <span className={`text-xs font-mono mt-0.5 w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 ${
                  index < 3
                    ? 'bg-amber-500/20 text-amber-400 font-bold'
                    : 'bg-[#23272f] text-[#6b7280]'
                }`}>
                  {index + 1}
                </span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm text-[#e5e7eb] line-clamp-2 leading-relaxed">
                    {post.title}
                  </p>
                  {post.description && (
                    <p className="text-xs text-[#6b7280] line-clamp-1 mt-1">{post.description}</p>
                  )}
                  <div className="flex items-center gap-2 mt-1.5">
                    {post.category && <CategoryBadge category={post.category} />}
                    {post.author && (
                      <span className="text-[10px] text-[#6b7280] truncate max-w-[80px]">{post.author}</span>
                    )}
                    <span className="text-[10px] text-[#6b7280]">{formatDate(post.pubDate)}</span>
                  </div>
                </div>
              </div>
            </a>
          ))
        )}
      </div>
    </div>
  );
}
