'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

interface Announcement {
  id: number;
  title: string;
  category: string;
  pinned: boolean;
  status: boolean;
  views: number;
  created_at: string;
  published_at: string;
}

const CATEGORY_LABELS: Record<string, string> = {
  system: '系统通知',
  event: '活动公告',
  rule: '社区规范',
  urgent: '紧急通知',
  other: '其他',
};

export default function AdminAnnouncementsPage() {
  const router = useRouter();
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    fetchAnnouncements();
  }, [showAll]);

  const fetchAnnouncements = async () => {
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/admin/announcements${showAll ? '?include_draft=true' : ''}`, {
        headers: { 'Authorization': `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setAnnouncements(data.announcements || []);
      }
    } catch (error) {
      console.error('获取公告列表失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleTogglePin = async (id: number, currentPinned: boolean) => {
    try {
      const token = localStorage.getItem('token');
      await fetch(`/api/admin/announcements/${id}/pin`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ pinned: !currentPinned }),
      });
      fetchAnnouncements();
    } catch (error) {
      console.error('操作失败:', error);
    }
  };

  const handleTogglePublish = async (id: number, currentPublished: boolean) => {
    try {
      const token = localStorage.getItem('token');
      await fetch(`/api/admin/announcements/${id}/publish`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status: !currentPublished }),
      });
      fetchAnnouncements();
    } catch (error) {
      console.error('操作失败:', error);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('确定删除此公告？此操作不可撤销。')) return;
    try {
      const token = localStorage.getItem('token');
      await fetch(`/api/admin/announcements/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` },
      });
      fetchAnnouncements();
    } catch (error) {
      console.error('删除失败:', error);
    }
  };

  return (
    <div className="min-h-screen bg-[#0f1117] dark:bg-[#0a0a12] p-6">
      <div className="max-w-5xl mx-auto">
        {/* 头部 */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-[#f9fafb] dark:text-white">公告管理</h1>
            <p className="text-sm text-[#9ca3af] mt-1">发布和管理官方公告</p>
          </div>
          <Link
            href="/admin/announcements/new"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#b8860b] text-white rounded-lg text-sm font-medium hover:bg-[#9a7209] transition-colors"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            发布公告
          </Link>
        </div>

        {/* 筛选 */}
        <div className="flex items-center gap-4 mb-6">
          <button
            onClick={() => setShowAll(false)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${
              !showAll
                ? 'bg-[#b8860b] text-white'
                : 'bg-[#23272f] dark:bg-[#1a1a2e] text-[#9ca3af]'
            }`}
          >
            已发布
          </button>
          <button
            onClick={() => setShowAll(true)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${
              showAll
                ? 'bg-[#b8860b] text-white'
                : 'bg-[#23272f] dark:bg-[#1a1a2e] text-[#9ca3af]'
            }`}
          >
            全部
          </button>
        </div>

        {/* 列表 */}
        {loading ? (
          <div className="text-center py-12 text-[#6b7280]">加载中...</div>
        ) : announcements.length === 0 ? (
          <div className="text-center py-12 text-[#6b7280]">暂无公告</div>
        ) : (
          <div className="lg-card rounded-xl overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="border-b border-[#23272f] dark:border-[#2a2a3e]">
                  <th className="text-left px-6 py-3 text-xs font-medium text-[#9ca3af] uppercase tracking-wider">标题</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-[#9ca3af] uppercase tracking-wider">分类</th>
                  <th className="text-center px-4 py-3 text-xs font-medium text-[#9ca3af] uppercase tracking-wider">状态</th>
                  <th className="text-center px-4 py-3 text-xs font-medium text-[#9ca3af] uppercase tracking-wider">置顶</th>
                  <th className="text-center px-4 py-3 text-xs font-medium text-[#9ca3af] uppercase tracking-wider">阅读</th>
                  <th className="text-right px-6 py-3 text-xs font-medium text-[#9ca3af] uppercase tracking-wider">操作</th>
                </tr>
              </thead>
              <tbody>
                {announcements.map((item) => (
                  <tr key={item.id} className="border-b border-[#23272f] dark:border-[#1e1e2e] hover:bg-[#0f1117] dark:hover:bg-[#1a1a2e]">
                    <td className="px-6 py-4">
                      <div className="font-medium text-[#f9fafb] dark:text-white text-sm line-clamp-1">{item.title}</div>
                      <div className="text-xs text-[#6b7280] mt-0.5">
                        {new Date(item.created_at).toLocaleDateString('zh-CN')}
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <span className="px-2 py-0.5 text-xs font-medium bg-[#23272f] dark:bg-[#2a2a3e] text-[#9ca3af] dark:text-[#6b7280] rounded">
                        {CATEGORY_LABELS[item.category] || item.category}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-center">
                      <span className={`px-2 py-0.5 text-xs font-medium rounded ${
                        item.status
                          ? 'bg-green-500/10 dark:bg-green-900/30 text-green-400 dark:text-green-400'
                          : 'bg-yellow-500/10 dark:bg-yellow-900/30 text-yellow-400 dark:text-yellow-400'
                      }`}>
                        {item.status ? '已发布' : '草稿'}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-center">
                      <button
                        onClick={() => handleTogglePin(item.id, item.pinned)}
                        className={`w-6 h-6 rounded-full border-2 flex items-center justify-center transition-colors ${
                          item.pinned
                            ? 'bg-red-500 border-red-500'
                            : 'border-[#2d323c] dark:border-gray-600'
                        }`}
                      >
                        {item.pinned && (
                          <svg className="w-3 h-3 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </button>
                    </td>
                    <td className="px-4 py-4 text-center text-sm text-[#9ca3af]">{item.views}</td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => handleTogglePublish(item.id, item.status)}
                          className="px-3 py-1 text-xs font-medium rounded bg-[#23272f] dark:bg-[#2a2a3e] text-[#9ca3af] dark:text-[#6b7280] hover:bg-[#2d323c] dark:hover:bg-[#3a3a4e] transition-colors"
                        >
                          {item.status ? '撤回' : '发布'}
                        </button>
                        <Link
                          href={`/admin/announcements/${item.id}/edit`}
                          className="px-3 py-1 text-xs font-medium rounded bg-[#b8860b]/10 text-[#b8860b] hover:bg-[#b8860b]/20 transition-colors"
                        >
                          编辑
                        </Link>
                        <button
                          onClick={() => handleDelete(item.id)}
                          className="px-3 py-1 text-xs font-medium rounded bg-red-500/10 dark:bg-red-900/20 text-red-500 hover:bg-red-500/15 dark:hover:bg-red-900/30 transition-colors"
                        >
                          删除
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* 悬浮发布按钮 */}
        <button
          onClick={() => router.push('/admin/announcements/new')}
          className="fixed bottom-8 right-8 w-14 h-14 rounded-full bg-[#b8860b] text-white shadow-lg shadow-[#b8860b]/30 flex items-center justify-center hover:bg-[#9a7209] hover:shadow-xl hover:shadow-[#b8860b]/40 transition-all duration-200 z-50 active:scale-95"
          title="发布公告"
        >
          <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
        </button>
      </div>
    </div>
  );
}
