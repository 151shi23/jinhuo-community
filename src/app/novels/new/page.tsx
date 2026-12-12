'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import {
  ChevronLeftIcon,
  CheckIcon,
  AlertIcon,
  XIcon,
  PenToolIcon,
  BookOpenIcon,
  TagIcon,
  ClockIcon,
  LockIcon,
} from '@/components/icons';

interface Message {
  type: 'success' | 'error';
  text: string;
}

const CATEGORIES = [
  { value: '1', label: '玄幻' },
  { value: '2', label: '都市' },
  { value: '3', label: '科幻' },
  { value: '4', label: '历史' },
  { value: '5', label: '武侠' },
  { value: '6', label: '言情' },
  { value: '7', label: '仙侠' },
  { value: '8', label: '游戏' },
  { value: '9', label: '悬疑' },
  { value: '10', label: '其他' },
];

const STATUS_OPTIONS = [
  { value: 'ongoing', label: '连载中', desc: '持续更新' },
  { value: 'completed', label: '已完结', desc: '全书完结' },
  { value: 'paused', label: '暂停', desc: '暂时停更' },
];

export default function CreateNovelPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<Message | null>(null);
  const [tagInput, setTagInput] = useState('');

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    categoryId: '1',
    novelStatus: 'ongoing',
    tags: [] as string[],
    isPaid: false,
  });

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/login');
      return;
    }
    setUser(JSON.parse(userStr));
  }, [router]);

  const showMessage = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 3000);
  };

  const handleCreateNovel = async () => {
    if (!formData.title.trim()) {
      showMessage('error', '请输入小说标题');
      return;
    }
    if (!formData.description.trim()) {
      showMessage('error', '请输入小说简介');
      return;
    }
    if (!user) {
      showMessage('error', '请先登录');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/novels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...formData,
          categoryId: parseInt(formData.categoryId),
          userId: user.id,
        }),
      });
      const data = await response.json();
      if (data.success) {
        showMessage('success', '创建成功，等待审核');
        setTimeout(() => router.push('/novels/manage'), 1500);
      } else {
        showMessage('error', data.error || '创建失败');
      }
    } catch (error) {
      console.error('创建小说失败:', error);
      showMessage('error', '创建失败');
    } finally {
      setLoading(false);
    }
  };

  const handleAddTag = () => {
    if (tagInput.trim() && !formData.tags.includes(tagInput.trim())) {
      setFormData({ ...formData, tags: [...formData.tags, tagInput.trim()] });
      setTagInput('');
    }
  };

  const handleRemoveTag = (tag: string) => {
    setFormData({ ...formData, tags: formData.tags.filter(t => t !== tag) });
  };

  return (
    <ResponsiveLayout user={user} title="创建小说" showRightPanel={false}>
    <div className="min-h-screen bg-[#0f1117]">
      {/* Header */}
      <header className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-2xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <button
              onClick={() => router.back()}
              className="flex items-center gap-1 text-[#9ca3af] hover:text-[#f9fafb] transition-colors"
            >
              <ChevronLeftIcon size={18} />
              <span className="text-sm">返回</span>
            </button>
            <h1 className="text-base font-bold text-[#f9fafb]">创建小说</h1>
            <div className="w-16" />
          </div>
        </div>
      </header>

      {/* Message */}
      {message && (
        <div className={`px-4 py-3 border-b ${
          message.type === 'success'
            ? 'bg-green-500/10 border-green-500/20 text-green-300'
            : 'bg-red-500/10 border-red-500/20 text-red-300'
        }`}>
          <div className="max-w-2xl mx-auto flex items-center gap-3">
            {message.type === 'success' ? <CheckIcon size={16} /> : <AlertIcon size={16} />}
            <span className="text-sm">{message.text}</span>
            <button onClick={() => setMessage(null)} className="ml-auto text-current">
              <XIcon size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Form */}
      <div className="max-w-2xl mx-auto px-4 pt-4 pb-8">
        <div className="space-y-5">
          {/* Title */}
          <div className="lg-card rounded-xl p-4">
            <label className="flex items-center gap-2 text-sm font-bold text-[#f9fafb] mb-3">
              <PenToolIcon size={14} className="text-[#9ca3af]" />
              小说标题
              <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              placeholder="请输入小说标题"
              className="w-full px-4 py-3 lg-input rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-gray-900/10 focus:border-[#2d323c] transition-all"
            />
          </div>

          {/* Description */}
          <div className="lg-card rounded-xl p-4">
            <label className="flex items-center gap-2 text-sm font-bold text-[#f9fafb] mb-3">
              <BookOpenIcon size={14} className="text-[#9ca3af]" />
              作品简介
              <span className="text-red-500">*</span>
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="请输入小说简介，让读者了解你的故事..."
              rows={5}
              className="w-full px-4 py-3 lg-input rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-gray-900/10 focus:border-[#2d323c] resize-none transition-all"
            />
            <div className="mt-2 text-right text-xs text-[#6b7280]">
              {formData.description.length} 字
            </div>
          </div>

          {/* Category */}
          <div className="lg-card rounded-xl p-4">
            <label className="flex items-center gap-2 text-sm font-bold text-[#f9fafb] mb-3">
              <TagIcon size={14} className="text-[#9ca3af]" />
              分类
            </label>
            <div className="grid grid-cols-5 gap-2">
              {CATEGORIES.map((category) => (
                <button
                  key={category.value}
                  onClick={() => setFormData({ ...formData, categoryId: category.value })}
                  className={`py-2.5 border rounded-lg text-xs font-medium transition-all ${
                    formData.categoryId === category.value
                      ? 'border-gray-900 bg-gray-900 text-white'
                      : 'border-[#2d323c] text-[#9ca3af] hover:border-[#2d323c] hover:bg-[#0f1117]'
                  }`}
                >
                  {category.label}
                </button>
              ))}
            </div>
          </div>

          {/* Status */}
          <div className="lg-card rounded-xl p-4">
            <label className="flex items-center gap-2 text-sm font-bold text-[#f9fafb] mb-3">
              <ClockIcon size={14} className="text-[#9ca3af]" />
              状态
            </label>
            <div className="grid grid-cols-3 gap-2">
              {STATUS_OPTIONS.map((status) => (
                <button
                  key={status.value}
                  onClick={() => setFormData({ ...formData, novelStatus: status.value })}
                  className={`p-3 border rounded-lg text-center transition-all ${
                    formData.novelStatus === status.value
                      ? 'border-gray-900 bg-gray-900 text-white'
                      : 'border-[#2d323c] hover:border-[#2d323c]'
                  }`}
                >
                  <div className={`text-sm font-medium ${formData.novelStatus === status.value ? 'text-white' : 'text-[#f9fafb]'}`}>
                    {status.label}
                  </div>
                  <div className={`text-[11px] mt-0.5 ${formData.novelStatus === status.value ? 'text-[#6b7280]' : 'text-[#6b7280]'}`}>
                    {status.desc}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Tags */}
          <div className="lg-card rounded-xl p-4">
            <label className="flex items-center gap-2 text-sm font-bold text-[#f9fafb] mb-3">
              <TagIcon size={14} className="text-[#9ca3af]" />
              标签
            </label>
            <div className="flex gap-2 mb-3">
              <input
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddTag())}
                placeholder="输入标签后按回车"
                className="flex-1 px-4 py-2.5 lg-input rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-gray-900/10 focus:border-[#2d323c] transition-all"
              />
              <button
                onClick={handleAddTag}
                className="px-5 py-2.5 bg-gray-900 text-white rounded-lg text-sm font-medium hover:bg-gray-800 transition-colors"
              >
                添加
              </button>
            </div>
            {formData.tags.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {formData.tags.map((tag) => (
                  <div
                    key={tag}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#23272f] rounded-full text-xs font-medium text-[#e5e7eb]"
                  >
                    <span>{tag}</span>
                    <button
                      onClick={() => handleRemoveTag(tag)}
                      className="text-[#6b7280] hover:text-[#9ca3af] transition-colors"
                    >
                      <XIcon size={12} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Paid Option */}
          <div className="lg-card rounded-xl p-4">
            <button
              onClick={() => setFormData({ ...formData, isPaid: !formData.isPaid })}
              className="flex items-center gap-3 w-full"
            >
              <div className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-all ${
                formData.isPaid
                  ? 'border-gray-900 bg-gray-900'
                  : 'border-[#2d323c]'
              }`}>
                {formData.isPaid && <CheckIcon size={12} className="text-white" />}
              </div>
              <div className="flex items-center gap-2">
                <LockIcon size={14} className="text-[#9ca3af]" />
                <span className="text-sm font-medium text-[#f9fafb]">付费小说</span>
              </div>
            </button>
            <p className="text-xs text-[#6b7280] mt-2 ml-8">
              开启后可设置付费章节，读者需要付费阅读
            </p>
          </div>

          {/* Tips */}
          <div className="lg-soft rounded-xl p-4">
            <div className="flex gap-3">
              <AlertIcon size={16} className="text-[#9ca3af] flex-shrink-0 mt-0.5" />
              <div className="text-xs text-[#9ca3af]">
                <p className="font-medium mb-1">温馨提示</p>
                <ul className="space-y-1 text-[#9ca3af]">
                  <li>- 小说创建后需要管理员审核通过才能发布</li>
                  <li>- 请确保标题和简介符合社区规范</li>
                  <li>- 付费小说需要设置付费章节</li>
                </ul>
              </div>
            </div>
          </div>

          {/* Submit */}
          <button
            onClick={handleCreateNovel}
            disabled={loading}
            className={`w-full py-4 rounded-xl text-sm font-bold transition-all ${
              loading
                ? 'bg-[#2d323c] text-[#6b7280] cursor-not-allowed'
                : 'bg-gray-900 text-white hover:bg-gray-800 active:scale-[0.98]'
            }`}
          >
            {loading ? (
              <div className="flex items-center justify-center gap-2">
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                <span>创建中...</span>
              </div>
            ) : (
              '创建并提交审核'
            )}
          </button>
        </div>
      </div>
    </div>
    </ResponsiveLayout>
  );
}
