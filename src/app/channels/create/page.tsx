'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import {
  ChevronLeftIcon,
  ImageIcon,
  XIcon,
  CheckIcon,
  PlusIcon,
} from '@/components/icons';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

const LoadingSpinner = ({ size = 20 }: { size?: number }) => (
  <div
    className="border-2 border-[#2d323c] border-t-gray-900 rounded-full animate-spin"
    style={{ width: size, height: size }}
  />
);

export default function CreateChannelPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [iconUrl, setIconUrl] = useState('');
  const [iconKey, setIconKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/login');
      return;
    }
    setUser(JSON.parse(userStr));
  }, [router]);

  const handleIconUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    if (!file.type.startsWith('image/')) {
      setError('只能上传图片文件');
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setError('图片大小不能超过 2MB');
      return;
    }

    setUploading(true);
    setError('');

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('userId', user.id.toString());

      const response = await fetch('/api/channels/upload-icon', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || '上传失败');
      }

      setIconKey(data.iconKey);
      setIconUrl(data.iconUrl);
    } catch (err: any) {
      console.error('上传失败:', err);
      setError(err.message || '上传图片失败，请重试');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      setError('请输入频道名称');
      return;
    }

    if (name.length > 20) {
      setError('频道名称不能超过20个字符');
      return;
    }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const response = await fetch('/api/channels', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          description: description.trim(),
          iconKey,
          iconUrl,
          userId: user.id,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || '创建频道失败');
      }

      setSuccess('频道创建成功！');
      setTimeout(() => router.push('/channels'), 1500);
    } catch (err: any) {
      console.error('创建频道失败:', err);
      setError(err.message || '创建频道失败，请重试');
    } finally {
      setLoading(false);
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <LoadingSpinner size={32} />
      </div>
    );
  }

  return (
    <ResponsiveLayout user={user} title="创建频道" showRightPanel={false}>
    <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0">
      {/* 顶部导航栏 */}
      <header className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-2xl mx-auto px-4 h-12 flex items-center justify-between">
          <button onClick={() => router.back()} className="text-[#9ca3af] hover:text-[#f9fafb]">
            <ChevronLeftIcon size={20} />
          </button>
          <h1 className="text-base font-semibold text-[#f9fafb]">创建频道</h1>
          <div className="w-5" />
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 py-6">
        {/* 表单 */}
        <form onSubmit={handleSubmit} className="lg-card rounded-2xl p-4 space-y-5">
          {/* 错误/成功消息 */}
          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm">
              {error}
            </div>
          )}
          {success && (
            <div className="p-3 bg-green-500/10 border border-green-500/20 rounded-xl text-green-400 text-sm flex items-center gap-2">
              <CheckIcon size={16} />
              {success}
            </div>
          )}

          {/* 频道图标 */}
          <div>
            <label className="block text-xs font-medium text-[#9ca3af] uppercase mb-2">频道图标</label>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => !uploading && fileInputRef.current?.click()}
                disabled={uploading}
                className={`w-16 h-16 rounded-full bg-[#23272f] flex items-center justify-center overflow-hidden ${uploading ? 'opacity-50' : 'hover:bg-[#2d323c]'}`}
              >
                {iconUrl ? (
                  <img src={iconUrl} alt="" className="w-full h-full object-cover" />
                ) : uploading ? (
                  <LoadingSpinner size={20} />
                ) : (
                  <ImageIcon size={24} className="text-[#6b7280]" />
                )}
              </button>
              <div className="flex-1">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                  className="px-4 py-2 bg-[#23272f] text-[#e5e7eb] text-sm font-medium rounded-lg hover:bg-[#2d323c] disabled:opacity-50"
                >
                  {uploading ? '上传中...' : '上传图标'}
                </button>
                <p className="mt-1 text-xs text-[#6b7280]">支持 JPG、PNG，最大 2MB</p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleIconUpload}
                className="hidden"
              />
            </div>
          </div>

          {/* 频道名称 */}
          <div>
            <label className="block text-xs font-medium text-[#9ca3af] uppercase mb-2">
              频道名称 <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="输入频道名称"
              maxLength={20}
              className="w-full px-4 py-3 lg-input rounded-xl text-sm focus:outline-none focus:border-[#2d323c]"
            />
            <p className="mt-1 text-xs text-[#6b7280] text-right">{name.length}/20</p>
          </div>

          {/* 频道描述 */}
          <div>
            <label className="block text-xs font-medium text-[#9ca3af] uppercase mb-2">频道描述</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="介绍一下你的频道..."
              rows={3}
              maxLength={200}
              className="w-full px-4 py-3 lg-input rounded-xl text-sm focus:outline-none focus:border-[#2d323c] resize-none"
            />
            <p className="mt-1 text-xs text-[#6b7280] text-right">{description.length}/200</p>
          </div>

          {/* 提交按钮 */}
          <button
            type="submit"
            disabled={loading || uploading || !name.trim()}
            className="w-full py-3 bg-gray-900 text-white text-sm font-medium rounded-xl disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <LoadingSpinner size={16} />
                创建中...
              </span>
            ) : (
              '创建频道'
            )}
          </button>
        </form>

        {/* 说明 */}
        <div className="mt-4 lg-soft rounded-2xl p-4">
          <h3 className="text-sm font-semibold text-[#f9fafb] mb-3">创建频道说明</h3>
          <ul className="text-xs text-[#9ca3af] space-y-2">
            <li className="flex items-start gap-2">
              <span className="text-[#6b7280]">•</span>
              <span>创建者自动成为频道管理员</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-[#6b7280]">•</span>
              <span>可以添加其他管理员协助管理频道</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-[#6b7280]">•</span>
              <span>频道排名根据当日发帖量动态调整</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-[#6b7280]">•</span>
              <span>请遵守社区规范，创建合法合规的频道</span>
            </li>
          </ul>
        </div>
      </div>

      <BottomNavigation />
    </div>
    </ResponsiveLayout>
  );
}
