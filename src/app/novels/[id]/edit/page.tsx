'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  ChevronLeftIcon as ChevronLeft,
  SaveIcon as Save,
  BookOpenIcon as BookOpen,
} from '@/components/icons';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

interface Novel {
  id: number;
  title: string;
  cover: string | null;
  description: string;
  category_id: number | null;
  tags: string[];
  novel_status: string;
  is_paid: boolean;
  status: string;
}

export default function NovelEditPage() {
  const router = useRouter();
  const params = useParams();
  const novelId = params.id as string;
  const [user, setUser] = useState<any>(null);
  const [novel, setNovel] = useState<Novel | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    categoryId: '',
    tags: [] as string[],
    novelStatus: 'ongoing',
    isPaid: false
  });
  const [tagInput, setTagInput] = useState('');

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/login');
      return;
    }
    const userData = JSON.parse(userStr);
    setUser(userData);
    fetchNovel(novelId, userData.id);
  }, [router, novelId]);

  const fetchNovel = async (novelId: string, userId: number) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/novels/${novelId}?userId=${userId}`);
      const data = await res.json();
      if (data.success) {
        const novelData = data.novel;
        setNovel(novelData);
        setFormData({
          title: novelData.title,
          description: novelData.description,
          categoryId: novelData.category_id?.toString() || '',
          tags: Array.isArray(novelData.tags) ? novelData.tags : [],
          novelStatus: novelData.novel_status || 'ongoing',
          isPaid: novelData.is_paid || false
        });
      }
    } catch (error) {
      console.error('获取小说信息失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!user) return;

    if (!formData.title.trim()) {
      alert('请输入小说标题');
      return;
    }
    if (!formData.description.trim()) {
      alert('请输入小说简介');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/novels/${novelId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          title: formData.title.trim(),
          description: formData.description.trim(),
          categoryId: formData.categoryId,
          tags: formData.tags,
          novelStatus: formData.novelStatus,
          isPaid: formData.isPaid
        })
      });

      const data = await res.json();
      if (data.success) {
        alert('保存成功，等待审核');
        router.push(`/novels/${novelId}`);
      } else {
        alert(data.error || '保存失败');
      }
    } catch (error) {
      console.error('保存失败:', error);
      alert('保存失败');
    } finally {
      setSaving(false);
    }
  };

  const handleAddTag = () => {
    if (tagInput.trim() && !formData.tags.includes(tagInput.trim())) {
      setFormData({
        ...formData,
        tags: [...formData.tags, tagInput.trim()]
      });
      setTagInput('');
    }
  };

  const handleRemoveTag = (tag: string) => {
    setFormData({
      ...formData,
      tags: formData.tags.filter(t => t !== tag)
    });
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

  const isPublished = novel.status === 'published';

  return (
    <ResponsiveLayout user={user} title="编辑小说" showRightPanel={false}>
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
              {isPublished ? '编辑小说信息' : '编辑并重新提交'}
            </h1>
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
        {!isPublished && (
          <Card className="border-orange-500/20 bg-orange-500/10 mb-4">
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <BookOpen size={20} className="text-orange-500 mt-0.5" />
                <div>
                  <p className="text-sm font-medium text-orange-200 mb-1">
                    待审核状态
                  </p>
                  <p className="text-xs text-orange-300">
                    修改后需要重新提交审核，审核通过后才能发布。
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* 编辑表单 */}
        <Card className="border-[#23272f]">
          <CardContent className="p-4 space-y-4">
            {/* 标题 */}
            <div>
              <Label htmlFor="title">
                小说标题 <span className="text-red-500">*</span>
              </Label>
              <Input
                id="title"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                placeholder="请输入小说标题"
                className="mt-1"
              />
            </div>

            {/* 简介 */}
            <div>
              <Label htmlFor="description">
                作品简介 <span className="text-red-500">*</span>
              </Label>
              <Textarea
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="请输入小说简介"
                rows={5}
                className="mt-1"
              />
            </div>

            {/* 分类 */}
            <div>
              <Label htmlFor="category">分类</Label>
              <Select value={formData.categoryId} onValueChange={(value) => setFormData({ ...formData, categoryId: value })}>
                <SelectTrigger id="category">
                  <SelectValue placeholder="选择分类" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1">⚔️ 玄幻</SelectItem>
                  <SelectItem value="2">🏙️ 都市</SelectItem>
                  <SelectItem value="3">🚀 科幻</SelectItem>
                  <SelectItem value="4">📜 历史</SelectItem>
                  <SelectItem value="5">🥋 武侠</SelectItem>
                  <SelectItem value="6">💕 言情</SelectItem>
                  <SelectItem value="7">☯️ 仙侠</SelectItem>
                  <SelectItem value="8">🎮 游戏</SelectItem>
                  <SelectItem value="9">🔍 悬疑</SelectItem>
                  <SelectItem value="10">📖 其他</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* 标签 */}
            <div>
              <Label htmlFor="tags">标签</Label>
              <div className="flex gap-2 mb-2 mt-1">
                <Input
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  placeholder="输入标签后按回车添加"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddTag();
                    }
                  }}
                />
                <Button onClick={handleAddTag} variant="outline">添加</Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {formData.tags.map((tag, index) => (
                  <Badge key={index} variant="secondary" className="cursor-pointer" onClick={() => handleRemoveTag(tag)}>
                    {tag} ×
                  </Badge>
                ))}
              </div>
            </div>

            {/* 状态 */}
            <div>
              <Label htmlFor="status">状态</Label>
              <Select value={formData.novelStatus} onValueChange={(value) => setFormData({ ...formData, novelStatus: value })}>
                <SelectTrigger id="status">
                  <SelectValue placeholder="选择状态" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ongoing">连载中</SelectItem>
                  <SelectItem value="completed">已完结</SelectItem>
                  <SelectItem value="paused">暂停</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* 付费设置 */}
            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id="isPaid"
                checked={formData.isPaid}
                onChange={(e) => setFormData({ ...formData, isPaid: e.target.checked })}
                className="rounded"
              />
              <Label htmlFor="isPaid" className="cursor-pointer">付费小说</Label>
            </div>

            {isPublished && (
              <div className="bg-orange-500/10 border border-orange-500/20 p-3 rounded-lg">
                <p className="text-xs text-orange-300">
                  ⚠️ 注意：已发布的小说修改后，部分功能可能受到限制，建议谨慎修改。
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 操作按钮 */}
        <div className="flex gap-2 mt-4">
          <Button
            variant="outline"
            className="flex-1"
            onClick={() => router.back()}
          >
            取消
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
