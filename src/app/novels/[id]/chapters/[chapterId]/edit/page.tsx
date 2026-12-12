'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  ChevronLeftIcon as ChevronLeft,
  SaveIcon as Save,
  EyeIcon as Eye,
  LockIcon as Lock,
  FlameIcon as Flame,
} from '@/components/icons';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

export default function ChapterEditPage() {
  const router = useRouter();
  const params = useParams();
  const novelId = params.id as string;
  const chapterId = params.chapterId as string;
  const [user, setUser] = useState<any>(null);
  const [novel, setNovel] = useState<any>(null);
  const [chapter, setChapter] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    title: '',
    content: '',
    isPaid: false,
    price: 10,
    isPublished: false
  });

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/login');
      return;
    }
    const userData = JSON.parse(userStr);
    setUser(userData);
    fetchChapterData(novelId, chapterId, userData.id);
  }, [router, novelId, chapterId]);

  const fetchChapterData = async (novelId: string, chapterId: string, userId: number) => {
    setLoading(true);
    try {
      // 获取小说信息
      const novelRes = await fetch(`/api/novels/${novelId}?userId=${userId}`);
      const novelData = await novelRes.json();
      if (novelData.success) {
        setNovel(novelData.novel);
      }

      // 获取章节信息
      const chapterRes = await fetch(`/api/novels/${novelId}/chapters/${chapterId}?userId=${userId}`);
      const chapterData = await chapterRes.json();
      if (chapterData.success) {
        setChapter(chapterData.chapter);
        setFormData({
          title: chapterData.chapter.title,
          content: chapterData.chapter.content,
          isPaid: chapterData.chapter.is_paid,
          price: chapterData.chapter.price || 10,
          isPublished: chapterData.chapter.is_published
        });
      }
    } catch (error) {
      console.error('获取数据失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!user) return;

    if (!formData.title.trim()) {
      alert('请输入章节标题');
      return;
    }
    if (!formData.content.trim()) {
      alert('请输入章节内容');
      return;
    }
    if (formData.isPaid && (!formData.price || formData.price <= 0)) {
      alert('请输入有效的价格');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/novels/${novelId}/chapters/${chapterId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          title: formData.title.trim(),
          content: formData.content.trim(),
          isFree: !formData.isPaid,
          price: formData.isPaid ? formData.price : 0,
          isPublished: formData.isPublished
        })
      });

      const data = await res.json();
      if (data.success) {
        alert('章节更新成功');
        router.push(`/novels/${novelId}/chapters`);
      } else {
        alert(data.error || '更新失败');
      }
    } catch (error) {
      console.error('更新章节失败:', error);
      alert('更新失败');
    } finally {
      setSaving(false);
    }
  };

  const handlePreview = () => {
    if (!formData.title.trim() || !formData.content.trim()) {
      alert('请先填写标题和内容');
      return;
    }
    alert('预览功能开发中');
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

  if (!novel || !chapter) {
    return (
      <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0">
        <div className="max-w-2xl mx-auto px-4 py-12 text-center">
          <p className="text-[#9ca3af]">章节不存在或无权访问</p>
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
    <ResponsiveLayout user={user} title="编辑章节" showRightPanel={false}>
    <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0">
      {/* 顶部导航 */}
      <header className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-2xl mx-auto px-4 py-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => router.back()}
              className="p-2 hover:bg-[#23272f] rounded-full transition-colors"
            >
              <ChevronLeft size={20} />
            </button>
            <h1 className="text-lg font-bold text-[#f9fafb] flex-1 truncate">
              编辑章节 - {chapter.title}
            </h1>
            <Button
              size="sm"
              variant="outline"
              onClick={handlePreview}
              disabled={saving}
            >
              <Eye size={16} className="mr-2" />
              预览
            </Button>
            <Button
              size="sm"
              onClick={handleSave}
              disabled={saving}
              className="bg-gradient-to-r from-orange-400 to-amber-500 hover:from-orange-500 hover:to-amber-600"
            >
              <Save size={16} className="mr-2" />
              {saving ? '保存中...' : '保存'}
            </Button>
          </div>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 py-4">
        {/* 提示卡片 */}
        {novel.status !== 'published' && (
          <Card className="border-orange-500/20 bg-orange-500/10 mb-4">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <Lock size={20} className="text-orange-500 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-orange-200 mb-1">
                    小说未发布
                  </p>
                  <p className="text-xs text-orange-300">
                    当前小说尚未通过审核，只能保存草稿章节。审核通过后才能发布章节。
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* 编辑表单 */}
        <Card className="border-[#23272f]">
          <CardContent className="p-4 space-y-4">
            {/* 章节号 */}
            <div className="lg-soft p-3 rounded-lg">
              <div className="flex justify-between text-sm">
                <span className="text-[#9ca3af]">章节编号</span>
                <span className="font-medium text-[#f9fafb]">第 {chapter.chapter_number} 章</span>
              </div>
            </div>

            {/* 标题 */}
            <div>
              <Label htmlFor="title">
                章节标题 <span className="text-red-500">*</span>
              </Label>
              <Input
                id="title"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="请输入章节标题"
                className="mt-1"
              />
            </div>

            {/* 内容 */}
            <div>
              <Label htmlFor="content">
                章节内容 <span className="text-red-500">*</span>
              </Label>
              <Textarea
                id="content"
                value={formData.content}
                onChange={(e) => setFormData({ ...formData, content: e.target.value })}
                placeholder="请输入章节内容"
                rows={20}
                className="mt-1 resize-none"
              />
              <div className="flex justify-between mt-1">
                <span className="text-xs text-[#9ca3af]">
                  当前字数: {formData.content.length}
                </span>
                <span className="text-xs text-[#9ca3af]">
                  原始字数: {chapter.word_count}
                </span>
              </div>
            </div>

            {/* 付费设置 */}
            <div className="border-t pt-4">
              <div className="flex items-center space-x-2 mb-3">
                <input
                  type="checkbox"
                  id="isPaid"
                  checked={formData.isPaid}
                  onChange={(e) => setFormData({ ...formData, isPaid: e.target.checked })}
                  className="rounded"
                />
                <Label htmlFor="isPaid" className="cursor-pointer">
                  付费章节
                </Label>
                <Flame size={16} className="text-orange-500" />
              </div>

              {formData.isPaid && (
                <div>
                  <Label htmlFor="price">
                    价格 (🔥币) <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="price"
                    type="number"
                    min="1"
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: parseInt(e.target.value) || 0 })}
                    placeholder="请输入价格"
                    className="mt-1"
                  />
                  <p className="text-xs text-[#9ca3af] mt-1">
                    💡 提示：读者需要支付 🔥币 才能阅读此章节，收取 15% 手续费
                  </p>
                </div>
              )}
            </div>

            {/* 发布设置 */}
            <div className="border-t pt-4">
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="isPublished"
                  checked={formData.isPublished}
                  onChange={(e) => setFormData({ ...formData, isPublished: e.target.checked })}
                  disabled={novel.status !== 'published'}
                  className="rounded"
                />
                <Label htmlFor="isPublished" className="cursor-pointer">
                  立即发布
                </Label>
              </div>
              {novel.status !== 'published' && (
                <p className="text-xs text-orange-400 mt-1">
                  ⚠️ 小说尚未通过审核，无法发布章节
                </p>
              )}
            </div>

            {/* 字数统计 */}
            <div className="lg-soft p-3 rounded-lg">
              <div className="flex justify-between text-sm">
                <span className="text-[#9ca3af]">原始字数</span>
                <span className="font-medium text-[#f9fafb]">{chapter.word_count} 字</span>
              </div>
              <div className="flex justify-between text-sm mt-1">
                <span className="text-[#9ca3af]">当前字数</span>
                <span className="font-medium text-[#f9fafb]">{formData.content.length} 字</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 操作按钮 */}
        <div className="flex gap-2 mt-4">
          <Button
            variant="outline"
            className="flex-1"
            onClick={() => router.back()}
            disabled={saving}
          >
            取消
          </Button>
          <Button
            variant="outline"
            className="flex-1"
            onClick={handlePreview}
            disabled={saving}
          >
            <Eye size={16} className="mr-2" />
            预览
          </Button>
          <Button
            className="flex-1 bg-gradient-to-r from-orange-400 to-amber-500 hover:from-orange-500 hover:to-amber-600"
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? '保存中...' : '保存修改'}
          </Button>
        </div>
      </div>

      {/* 底部导航 */}
      <BottomNavigation />
    </div>
    </ResponsiveLayout>
  );
}
