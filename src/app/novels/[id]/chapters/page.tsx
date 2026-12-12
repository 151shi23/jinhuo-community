'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  ChevronLeftIcon as ChevronLeft,
  PlusIcon as Plus,
  EditIcon as Edit,
  TrashIcon as Trash2,
  FileTextIcon as FileText,
} from '@/components/icons';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

interface Chapter {
  id: number;
  novel_id: number;
  chapter_number: number;
  title: string;
  content: string;
  word_count: number;
  is_paid: boolean;
  price?: number;
  is_published: boolean;
  created_at: string;
  updated_at: string;
}

export default function NovelChaptersPage() {
  const router = useRouter();
  const params = useParams();
  const novelId = params.id as string;
  const [user, setUser] = useState<any>(null);
  const [novel, setNovel] = useState<any>(null);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/login');
      return;
    }
    const userData = JSON.parse(userStr);
    setUser(userData);
    fetchNovelData(novelId, userData.id);
  }, [router, novelId]);

  const fetchNovelData = async (novelId: string, userId: number) => {
    setLoading(true);
    try {
      // 获取小说信息
      const novelRes = await fetch(`/api/novels/${novelId}?userId=${userId}`);
      const novelData = await novelRes.json();
      if (novelData.success) {
        setNovel(novelData.novel);
      }

      // 获取章节列表（作者可以看到所有章节，包括草稿）
      const chaptersRes = await fetch(`/api/novels/${novelId}/chapters?userId=${userId}&publishedOnly=false`);
      const chaptersData = await chaptersRes.json();
      if (chaptersData.success) {
        setChapters(chaptersData.chapters || []);
      }
    } catch (error) {
      console.error('获取数据失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteChapter = async (chapterId: number) => {
    if (!confirm('确定要删除这个章节吗？删除后无法恢复。')) return;
    if (!user) return;

    try {
      const res = await fetch(`/api/novels/${novelId}/chapters/${chapterId}?userId=${user.id}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (data.success) {
        alert('删除成功');
        fetchNovelData(novelId, user.id);
      } else {
        alert(data.error || '删除失败');
      }
    } catch (error) {
      console.error('删除章节失败:', error);
      alert('删除失败');
    }
  };

  const formatNumber = (num: number) => {
    if (num >= 10000) return `${(num / 10000).toFixed(1)}万`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}k`;
    return num.toString();
  };

  if (!user) {
    return null;
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500"></div>
      </div>
    );
  }

  if (!novel) {
    return (
      <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0">
        <div className="max-w-2xl mx-auto px-4 py-12 text-center">
          <p className="text-[#9ca3af]">小说不存在或无权访问</p>
          <Button
            variant="outline"
            className="mt-4"
            onClick={() => router.push('/novels/manage')}
          >
            返回创作中心
          </Button>
        </div>
      </div>
    );
  }

  return (
    <ResponsiveLayout user={user} title="章节列表" showRightPanel={false}>
    <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0">
      {/* 顶部导航 */}
      <header className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-2xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button
                onClick={() => router.back()}
                className="p-2 hover:bg-[#23272f] rounded-full transition-colors"
              >
                <ChevronLeft size={20} />
              </button>
              <div className="flex-1 min-w-0">
                <h1 className="text-lg font-bold text-[#f9fafb] truncate">{novel.title}</h1>
                <p className="text-xs text-[#9ca3af]">章节管理</p>
              </div>
            </div>
            <Button
              size="sm"
              onClick={() => router.push(`/novels/${novelId}/chapters/new`)}
              className="bg-gradient-to-r from-orange-400 to-amber-500 hover:from-orange-500 hover:to-amber-600"
            >
              <Plus size={16} className="mr-2" />
              新建章节
            </Button>
          </div>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 py-4">
        {/* 小说信息卡片 */}
        <Card className="border-[#23272f] mb-4">
          <CardContent className="p-4">
            <div className="flex gap-3">
              <div className="w-16 h-20 bg-gradient-to-br from-orange-100 to-amber-100 rounded-lg flex-shrink-0 overflow-hidden">
                {novel.cover ? (
                  <img
                    src={novel.cover}
                    alt={novel.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="flex items-center justify-center h-full text-xl">
                    📖
                  </div>
                )}
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-bold text-sm text-[#f9fafb] mb-1">{novel.title}</h3>
                <div className="space-y-0.5 text-xs text-[#9ca3af]">
                  <div>📚 {chapters.length} 章</div>
                  <div>📝 {formatNumber(novel.total_words || 0)} 字</div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 章节列表 */}
        {chapters.length === 0 ? (
          <Card className="border-[#23272f]">
            <CardContent className="py-12">
              <div className="text-center">
                <FileText size={64} className="mx-auto text-[#6b7280] mb-4" />
                <h3 className="text-sm font-medium mb-2 text-[#f9fafb]">还没有章节</h3>
                <p className="text-xs text-[#9ca3af] mb-4">开始创作你的第一个章节吧</p>
                <Button
                  onClick={() => router.push(`/novels/${novelId}/chapters/new`)}
                  className="bg-gradient-to-r from-orange-400 to-amber-500 hover:from-orange-500 hover:to-amber-600"
                >
                  <Plus size={16} className="mr-2" />
                  创建章节
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-2">
            {chapters.map((chapter) => (
              <Card key={chapter.id} className="border-[#23272f] hover:shadow-md transition-shadow">
                <CardContent className="p-3">
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 bg-orange-500/15 rounded-full flex items-center justify-center flex-shrink-0">
                      <span className="text-sm font-medium text-orange-400">
                        {chapter.chapter_number}
                      </span>
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <h4 className="font-medium text-sm text-[#f9fafb] line-clamp-1">
                          {chapter.title}
                        </h4>
                        <div className="flex gap-1 flex-shrink-0">
                          {!chapter.is_published && (
                            <Badge className="bg-[#23272f] text-[#e5e7eb] text-[10px] px-1.5 py-0.5">
                              草稿
                            </Badge>
                          )}
                          {chapter.is_paid && (
                            <Badge className="bg-orange-500/15 text-orange-300 text-[10px] px-1.5 py-0.5">
                              🔥 {chapter.price}币
                            </Badge>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 text-xs text-[#9ca3af]">
                        <span>📝 {formatNumber(chapter.word_count)} 字</span>
                        <span>•</span>
                        <span>{new Date(chapter.updated_at).toLocaleDateString()}</span>
                      </div>
                      <div className="flex gap-2 mt-2">
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-xs h-7 px-2"
                          onClick={() => router.push(`/novels/${novelId}/chapters/${chapter.id}/edit`)}
                        >
                          <Edit size={12} className="mr-1" />
                          编辑
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="text-xs h-7 px-2 text-red-500 hover:text-red-400 hover:bg-red-500/10"
                          onClick={() => handleDeleteChapter(chapter.id)}
                        >
                          <Trash2 size={12} className="mr-1" />
                          删除
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* 底部导航 */}
      <BottomNavigation />
    </div>
    </ResponsiveLayout>
  );
}

