'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';

interface GuidePage {
  id: number;
  title: string;
  slug: string;
  content: string;
  summary: string;
  cover_image: string;
  category: string;
  tags: string;
  views: number;
  allow_forum_refs: boolean;
  created_at: string;
  published_at: string;
  author_name: string;
}

const CATEGORY_CONFIG: Record<string, { label: string; badge: string }> = {
  guide: { label: '新手引导', badge: 'bg-blue-500/20 text-blue-400' },
  tutorial: { label: '教程', badge: 'bg-green-500/20 text-green-400' },
  faq: { label: '常见问题', badge: 'bg-amber-500/20 text-amber-400' },
  rules: { label: '社区规则', badge: 'bg-red-500/20 text-red-400' },
  welcome: { label: '欢迎页', badge: 'bg-purple-500/20 text-purple-400' },
};

function sanitizeHtml(html: string): string {
  const allowedTags = ['h1','h2','h3','h4','h5','h6','p','div','span','br','hr','strong','b','em','i','u','s','del','a','img','ul','ol','li','blockquote','table','thead','tbody','tr','td','th','pre','code','figure','figcaption'];
  const allowedAttrs: Record<string, string[]> = {
    a: ['href', 'title', 'target'],
    img: ['src', 'alt', 'width', 'height'],
    td: ['colspan', 'rowspan'],
    th: ['colspan', 'rowspan'],
  };

  const doc = new DOMParser().parseFromString(html, 'text/html');
  function cleanNode(node: Node) {
    if (node.nodeType === Node.ELEMENT_NODE) {
      const el = node as HTMLElement;
      const tag = el.tagName.toLowerCase();
      if (!allowedTags.includes(tag)) {
        const text = document.createTextNode(el.textContent || '');
        el.parentNode?.replaceChild(text, el);
        return;
      }
      const allowed = allowedAttrs[tag] || [];
      const attrs = Array.from(el.attributes);
      for (const attr of attrs) {
        if (!allowed.includes(attr.name)) {
          el.removeAttribute(attr.name);
        }
        if (attr.name === 'href' && attr.value.trim().toLowerCase().startsWith('javascript:')) {
          el.removeAttribute(attr.name);
        }
      }
      Array.from(el.childNodes).forEach(cleanNode);
    }
  }
  Array.from(doc.body.childNodes).forEach(cleanNode);
  return doc.body.innerHTML;
}

function formatFullDate(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString('zh-CN', {
    year: 'numeric', month: 'long', day: 'numeric',
  });
}

export default function GuidePageView() {
  const params = useParams();
  const [page, setPage] = useState<GuidePage | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sanitizedContent, setSanitizedContent] = useState('');

  useEffect(() => {
    loadPage();
  }, [params.id]);

  const loadPage = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/guide-pages/${params.id}`);
      const data = await res.json();
      if (data.success) {
        setPage(data.page);
        setSanitizedContent(sanitizeHtml(data.page.content));
      } else {
        setError(data.error || '页面不存在');
      }
    } catch {
      setError('加载失败');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <div className="text-[#9ca3af] text-sm">加载中...</div>
      </div>
    );
  }

  if (error || !page) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex flex-col items-center justify-center gap-4">
        <div className="text-[#ef4444] text-sm">{error || '页面不存在'}</div>
        <Link href="/home" className="text-[#f59e0b] text-sm hover:underline">
          返回首页
        </Link>
      </div>
    );
  }

  const catConfig = CATEGORY_CONFIG[page.category] || CATEGORY_CONFIG.guide;
  const tagList = page.tags ? page.tags.split(',').map(t => t.trim()).filter(Boolean) : [];

  return (
    <div className="min-h-screen bg-[#0f1117]">
      {/* 顶部导航 */}
      <header className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <Link href="/home" className="flex items-center gap-2 text-[#9ca3af] hover:text-[#e5e7eb] text-sm transition-colors">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
            </svg>
            返回论坛
          </Link>
          <div className="flex items-center gap-3">
            <span className={`px-2 py-0.5 text-xs rounded-full ${catConfig.badge}`}>
              {catConfig.label}
            </span>
            <span className="text-xs text-[#6b7280]">{page.views} 次浏览</span>
          </div>
        </div>
      </header>

      {/* 内容区 */}
      <main className="max-w-4xl mx-auto px-4 py-8">
        {/* 封面 */}
        {page.cover_image && (
          <div className="mb-6 rounded-xl overflow-hidden">
            <img src={page.cover_image} alt={page.title} className="w-full h-48 sm:h-64 object-cover" />
          </div>
        )}

        {/* 标题 */}
        <h1 className="text-2xl sm:text-3xl font-bold text-[#f9fafb] mb-4">{page.title}</h1>

        {/* 元信息 */}
        <div className="flex flex-wrap items-center gap-3 mb-6 text-xs text-[#6b7280]">
          {page.author_name && <span>作者: {page.author_name}</span>}
          {page.published_at && <span>发布于 {formatFullDate(page.published_at)}</span>}
          {tagList.length > 0 && (
            <div className="flex gap-1">
              {tagList.map(tag => (
                <span key={tag} className="px-2 py-0.5 bg-[#23272f] text-[#9ca3af] rounded-full">{tag}</span>
              ))}
            </div>
          )}
        </div>

        {/* 摘要 */}
        {page.summary && (
          <div className="mb-6 p-4 bg-[#181b22] rounded-xl border border-[#23272f]">
            <p className="text-sm text-[#9ca3af] italic">{page.summary}</p>
          </div>
        )}

        {/* 正文 */}
        <div
          className="prose prose-invert max-w-none
            [&_h1]:text-2xl [&_h1]:font-bold [&_h1]:text-[#f9fafb] [&_h1]:mb-4 [&_h1]:mt-8
            [&_h2]:text-xl [&_h2]:font-bold [&_h2]:text-[#f9fafb] [&_h2]:mb-3 [&_h2]:mt-6
            [&_h3]:text-lg [&_h3]:font-bold [&_h3]:text-[#f9fafb] [&_h3]:mb-2 [&_h3]:mt-4
            [&_p]:text-sm [&_p]:text-[#e5e7eb] [&_p]:leading-relaxed [&_p]:mb-4
            [&_a]:text-[#f59e0b] [&_a]:no-underline [&_a:hover]:underline
            [&_img]:rounded-xl [&_img]:max-w-full [&_img]:my-4
            [&_ul]:text-sm [&_ul]:text-[#e5e7eb] [&_ul]:mb-4 [&_ul]:pl-6
            [&_ol]:text-sm [&_ol]:text-[#e5e7eb] [&_ol]:mb-4 [&_ol]:pl-6
            [&_li]:mb-1
            [&_blockquote]:border-l-2 [&_blockquote]:border-[#f59e0b] [&_blockquote]:pl-4 [&_blockquote]:text-[#9ca3af] [&_blockquote]:italic [&_blockquote]:my-4
            [&_code]:bg-[#23272f] [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded [&_code]:text-xs [&_code]:text-[#fbbf24]
            [&_pre]:bg-[#0f1117] [&_pre]:p-4 [&_pre]:rounded-xl [&_pre]:overflow-x-auto [&_pre]:my-4
            [&_table]:w-full [&_table]:border-collapse [&_table]:my-4
            [&_th]:bg-[#23272f] [&_th]:px-3 [&_th]:py-2 [&_th]:text-left [&_th]:text-xs [&_th]:text-[#f9fafb] [&_th]:border [&_th]:border-[#2d323c]
            [&_td]:px-3 [&_td]:py-2 [&_td]:text-sm [&_td]:text-[#e5e7eb] [&_td]:border [&_td]:border-[#2d323c]
          "
          dangerouslySetInnerHTML={{ __html: sanitizedContent }}
        />

        {/* 底部 */}
        <div className="mt-12 pt-6 border-t border-[#23272f] flex items-center justify-between">
          <Link href="/home" className="text-sm text-[#f59e0b] hover:underline">
            返回论坛首页
          </Link>
          <span className="text-xs text-[#6b7280]">
            {page.allow_forum_refs && '本页内容可引用论坛资源'}
          </span>
        </div>
      </main>
    </div>
  );
}
