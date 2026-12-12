'use client';

import { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';

interface Announcement {
  id: number;
  title: string;
  category: string;
  summary: string;
  content: string;
  cover_image: string;
  attachments: Array<{ name: string; url: string; size: number }>;
  pinned: boolean;
  views: number;
  created_at: string;
  published_at: string;
  author_email?: string;
}

const CATEGORY_CONFIG: Record<string, { label: string; badge: string }> = {
  system: { label: '系统通知', badge: 'bg-blue-500/20 text-blue-400' },
  event:  { label: '活动公告', badge: 'bg-green-500/20 text-green-400' },
  rule:   { label: '社区规范', badge: 'bg-purple-500/20 text-purple-400' },
  urgent: { label: '紧急通知', badge: 'bg-red-500/20 text-red-400' },
  other:  { label: '其他',     badge: 'bg-[#23272f] text-[#9ca3af]' },
};

function sanitizeHtml(html: string): string {
  const allowedTags = ['h1','h2','h3','h4','h5','h6','p','div','span','br','hr','strong','b','em','i','u','s','del','a','img','ul','ol','li','blockquote','table','thead','tbody','tr','td','th','pre','code','figure','figcaption'];
  const allowedAttrs: Record<string, string[]> = {
    a: ['href', 'title'],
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

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return bytes + 'B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + 'KB';
  return (bytes / (1024 * 1024)).toFixed(1) + 'MB';
}

export default function ShareAnnouncementPage() {
  const params = useParams();
  const id = params.id as string;
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (id) {
      fetch(`/api/announcements/${id}`)
        .then((res) => res.json())
        .then((data) => {
          if (data.success) {
            setAnnouncement(data.announcement);
          } else {
            setError(data.error || '公告不存在');
          }
        })
        .catch(() => setError('加载失败'))
        .finally(() => setLoading(false));
    }
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-[#2d323c] border-t-[#f59e0b] rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !announcement) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center p-4">
        <div className="text-center">
          <svg className="w-16 h-16 text-[#23272f] mx-auto mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <p className="text-[#6b7280] mb-4">{error || '公告不存在或已删除'}</p>
          <Link href="/home" className="text-sm text-[#f59e0b] hover:underline">
            返回首页
          </Link>
        </div>
      </div>
    );
  }

  const catConfig = CATEGORY_CONFIG[announcement.category] || CATEGORY_CONFIG.other;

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
            <span className="text-xs text-[#9ca3af]">分享公告</span>
          </div>
          <Link
            href={`/announcements/${id}`}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#f59e0b] bg-[#f59e0b]/10 rounded-full hover:bg-[#f59e0b]/20 transition-colors"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
            </svg>
            查看原文
          </Link>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-3xl mx-auto px-4 py-6">
        {/* Announcement card */}
        <article className="lg-card rounded-2xl overflow-hidden">
          {/* Tags */}
          <div className="flex items-center gap-2 px-5 py-2.5 bg-[#0f1117]/60 border-b border-[#23272f]">
            {announcement.pinned && (
              <span className="text-[10px] font-semibold text-amber-400 bg-amber-500/20 px-1.5 py-0.5 rounded-full">置顶</span>
            )}
            <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${catConfig.badge}`}>
              {catConfig.label}
            </span>
          </div>

          <div className="p-5">
            {/* Title */}
            <h1 className="text-lg font-bold text-[#f9fafb] mb-3 leading-relaxed">
              {announcement.title}
            </h1>

            {/* Meta */}
            <div className="flex items-center gap-3 text-xs text-[#6b7280] mb-5">
              <span>{formatFullDate(announcement.published_at || announcement.created_at)}</span>
              <span>·</span>
              <span className="flex items-center gap-1">
                <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </svg>
                {announcement.views} 次阅读
              </span>
            </div>

            {/* Cover image */}
            {announcement.cover_image && (
              <div className="mb-5 rounded-xl overflow-hidden">
                <img src={announcement.cover_image} alt="" className="w-full max-h-72 object-cover" />
              </div>
            )}

            {/* HTML Content */}
            <div
              className="prose prose-sm max-w-none
                prose-headings:text-[#f9fafb]
                prose-p:text-[#e5e7eb] prose-p:leading-relaxed prose-p:my-3
                prose-a:text-[#f59e0b] prose-a:no-underline hover:prose-a:underline
                prose-blockquote:border-l-amber-400 prose-blockquote:bg-amber-500/10/5
                prose-img:rounded-xl
                prose-table:border prose-table:border-[#2d323c]
                prose-th:bg-[#0f1117]
                prose-pre:bg-[#0f1117]
                prose-code:text-[#f59e0b]
                prose-hr:border-[#2d323c]"
              dangerouslySetInnerHTML={{ __html: sanitizeHtml(announcement.content) }}
            />

            {/* Attachments */}
            {announcement.attachments && announcement.attachments.length > 0 && (
              <div className="mt-5 border-t border-[#23272f] pt-4">
                <h3 className="text-sm font-medium text-[#9ca3af] mb-3">附件下载</h3>
                <div className="space-y-2">
                  {announcement.attachments.map((file, index) => (
                    <a
                      key={index}
                      href={file.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-3 p-3 rounded-xl border border-[#23272f] hover:border-[#f59e0b]/30 hover:bg-[#f59e0b]/5 transition-colors"
                    >
                      <div className="w-8 h-8 rounded-lg bg-[#0f1117] flex items-center justify-center flex-shrink-0">
                        <svg className="w-4 h-4 text-[#6b7280]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13" />
                        </svg>
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="text-sm text-[#e5e7eb] truncate">{file.name}</div>
                        <div className="text-xs text-[#6b7280]">{formatFileSize(file.size)}</div>
                      </div>
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        </article>

        {/* CTA */}
        <div className="mt-6 text-center">
          <Link
            href={`/announcements/${id}`}
            className="lg-accent inline-flex items-center gap-2 px-6 py-3 text-sm font-medium"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
            </svg>
            前往社区查看完整内容
          </Link>
          <p className="mt-2 text-xs text-[#6b7280]">登录后可以在社区中参与讨论</p>
        </div>
      </div>
    </div>
  );
}
