'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

interface Announcement {
  id: number;
  title: string;
  category: string;
  summary: string;
  content: string;
  pinned: boolean;
  published_at: string;
  created_at: string;
}

const CATEGORY_CONFIG: Record<string, { label: string; badge: string }> = {
  system: { label: '系统通知', badge: 'bg-blue-500/10 text-blue-400' },
  event:  { label: '活动公告', badge: 'bg-green-500/10 text-green-400' },
  rule:   { label: '社区规范', badge: 'bg-purple-500/10 text-purple-400' },
  urgent: { label: '紧急通知', badge: 'bg-red-500/10 text-red-400' },
  other:  { label: '其他',     badge: 'bg-[#0f1117] text-[#9ca3af]' },
};

export default function AnnouncementPopup() {
  const router = useRouter();
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);
  const [visible, setVisible] = useState(false);
  const [dontShowToday, setDontShowToday] = useState(false);

  useEffect(() => {
    checkAndShow();
  }, []);

  const checkAndShow = async () => {
    try {
      const dismissedKey = `announcement_dismissed_${new Date().toISOString().split('T')[0]}`;
      if (localStorage.getItem(dismissedKey) === 'true') return;

      const token = localStorage.getItem('token');
      const headers: Record<string, string> = {};
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch('/api/announcements/latest', { headers });
      const data = await res.json();

      if (data.success && data.announcement) {
        const ann = data.announcement;

        if (token) {
          const unreadRes = await fetch('/api/announcements/unread-count', { headers });
          const unreadData = await unreadRes.json();
          if (unreadData.success && unreadData.count > 0) {
            setAnnouncement(ann);
            setVisible(true);
          }
        } else {
          setAnnouncement(ann);
          setVisible(true);
        }
      }
    } catch (error) {
      console.error('检查公告弹窗失败:', error);
    }
  };

  const handleClose = () => {
    if (dontShowToday) {
      const dismissedKey = `announcement_dismissed_${new Date().toISOString().split('T')[0]}`;
      localStorage.setItem(dismissedKey, 'true');
    }
    setVisible(false);
  };

  const handleViewDetail = () => {
    if (announcement) {
      const token = localStorage.getItem('token');
      if (token) {
        fetch(`/api/announcements/${announcement.id}/read`, {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}` },
        }).catch(() => {});
      }
      setVisible(false);
      router.push(`/announcements/${announcement.id}`);
    }
  };

  if (!visible || !announcement) return null;

  const catConfig = CATEGORY_CONFIG[announcement.category] || CATEGORY_CONFIG.other;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4">
      {/* 遮罩 */}
      <div
        className="absolute inset-0 bg-black/30 backdrop-blur-sm"
        onClick={handleClose}
      />

      {/* 弹窗卡片 - 论坛风格 */}
      <div className="relative bg-[#181b22] rounded-2xl shadow-xl max-w-md w-full overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        {/* 顶部标签条 */}
        <div className="flex items-center justify-between px-5 py-3 bg-[#0f1117] border-b border-[#23272f]">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-gradient-to-br from-orange-400 to-amber-500 flex items-center justify-center">
              <svg className="w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z" />
              </svg>
            </div>
            <span className="text-sm font-semibold text-[#f9fafb]">官方公告</span>
            <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${catConfig.badge}`}>
              {catConfig.label}
            </span>
          </div>
          <button
            onClick={handleClose}
            className="w-7 h-7 rounded-lg flex items-center justify-center text-[#6b7280] hover:text-[#9ca3af] hover:bg-[#23272f] transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* 内容 */}
        <div className="p-5">
          {/* 标题 */}
          <h2 className="text-lg font-bold text-[#f9fafb] mb-2 leading-snug">
            {announcement.title}
          </h2>

          {/* 日期 */}
          <div className="text-xs text-[#6b7280] mb-3">
            {new Date(announcement.published_at || announcement.created_at).toLocaleDateString('zh-CN', {
              year: 'numeric', month: 'long', day: 'numeric',
            })}
          </div>

          {/* 摘要 */}
          <p className="text-sm text-[#9ca3af] leading-relaxed mb-5">
            {announcement.summary || announcement.content?.replace(/<[^>]+>/g, '').substring(0, 150) + '...'}
          </p>

          {/* 操作区 */}
          <div className="flex items-center justify-between">
            <button
              onClick={handleViewDetail}
              className="inline-flex items-center gap-2 px-5 py-2 bg-gray-900 text-white rounded-xl text-sm font-medium hover:bg-gray-800 transition-colors"
            >
              查看详情
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </button>

            <button
              onClick={() => { setDontShowToday(!dontShowToday); }}
              className="flex items-center gap-1.5 text-xs text-[#6b7280] hover:text-[#9ca3af] transition-colors"
            >
              <span className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${
                dontShowToday
                  ? 'bg-gray-900 border-gray-900'
                  : 'border-[#2d323c]'
              }`}>
                {dontShowToday && (
                  <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                )}
              </span>
              今日不再提醒
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
