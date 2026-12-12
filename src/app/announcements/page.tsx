'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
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
  pinned: boolean;
  views: number;
  created_at: string;
  published_at: string;
}

const CATEGORY_CONFIG: Record<string, { label: string; badge: string }> = {
  system: { label: '系统通知', badge: 'bg-blue-500/10 text-blue-400' },
  event:  { label: '活动公告', badge: 'bg-green-500/10 text-green-400' },
  rule:   { label: '社区规范', badge: 'bg-purple-500/10 text-purple-400' },
  urgent: { label: '紧急通知', badge: 'bg-red-500/10 text-red-400' },
  other:  { label: '其他',     badge: 'bg-[#0f1117] text-[#9ca3af]' },
};

export default function AnnouncementsPage() {
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const [user, setUser] = useState<any>(null);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [pinned, setPinned] = useState<Announcement | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // 读取用户信息
    try {
      const u = localStorage.getItem('user');
      if (u) setUser(JSON.parse(u));
    } catch {}

    fetchAnnouncements();
  }, []);

  const fetchAnnouncements = async () => {
    try {
      const token = localStorage.getItem('token');
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch('/api/announcements', { headers });
      const data = await res.json();

      if (data.success) {
        const pinnedItems = data.announcements?.filter((a: Announcement) => a.pinned) || [];
        const regularItems = data.announcements?.filter((a: Announcement) => !a.pinned) || [];

        if (pinnedItems.length > 0) setPinned(pinnedItems[0]);
        setAnnouncements(regularItems);
      }
    } catch (error) {
      console.error('获取公告列表失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('zh-CN', {
      year: 'numeric', month: '2-digit', day: '2-digit',
    });
  };

  const formatRelativeTime = (dateStr: string) => {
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
    return date.toLocaleDateString('zh-CN');
  };

  const content = (
    <div className={isDesktop ? 'space-y-5' : 'pb-20'}>
      {/* 页面标题区 */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-orange-400 to-amber-500 flex items-center justify-center shadow-sm">
            <svg className="w-5 h-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z" />
            </svg>
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#f9fafb]">官方公告</h2>
            <p className="text-xs text-[#6b7280]">平台权威信息发布</p>
          </div>
        </div>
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

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map(i => (
            <div key={i} className="lg-card rounded-2xl p-5 animate-pulse">
              <div className="h-4 bg-[#23272f] rounded w-3/4 mb-3" />
              <div className="h-3 bg-[#23272f] rounded w-1/2" />
            </div>
          ))}
        </div>
      ) : (
        <>
          {/* 置顶公告卡片 */}
          {pinned && (
            <div
              className="lg-card rounded-2xl overflow-hidden cursor-pointer hover:shadow-md transition-all duration-200 group"
              onClick={() => router.push(`/announcements/${pinned.id}`)}
            >
              {/* 置顶标签条 */}
              <div className="flex items-center gap-2 px-5 py-2.5 bg-gradient-to-r from-orange-50 to-amber-50 border-b border-orange-500/20/50">
                <span className="flex items-center gap-1 text-xs font-semibold text-orange-400">
                  <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                  </svg>
                  置顶公告
                </span>
                {pinned.category && CATEGORY_CONFIG[pinned.category] && (
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${CATEGORY_CONFIG[pinned.category].badge}`}>
                    {CATEGORY_CONFIG[pinned.category].label}
                  </span>
                )}
              </div>

              <div className="p-5">
                <div className="flex items-start gap-4">
                  {pinned.cover_image ? (
                    <div className="hidden sm:block w-36 h-24 rounded-xl overflow-hidden flex-shrink-0">
                      <img src={pinned.cover_image} alt="" className="w-full h-full object-cover" />
                    </div>
                  ) : (
                    <div className="hidden sm:flex w-36 h-24 rounded-xl bg-gradient-to-br from-orange-50 to-amber-50 items-center justify-center flex-shrink-0">
                      <svg className="w-10 h-10 text-orange-300" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z" />
                      </svg>
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <h3 className="text-base font-semibold text-[#f9fafb] mb-1.5 group-hover:text-orange-400 transition-colors line-clamp-2">
                      {pinned.title}
                    </h3>
                    <p className="text-sm text-[#9ca3af] line-clamp-2 mb-2">
                      {pinned.summary || pinned.content?.replace(/<[^>]+>/g, '').substring(0, 120) + '...'}
                    </p>
                    <div className="flex items-center gap-3 text-xs text-[#6b7280]">
                      <span>{formatRelativeTime(pinned.published_at || pinned.created_at)}</span>
                      <span className="flex items-center gap-1">
                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                          <path strokeLinecap="round" strokeLinejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                        </svg>
                        {pinned.views}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 历史公告列表 */}
          <div className="lg-card rounded-2xl overflow-hidden">
            <div className="flex items-center gap-2 px-5 pt-4 pb-2">
              <svg className="w-4 h-4 text-[#6b7280]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z" />
              </svg>
              <span className="text-sm font-semibold text-[#f9fafb]">全部公告</span>
              <span className="text-xs text-[#6b7280] ml-1">{announcements.length} 条</span>
            </div>

            {announcements.length === 0 && !pinned ? (
              <div className="py-12 text-center">
                <svg className="w-12 h-12 mx-auto text-gray-200 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z" />
                </svg>
                <p className="text-sm text-[#6b7280]">暂无公告</p>
              </div>
            ) : (
              <div className="divide-y divide-[#23272f]">
                {announcements.map((item) => {
                  const catConfig = CATEGORY_CONFIG[item.category] || CATEGORY_CONFIG.other;
                  return (
                    <button
                      key={item.id}
                      className="w-full flex items-center gap-4 px-5 py-3.5 text-left hover:bg-[#0f1117]/80 transition-colors group"
                      onClick={() => router.push(`/announcements/${item.id}`)}
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium flex-shrink-0 ${catConfig.badge}`}>
                            {catConfig.label}
                          </span>
                          <h3 className="text-sm font-medium text-[#e5e7eb] line-clamp-1 group-hover:text-orange-400 transition-colors">
                            {item.title}
                          </h3>
                        </div>
                        <div className="flex items-center gap-3 text-xs text-[#6b7280]">
                          <span>{formatRelativeTime(item.published_at || item.created_at)}</span>
                          <span>{item.views} 阅读</span>
                        </div>
                      </div>
                      <svg className="w-4 h-4 text-[#6b7280] group-hover:text-[#6b7280] transition-colors flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
                      </svg>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );

  return (
    <ResponsiveLayout user={user} title="官方公告">
      {content}
      {!isDesktop && <BottomNavigation />}
    </ResponsiveLayout>
  );
}
