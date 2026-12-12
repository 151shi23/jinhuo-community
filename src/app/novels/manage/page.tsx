'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import {
  ChevronLeftIcon,
  PlusIcon,
  EyeIcon,
  EditIcon,
  TrashIcon,
  FileTextIcon,
  BookOpenIcon,
  PenToolIcon,
  ClockIcon,
  TrendingUpIcon,
  ChevronRightIcon,
} from '@/components/icons';

interface Novel {
  id: number;
  title: string;
  cover: string | null;
  description: string;
  novel_status: string;
  status: string;
  is_paid: boolean;
  word_count: number;
  view_count: number;
  chapter_count: number;
  total_words: number;
  created_at: string;
  updated_at: string;
}

export default function NovelManagePage() {
  const router = useRouter();
  const [novels, setNovels] = useState<Novel[]>([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/login');
      return;
    }
    const userData = JSON.parse(userStr);
    setUser(userData);
    fetchNovels(userData.id);
  }, [router]);

  const fetchNovels = async (userId: number) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/novels/manage/mine?userId=${userId}`);
      const data = await res.json();
      if (data.success) {
        setNovels(data.novels);
      }
    } catch (error) {
      console.error('获取小说列表失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteNovel = async (id: number) => {
    if (!confirm('确定要删除这本小说吗？删除后无法恢复。')) return;
    if (!user) return;

    try {
      const res = await fetch(`/api/novels/${id}?userId=${user.id}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (data.success) {
        fetchNovels(user.id);
      } else {
        alert(data.error || '删除失败');
      }
    } catch (error) {
      console.error('删除小说失败:', error);
      alert('删除失败');
    }
  };

  const formatNumber = (num: number) => {
    if (num >= 10000) return `${(num / 10000).toFixed(1)}万`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}k`;
    return num.toString();
  };

  const getNovelStatusText = (status: string) => {
    const statusMap: Record<string, string> = {
      ongoing: '连载中',
      completed: '已完结',
      paused: '暂停'
    };
    return statusMap[status] || status;
  };

  const getAuditStatusText = (status: string) => {
    const statusMap: Record<string, string> = {
      pending: '待审核',
      published: '已发布',
      rejected: '已拒绝'
    };
    return statusMap[status] || status;
  };

  const getAuditStatusStyle = (status: string) => {
    const styleMap: Record<string, string> = {
      pending: 'bg-orange-500/15 text-orange-300',
      published: 'bg-green-500/15 text-green-300',
      rejected: 'bg-red-500/15 text-red-300'
    };
    return styleMap[status] || 'bg-[#23272f] text-[#e5e7eb]';
  };

  // Calculate total stats
  const totalViews = novels.reduce((sum, n) => sum + (n.view_count || 0), 0);
  const totalWords = novels.reduce((sum, n) => sum + (n.total_words || 0), 0);
  const totalChapters = novels.reduce((sum, n) => sum + (n.chapter_count || 0), 0);

  if (!user) return null;

  return (
    <ResponsiveLayout user={user} title="创作中心" showRightPanel={false}>
    <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0">
      {/* Header */}
      <header className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-2xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button
                onClick={() => router.back()}
                className="p-1.5 hover:bg-[#23272f] rounded-lg transition-colors"
              >
                <ChevronLeftIcon size={18} />
              </button>
              <h1 className="text-lg font-bold text-[#f9fafb]">创作中心</h1>
            </div>
            <button
              onClick={() => router.push('/novels/new')}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-gray-900 text-white text-sm font-medium rounded-lg hover:bg-gray-800 transition-colors"
            >
              <PlusIcon size={14} />
              创作
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 py-4">
        {/* Stats Dashboard */}
        {novels.length > 0 && (
          <div className="grid grid-cols-3 gap-2 mb-4">
            <div className="lg-soft rounded-xl p-3 text-center">
              <div className="text-lg font-bold text-[#f9fafb]">{formatNumber(totalViews)}</div>
              <div className="text-[11px] text-[#6b7280] mt-0.5">总阅读</div>
            </div>
            <div className="lg-soft rounded-xl p-3 text-center">
              <div className="text-lg font-bold text-[#f9fafb]">{formatNumber(totalWords)}</div>
              <div className="text-[11px] text-[#6b7280] mt-0.5">总字数</div>
            </div>
            <div className="lg-soft rounded-xl p-3 text-center">
              <div className="text-lg font-bold text-[#f9fafb]">{totalChapters}</div>
              <div className="text-[11px] text-[#6b7280] mt-0.5">总章节</div>
            </div>
          </div>
        )}

        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="lg-card rounded-xl p-4 animate-pulse">
                <div className="flex gap-3">
                  <div className="w-20 h-28 bg-[#23272f] rounded-lg" />
                  <div className="flex-1">
                    <div className="h-4 bg-[#23272f] rounded w-2/3 mb-3" />
                    <div className="h-3 bg-[#0f1117] rounded w-full mb-2" />
                    <div className="h-3 bg-[#0f1117] rounded w-1/2" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : novels.length === 0 ? (
          <div className="lg-card rounded-xl py-16 text-center">
            <div className="w-16 h-16 mx-auto mb-4 bg-[#0f1117] rounded-xl flex items-center justify-center">
              <BookOpenIcon size={28} className="text-[#6b7280]" />
            </div>
            <h3 className="text-sm font-bold text-[#f9fafb] mb-1">还没有作品</h3>
            <p className="text-xs text-[#9ca3af] mb-4">开始创作你的第一部小说</p>
            <button
              onClick={() => router.push('/novels/new')}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 bg-gray-900 text-white text-sm font-medium rounded-lg hover:bg-gray-800 transition-colors"
            >
              <PlusIcon size={14} />
              创建新小说
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            {novels.map((novel) => (
              <div key={novel.id} className="lg-card rounded-xl p-4 hover:shadow-sm transition-shadow">
                <div className="flex gap-3">
                  {/* Cover */}
                  <div className="w-20 h-28 bg-[#23272f] rounded-lg flex-shrink-0 overflow-hidden">
                    {novel.cover ? (
                      <img
                        src={novel.cover}
                        alt={novel.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="flex items-center justify-center h-full">
                        <BookOpenIcon size={24} className="text-[#6b7280]" />
                      </div>
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <h3 className="font-bold text-sm text-[#f9fafb] line-clamp-1">{novel.title}</h3>
                      <div className="flex gap-1 flex-shrink-0">
                        <span className={`${getAuditStatusStyle(novel.status)} text-[10px] px-1.5 py-0.5 rounded-full font-medium`}>
                          {getAuditStatusText(novel.status)}
                        </span>
                        {novel.is_paid && (
                          <span className="bg-gray-900 text-white text-[10px] px-1.5 py-0.5 rounded-full font-medium">
                            付费
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 text-[11px] text-[#6b7280] mb-2">
                      <span className="flex items-center gap-1">
                        <FileTextIcon size={10} />
                        {novel.chapter_count}章
                      </span>
                      <span className="flex items-center gap-1">
                        <PenToolIcon size={10} />
                        {formatNumber(novel.total_words)}字
                      </span>
                      <span className="flex items-center gap-1">
                        <EyeIcon size={10} />
                        {formatNumber(novel.view_count)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-[11px] text-[#6b7280] mb-3">
                      <span className="flex items-center gap-1">
                        <ClockIcon size={10} />
                        {getNovelStatusText(novel.novel_status)}
                      </span>
                      <span>-</span>
                      <span>更新于 {new Date(novel.updated_at).toLocaleDateString()}</span>
                    </div>

                    {/* Actions */}
                    <div className="flex gap-1.5">
                      <button
                        onClick={() => router.push(`/novels/${novel.id}`)}
                        className="flex-1 flex items-center justify-center gap-1 py-1.5 bg-[#23272f] text-[#e5e7eb] rounded-lg text-xs font-medium hover:bg-[#2d323c] transition-colors"
                      >
                        <EyeIcon size={11} />
                        预览
                      </button>
                      {novel.status === 'published' && (
                        <>
                          <button
                            onClick={() => router.push(`/novels/${novel.id}/chapters`)}
                            className="flex-1 flex items-center justify-center gap-1 py-1.5 bg-gray-900 text-white rounded-lg text-xs font-medium hover:bg-gray-800 transition-colors"
                          >
                            <FileTextIcon size={11} />
                            章节
                          </button>
                          <button
                            onClick={() => router.push(`/novels/${novel.id}/edit`)}
                            className="flex-1 flex items-center justify-center gap-1 py-1.5 bg-[#23272f] text-[#e5e7eb] rounded-lg text-xs font-medium hover:bg-[#2d323c] transition-colors"
                          >
                            <EditIcon size={11} />
                            编辑
                          </button>
                        </>
                      )}
                      <button
                        onClick={() => handleDeleteNovel(novel.id)}
                        className="flex items-center justify-center px-2.5 py-1.5 bg-[#0f1117] text-red-500 rounded-lg hover:bg-red-500/10 transition-colors"
                      >
                        <TrashIcon size={11} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <BottomNavigation />
    </div>
    </ResponsiveLayout>
  );
}
