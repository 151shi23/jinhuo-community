'use client';

import { useEffect, useState, useMemo } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { BackIcon, LoadingIcon } from '@/components/ui-icons';
import { LinkIcon } from '@/components/icons';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

// 从内容中提取URL的函数
function extractUrls(text: string): string[] {
  const urlPattern = /(https?:\/\/[^\s]+)/g;
  const matches = text.match(urlPattern) || [];
  // 去重
  return [...new Set(matches)];
}

interface LinkSetting {
  url: string;
  enabled: boolean;
}

export default function EditPostPage() {
  const router = useRouter();
  const params = useParams();
  const postId = params.id as string;
  
  const [user, setUser] = useState<any>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('1');
  const [isPublishing, setIsPublishing] = useState(false);
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [existingImageKey, setExistingImageKey] = useState<string | null>(null);
  const [existingImages, setExistingImages] = useState<any[]>([]); // 原有的多张图片
  const [imagesToDelete, setImagesToDelete] = useState<number[]>([]); // 要删除的图片ID列表
  const [isUploading, setIsUploading] = useState(false);
  const [imageKey, setImageKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAuthor, setIsAuthor] = useState(false);
  const [linkSettings, setLinkSettings] = useState<LinkSetting[]>([]);
  const [customConfig, setCustomConfig] = useState('');
  const [jsonError, setJsonError] = useState<string | null>(null);
  const [newImages, setNewImages] = useState<File[]>([]); // 新上传的图片

  // 从内容中提取URL并更新链接设置
  const detectedUrls = useMemo(() => extractUrls(content), [content]);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/login');
      return;
    }
    setUser(JSON.parse(userStr));
  }, [router]);

  useEffect(() => {
    if (user) {
      loadPost();
    }
  }, [user, postId]);

  // 当检测到新URL时，自动添加到链接设置中（默认启用）
  useEffect(() => {
    setLinkSettings(prev => {
      const existingUrls = new Set(prev.map(s => s.url));
      const newUrls = detectedUrls.filter(url => !existingUrls.has(url));
      
      const newSettings = newUrls.map(url => ({ url, enabled: true }));
      return [...prev, ...newSettings];
    });
  }, [detectedUrls]);

  const loadPost = async () => {
    try {
      const response = await fetch(`/api/posts/${postId}`);
      const data = await response.json();
      if (data.success) {
        const post = data.post;
        setTitle(post.title);
        setContent(post.content);
        setExistingImageKey(post.image || null);
        setIsAuthor(post.userId === user.id);
        setCustomConfig(post.customConfig || '');
        
        // 加载原有的多张图片
        if (post.images && post.images.length > 0) {
          setExistingImages(post.images);
        }

        // 加载链接设置
        if (post.linkSettings) {
          const settings = Object.entries(post.linkSettings).map(([url, enabled]) => ({
            url,
            enabled: enabled !== false  // 默认为true
          }));
          setLinkSettings(settings);
        }
      } else {
        alert(data.error || '加载帖子失败');
        router.back();
      }
    } catch (error) {
      console.error('加载帖子失败:', error);
      alert('加载帖子失败');
      router.back();
    } finally {
      setLoading(false);
    }
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    
    // 验证文件类型
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    const maxSize = 5 * 1024 * 1024; // 5MB

    const validFiles = files.filter(file => {
      if (!allowedTypes.includes(file.type)) {
        alert(`文件 ${file.name} 格式不支持`);
        return false;
      }
      if (file.size > maxSize) {
        alert(`文件 ${file.name} 大小超过 5MB`);
        return false;
      }
      return true;
    });

    setNewImages([...newImages, ...validFiles]);

    // 创建预览
    validFiles.forEach(file => {
      const reader = new FileReader();
      reader.onloadend = () => {
        // 将预览添加到imagePreview数组或使用不同的状态
      };
      reader.readAsDataURL(file);
    });
  };

  const handleRemoveImage = () => {
    setSelectedImage(null);
    setImagePreview(null);
    setImageKey(null);
  };

  const handleRemoveExistingImage = (imageId: number) => {
    setImagesToDelete([...imagesToDelete, imageId]);
    setExistingImages(existingImages.filter(img => img.id !== imageId));
  };

  const handleRemoveNewImage = (index: number) => {
    setNewImages(newImages.filter((_, i) => i !== index));
  };

  const uploadImage = async (file: File): Promise<string | null> => {
    const formData = new FormData();
    formData.append('userId', user.id);
    formData.append('files', file);

    try {
      const response = await fetch('/api/posts/images', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const data = await response.json();
        alert(data.error || '图片上传失败');
        return null;
      }

      const data = await response.json();
      return data.images[0].imageKey;
    } catch (error) {
      alert('图片上传失败，请重试');
      return null;
    }
  };

  const uploadMultipleImages = async (files: File[]): Promise<string[]> => {
    const formData = new FormData();
    formData.append('userId', user.id);
    formData.append('postId', postId); // 传递帖子ID
    files.forEach(file => {
      formData.append('files', file);
    });

    try {
      const response = await fetch('/api/posts/images', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const data = await response.json();
        alert(data.error || '图片上传失败');
        return [];
      }

      const data = await response.json();
      return data.images.map((img: any) => img.imageKey);
    } catch (error) {
      alert('图片上传失败，请重试');
      return [];
    }
  };

  const toggleLinkSetting = (url: string) => {
    setLinkSettings(prev =>
      prev.map(setting =>
        setting.url === url ? { ...setting, enabled: !setting.enabled } : setting
      )
    );
  };

  const handleUpdate = async () => {
    if (!title.trim() || !content.trim()) {
      alert('请填写标题和内容');
      return;
    }

    // 验证JSON格式
    if (customConfig.trim()) {
      try {
        JSON.parse(customConfig.trim());
        setJsonError(null);
      } catch (error) {
        setJsonError('JSON格式不正确，请检查语法');
        alert('自定义配置的JSON格式不正确');
        return;
      }
    }

    setIsPublishing(true);

    // 如果有新图片，先上传
    let uploadedImageKeys: string[] = [];
    if (newImages.length > 0) {
      setIsUploading(true);
      try {
        uploadedImageKeys = await uploadMultipleImages(newImages);
        if (uploadedImageKeys.length === 0) {
          setIsPublishing(false);
          setIsUploading(false);
          return;
        }
      } catch (error) {
        setIsPublishing(false);
        setIsUploading(false);
        return;
      }
    }

    setIsUploading(false);

    try {
      // 将链接设置转换为对象
      const linkSettingsObj: Record<string, boolean> = {};
      linkSettings.forEach(setting => {
        linkSettingsObj[setting.url] = setting.enabled;
      });

      // 将上传的图片key转换为API期望的格式
      const newImages = uploadedImageKeys.map((imageKey, index) => ({
        imageKey: imageKey
      }));

      const response = await fetch(`/api/posts/${postId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'edit',
          userId: user.id,
          title: title.trim(),
          content: content.trim(),
          categoryId: parseInt(category),
          imageKey: imageKey,
          linkSettings: linkSettingsObj,
          customConfig: customConfig.trim() || null,
          existingImages: existingImages.map(img => ({ id: img.id, imageKey: img.imageKey })),
          newImages: newImages, // 修改为API期望的格式
          imagesToDelete: imagesToDelete, // 修改为API期望的字段名
        }),
      });

      const data = await response.json();
      if (data.success) {
        alert('帖子更新成功！');
        router.push(`/posts/${postId}`);
      } else {
        alert(data.error || '更新失败');
      }
    } catch (error) {
      alert('更新失败，请重试');
    } finally {
      setIsPublishing(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <LoadingIcon className="w-12 h-12 text-amber-500 animate-spin" />
      </div>
    );
  }

  if (!isAuthor) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <div className="text-center">
          <p className="text-[#9ca3af] mb-4">您没有权限编辑此帖子</p>
          <button
            onClick={() => router.back()}
            className="px-4 py-2 bg-[#23272f] text-[#e5e7eb] rounded-lg hover:bg-[#2d323c] transition-colors"
          >
            返回
          </button>
        </div>
      </div>
    );
  }

  return (
    <ResponsiveLayout user={user} title="编辑帖子" showRightPanel={false}>
    <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0">
      {/* 顶部导航栏 */}
      <div className="lg-topbar sticky top-0 z-40">
        <div className="max-w-2xl mx-auto px-4 py-4 flex items-center justify-between">
          <button
            onClick={() => router.back()}
            className="flex items-center gap-1 text-[#9ca3af] hover:text-[#f9fafb] transition-colors"
          >
            <BackIcon className="w-5 h-5" />
            <span className="text-sm">返回</span>
          </button>
          <h1 className="text-lg font-semibold text-[#f9fafb]">编辑帖子</h1>
          <button
            onClick={handleUpdate}
            disabled={isPublishing || isUploading}
            className="px-4 py-2 bg-amber-500 text-[#0f1117] text-sm font-medium rounded-lg hover:bg-amber-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isPublishing ? '更新中...' : '保存'}
          </button>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-6 space-y-4">
        {/* 基本信息卡片 */}
        <div className="lg-card rounded-xl p-5 space-y-5">
          <h2 className="text-sm font-medium text-[#9ca3af] uppercase tracking-wider">基本信息</h2>
          
          {/* 标题输入 */}
          <div>
            <label className="block text-sm font-medium text-[#e5e7eb] mb-2">
              标题 <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="请输入帖子标题"
              className="w-full px-4 py-3 lg-input rounded-lg focus:outline-none focus:border-amber-500/50 focus:ring-1 focus:ring-amber-500/30 text-sm text-[#f9fafb] placeholder:text-[#6b7280] transition-colors"
              maxLength={200}
            />
            <div className="text-right mt-1">
              <span className="text-xs text-[#6b7280]">{title.length}/200</span>
            </div>
          </div>

          {/* 分类选择 */}
          <div>
            <label className="block text-sm font-medium text-[#e5e7eb] mb-2">
              分类
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-4 py-3 lg-input rounded-lg focus:outline-none focus:border-amber-500/50 focus:ring-1 focus:ring-amber-500/30 text-sm text-[#f9fafb] transition-colors"
            >
              <option value="1">模组交流</option>
              <option value="2">技术交流</option>
              <option value="3">资源分享</option>
              <option value="4">闲聊</option>
              <option value="5">杂谈</option>
              <option value="6">剪辑交流</option>
              <option value="7">3D建模</option>
              <option value="8">建筑交流</option>
              <option value="9">指令交流</option>
              <option value="10">求助</option>
            </select>
          </div>
        </div>

        {/* 内容编辑卡片 */}
        <div className="lg-card rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-medium text-[#9ca3af] uppercase tracking-wider">内容编辑</h2>
          
          {/* 内容输入 */}
          <div>
            <label className="block text-sm font-medium text-[#e5e7eb] mb-2">
              正文 <span className="text-red-400">*</span>
            </label>
            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="请输入帖子内容，支持粘贴链接..."
              className="w-full min-h-[300px] px-4 py-3 lg-input rounded-lg focus:outline-none focus:border-amber-500/50 focus:ring-1 focus:ring-amber-500/30 resize-none text-sm text-[#f9fafb] placeholder:text-[#6b7280] leading-relaxed transition-colors"
              maxLength={50000}
            />
            <div className="text-right mt-1">
              <span className="text-xs text-[#6b7280]">{content.length}/50000</span>
            </div>
          </div>
        </div>

          {/* 链接识别设置 */}
          {linkSettings.length > 0 && (
            <div className="lg-card rounded-xl p-5">
              <div className="flex items-center gap-2 mb-3">
                <LinkIcon size={18} className="text-amber-500" />
                <h3 className="text-sm font-semibold text-[#f9fafb]">
                  链接识别设置
                </h3>
                <span className="text-[10px] bg-amber-500/20 text-amber-400 px-2 py-0.5 rounded-full">
                  {linkSettings.length} 个链接
                </span>
              </div>
              
              <div className="space-y-2">
                {linkSettings.map((setting, index) => (
                  <div
                    key={`${setting.url}-${index}`}
                    className="flex items-center justify-between lg-soft rounded-lg p-3 border border-[#23272f]"
                  >
                    <div className="flex-1 min-w-0 mr-3">
                      <p className="text-xs font-medium text-[#e5e7eb] truncate" title={setting.url}>
                        {setting.url}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleLinkSetting(setting.url)}
                      className={`relative w-11 h-6 rounded-full transition-all duration-200 ease-in-out flex-shrink-0 ${
                        setting.enabled ? 'bg-amber-500' : 'bg-[#2d323c]'
                      }`}
                    >
                      <span
                        className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow-sm transition-all duration-200 ease-in-out ${
                          setting.enabled ? 'left-6' : 'left-1'
                        }`}
                      />
                    </button>
                  </div>
                ))}
              </div>
              
              <p className="text-[10px] text-[#6b7280] mt-3">
                开启后将自动生成链接预览卡片，关闭则只显示纯文本链接
              </p>
            </div>
          )}

        {/* 高级设置卡片 */}
        <div className="lg-card rounded-xl p-5 space-y-5">
          <h2 className="text-sm font-medium text-[#9ca3af] uppercase tracking-wider">高级设置</h2>
          
          {/* 自定义配置 */}
          <div>
            <label className="block text-sm font-medium text-[#e5e7eb] mb-2">
              自定义配置（JSON格式，可选）
            </label>
            <textarea
              value={customConfig}
              onChange={(e) => {
                setCustomConfig(e.target.value);
                if (e.target.value.trim()) {
                  try {
                    JSON.parse(e.target.value.trim());
                    setJsonError(null);
                  } catch (error) {
                    setJsonError('JSON格式不正确');
                  }
                } else {
                  setJsonError(null);
                }
              }}
              placeholder='{"buttonText": "访问资源", "buttonUrl": "https://example.com"}'
              rows={4}
              className="w-full px-4 py-3 lg-input rounded-lg focus:outline-none focus:border-amber-500/50 focus:ring-1 focus:ring-amber-500/30 resize-none font-mono text-sm text-[#e5e7eb] placeholder:text-[#6b7280] transition-colors"
            />
            {jsonError && (
              <p className="text-red-400 text-xs mt-2">{jsonError}</p>
            )}
            <p className="text-[10px] text-[#6b7280] mt-2">
              输入JSON格式的配置，用于自定义帖子详情页的界面元素
            </p>
          </div>
        </div>

        {/* 图片管理卡片 */}
        <div className="lg-card rounded-xl p-5 space-y-4">
          <h2 className="text-sm font-medium text-[#9ca3af] uppercase tracking-wider">图片管理</h2>
            
            {/* 显示原有图片 */}
            {existingImages.length > 0 && (
              <div className="mb-4">
                <p className="text-xs text-[#9ca3af] mb-2">原有图片（点击×删除）：</p>
                <div className="grid grid-cols-2 gap-2">
                  {existingImages.map((img) => (
                    <div key={img.id} className="relative rounded-xl overflow-hidden aspect-video">
                      <img
                        src={img.imageUrl}
                        alt="帖子图片"
                        className="w-full h-full object-cover"
                      />
                      <button
                        onClick={() => handleRemoveExistingImage(img.id)}
                        className="absolute top-2 right-2 bg-[#181b22]/90 text-red-500 rounded-full p-1.5 hover:bg-red-500 hover:text-white transition-all shadow-lg"
                        type="button"
                      >
                        <svg
                          className="w-4 h-4"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M6 18L18 6M6 6l12 12"
                          />
                        </svg>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 显示新上传的图片预览 */}
            {newImages.length > 0 && (
              <div className="mb-4">
                <p className="text-xs text-[#9ca3af] mb-2">新上传的图片（点击×删除）：</p>
                <div className="grid grid-cols-2 gap-2">
                  {newImages.map((file, index) => (
                    <div key={index} className="relative rounded-xl overflow-hidden aspect-video bg-[#23272f]">
                      <img
                        src={URL.createObjectURL(file)}
                        alt={`新图片${index + 1}`}
                        className="w-full h-full object-cover"
                      />
                      <button
                        onClick={() => handleRemoveNewImage(index)}
                        className="absolute top-2 right-2 bg-[#181b22]/90 text-red-500 rounded-full p-1.5 hover:bg-red-500 hover:text-white transition-all shadow-lg"
                        type="button"
                      >
                        <svg
                          className="w-4 h-4"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M6 18L18 6M6 6l12 12"
                          />
                        </svg>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 上传新图片 */}
            <div className="border-2 border-dashed border-[#2d323c] rounded-lg p-6 hover:border-amber-500/40 transition-colors bg-[#0f1117]/50">
              <input
                type="file"
                id="image-upload"
                accept="image/jpeg,image/jpg,image/png,image/gif,image/webp"
                multiple
                onChange={handleImageSelect}
                disabled={isUploading}
                className="hidden"
              />
              <label
                htmlFor="image-upload"
                className={`flex flex-col items-center justify-center cursor-pointer ${isUploading ? 'opacity-50 cursor-not-allowed' : ''}`}
              >
                <div className="w-14 h-14 bg-[#23272f] rounded-xl flex items-center justify-center mb-3">
                  <svg
                    className="w-7 h-7 text-[#9ca3af]"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                    />
                  </svg>
                </div>
                <p className="text-sm font-medium text-[#e5e7eb] mb-1">
                  {isUploading ? '上传中...' : '点击上传图片'}
                </p>
                <p className="text-[10px] text-[#6b7280]">
                  支持 JPG、PNG、GIF、WEBP 格式，单张最大 5MB
                </p>
              </label>
            </div>
          </div>
        </div>

        <BottomNavigation />
      </div>
    </ResponsiveLayout>
  );
}
