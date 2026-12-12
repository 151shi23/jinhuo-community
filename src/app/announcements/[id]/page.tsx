'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import { useIsDesktop } from '@/hooks/use-device';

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
  prev?: { id: number; title: string } | null;
  next?: { id: number; title: string } | null;
}

const CATEGORY_CONFIG: Record<string, { label: string; badge: string }> = {
  system: { label: '系统通知', badge: 'bg-blue-500/10 text-blue-400' },
  event:  { label: '活动公告', badge: 'bg-green-500/10 text-green-400' },
  rule:   { label: '社区规范', badge: 'bg-purple-500/10 text-purple-400' },
  urgent: { label: '紧急通知', badge: 'bg-red-500/10 text-red-400' },
  other:  { label: '其他',     badge: 'bg-[#0f1117] text-[#9ca3af]' },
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
      if (el.getAttribute('style')?.includes('expression') || el.getAttribute('style')?.includes('url(javascript')) {
        el.removeAttribute('style');
      }
      Array.from(el.childNodes).forEach(cleanNode);
    }
  }
  Array.from(doc.body.childNodes).forEach(cleanNode);
  return doc.body.innerHTML;
}

export default function AnnouncementDetailPage() {
  const router = useRouter();
  const params = useParams();
  const isDesktop = useIsDesktop();
  const id = params?.id as string;

  const [announcement, setAnnouncement] = useState<Announcement | null>(null);
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [markedRead, setMarkedRead] = useState(false);

  useEffect(() => {
    try {
      const u = localStorage.getItem('user');
      if (u) setUser(JSON.parse(u));
    } catch {}

    if (id) fetchAnnouncement();
  }, [id]);

  const fetchAnnouncement = async () => {
    try {
      const token = localStorage.getItem('token');
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch(`/api/announcements/${id}`, { headers });
      const data = await res.json();

      if (data.success) {
        setAnnouncement(data.announcement);

        if (token) {
          fetch(`/api/announcements/${id}/read`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${token}` },
          }).then(() => setMarkedRead(true)).catch(() => {});
        }
      }
    } catch (error) {
      console.error('获取公告详情失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatFullDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('zh-CN', {
      year: 'numeric', month: 'long', day: 'numeric',
    });
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + 'B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + 'KB';
    return (bytes / (1024 * 1024)).toFixed(1) + 'MB';
  };

  if (loading) {
    return (
      <ResponsiveLayout user={user} title="加载中...">
        <div className="flex items-center justify-center py-20">
          <div className="w-6 h-6 border-2 border-[#2d323c] border-t-gray-900 rounded-full animate-spin" />
        </div>
      </ResponsiveLayout>
    );
  }

  if (!announcement) {
    return (
      <ResponsiveLayout user={user} title="公告不存在">
        <div className="flex flex-col items-center justify-center py-20">
          <svg className="w-16 h-16 text-gray-200 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <p className="text-[#6b7280] mb-4">公告不存在或已删除</p>
          <Link href="/announcements" className="text-sm text-orange-500 hover:underline">返回公告列表</Link>
        </div>
      </ResponsiveLayout>
    );
  }

  const catConfig = CATEGORY_CONFIG[announcement.category] || CATEGORY_CONFIG.other;

  const content = (
    <div className={isDesktop ? 'space-y-5' : 'pb-20'}>
      {/* 顶部导航栏 */}
      <div className="flex items-center justify-between">
        <button
          onClick={() => router.push('/announcements')}
          className="flex items-center gap-1.5 text-sm text-[#6b7280] hover:text-[#e5e7eb] transition-colors"
        >
          <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
          </svg>
          返回公告列表
        </button>
        {user?.isAdmin && (
          <Link
            href="/admin/announcements/new"
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#f9fafb] bg-[#181b22] border border-[#2d323c] rounded-full hover:bg-[#0f1117] hover:border-[#2d323c] transition-colors shadow-sm"
          >
            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
            </svg>
            发布公告
          </Link>
        )}
      </div>

      {/* 公告卡片 */}
      <div className="lg-card rounded-2xl overflow-hidden">
        {/* 标签条 */}
        <div className="flex items-center gap-2 px-6 py-2.5 bg-[#0f1117]/80 border-b border-[#23272f]">
          {announcement.pinned && (
            <span className="flex items-center gap-1 text-[10px] font-semibold text-orange-400 bg-orange-500/10 px-1.5 py-0.5 rounded-full">
              <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
              </svg>
              置顶
            </span>
          )}
          <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${catConfig.badge}`}>
            {catConfig.label}
          </span>
        </div>

        <div className="p-6">
          {/* 标题 */}
          <h1 className="text-xl font-bold text-[#f9fafb] mb-3 leading-relaxed">
            {announcement.title}
          </h1>

          {/* 元信息 */}
          <div className="flex items-center gap-3 text-xs text-[#6b7280] mb-6">
            <span>{formatFullDate(announcement.published_at || announcement.created_at)}</span>
            <span>·</span>
            <span className="flex items-center gap-1">
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
              </svg>
              {announcement.views} 次阅读
            </span>
            {announcement.author_email && (
              <>
                <span>·</span>
                <span>运营团队</span>
              </>
            )}
            <span>·</span>
            <button
              onClick={() => {
                const shareUrl = `${window.location.origin}/share/announcement/${id}`;
                if (navigator.clipboard) {
                  navigator.clipboard.writeText(shareUrl).then(() => {
                    alert('分享链接已复制到剪贴板');
                  }).catch(() => {
                    prompt('复制分享链接:', shareUrl);
                  });
                } else {
                  prompt('复制分享链接:', shareUrl);
                }
              }}
              className="flex items-center gap-1 text-[#6b7280] hover:text-[#f59e0b] transition-colors"
            >
              <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
              </svg>
              分享
            </button>
          </div>

          {/* 封面图 */}
          {announcement.cover_image && (
            <div className="mb-6 rounded-xl overflow-hidden">
              <img src={announcement.cover_image} alt="" className="w-full max-h-72 object-cover" />
            </div>
          )}

          {/* HTML 正文 */}
          <div
            className="prose prose-sm max-w-none
              prose-headings:text-[#f9fafb]
              prose-p:text-[#e5e7eb] prose-p:leading-relaxed prose-p:my-3
              prose-a:text-orange-400 prose-a:no-underline hover:prose-a:underline
              prose-blockquote:border-l-orange-400 prose-blockquote:bg-orange-500/10/50
              prose-img:rounded-xl
              prose-table:border prose-table:border-[#2d323c]
              prose-th:bg-[#0f1117]
              prose-pre:bg-[#0f1117]
              prose-code:text-orange-400
              prose-hr:border-[#2d323c]"
            dangerouslySetInnerHTML={{ __html: sanitizeHtml(announcement.content) }}
          />

          {/* 附件 */}
          {announcement.attachments && announcement.attachments.length > 0 && (
            <div className="mt-6 border-t border-[#23272f] pt-5">
              <h3 className="text-sm font-medium text-[#9ca3af] mb-3">附件下载</h3>
              <div className="space-y-2">
                {announcement.attachments.map((file, index) => (
                  <a
                    key={index}
                    href={file.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-3 p-3 rounded-xl border border-[#23272f] hover:border-orange-500/25 hover:bg-orange-500/10/30 transition-colors"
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

          {/* 已阅按钮 */}
          <div className="mt-6 flex items-center justify-center">
            <button
              onClick={async () => {
                const token = localStorage.getItem('token');
                if (token) {
                  await fetch(`/api/announcements/${id}/read`, {
                    method: 'POST',
                    headers: { 'Authorization': `Bearer ${token}` },
                  });
                  setMarkedRead(true);
                }
              }}
              className={`inline-flex items-center gap-2 px-5 py-2 rounded-full text-sm font-medium transition-all duration-200 ${
                markedRead
                  ? 'bg-[#0f1117] text-[#6b7280]'
                  : 'bg-orange-500/10 text-orange-400 hover:bg-orange-500/15'
              }`}
            >
              {markedRead ? (
                <>
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                  已阅
                </>
              ) : (
                <>
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                  标记已阅
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* 底部返回 */}
      <button
        onClick={() => router.push('/announcements')}
        className="flex items-center gap-1.5 text-sm text-[#6b7280] hover:text-[#e5e7eb] transition-colors"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
        </svg>
        查看全部公告
      </button>
    </div>
  );

  return (
    <ResponsiveLayout user={user} title="公告详情">
      {content}
      {!isDesktop && <BottomNavigation />}
    </ResponsiveLayout>
  );
}
