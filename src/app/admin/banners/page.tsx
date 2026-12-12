'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { LoadingIcon, TrashIcon, BackIcon, PlusIcon, EditIcon } from '@/components/ui-icons';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';

interface Banner {
  id: number;
  title: string;
  description?: string | null;
  imageUrl: string;
  link?: string | null;
  isActive: boolean;
  displayOrder: number;
  createdAt: string;
}

export default function AdminBannersPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [banners, setBanners] = useState<Banner[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingBanner, setEditingBanner] = useState<Banner | null>(null);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    imageUrl: '',
    link: '',
    isActive: true,
    displayOrder: 0,
  });
  const [uploadProgress, setUploadProgress] = useState(0);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/login');
      return;
    }
    const userData = JSON.parse(userStr);
    
    // 检查是否是管理员
    if (!ADMIN_EMAILS.includes(userData.email)) {
      router.push('/store');
      return;
    }
    
    setUser(userData);
    loadBanners(userData.email);
  }, [router]);

  const loadBanners = async (adminEmail?: string) => {
    try {
      const email = adminEmail || user?.email;
      if (!email) {
        throw new Error('未获取到用户信息');
      }
      
      const response = await fetch('/api/admin/banners', {
        headers: {
          'x-admin-email': email
        }
      });
      const data = await response.json();
      if (data.success) {
        setBanners(data.banners || []);
      } else if (response.status === 403) {
        router.push('/store');
        return;
      }
    } catch (error) {
      console.error('加载横幅失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setUploadProgress(0);

    try {
      const uploadFormData = new FormData();
      uploadFormData.append('file', file);
      uploadFormData.append('adminId', user.id.toString());

      const response = await fetch('/api/admin/banners/upload', {
        method: 'POST',
        body: uploadFormData,
      });

      const data = await response.json();
      if (data.success) {
        setFormData({ ...formData, imageUrl: data.url });
        setUploadProgress(100);
      } else {
        alert(data.error || '上传失败');
      }
    } catch (error) {
      console.error('上传失败:', error);
      alert('上传失败');
    } finally {
      setUploading(false);
      setTimeout(() => setUploadProgress(0), 1000);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title || !formData.imageUrl) {
      alert('请填写标题和上传图片');
      return;
    }

    try {
      const url = editingBanner
        ? `/api/admin/banners`
        : '/api/admin/banners';
      
      const response = await fetch(url, {
        method: editingBanner ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ...formData,
          adminId: user.id,
          ...(editingBanner && { id: editingBanner.id }),
        }),
      });

      const data = await response.json();
      if (data.success) {
        setShowAddModal(false);
        setEditingBanner(null);
        setFormData({
          title: '',
          description: '',
          imageUrl: '',
          link: '',
          isActive: true,
          displayOrder: 0,
        });
        loadBanners();
        alert(editingBanner ? '横幅已更新' : '横幅已创建');
      } else {
        alert(data.error || '操作失败');
      }
    } catch (error) {
      console.error('操作失败:', error);
      alert('操作失败');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('确定要删除这个横幅吗？')) return;

    try {
      const response = await fetch(`/api/admin/banners?id=${id}&adminId=${user.id}`, {
        method: 'DELETE',
      });
      const data = await response.json();
      if (data.success) {
        setBanners(banners.filter(b => b.id !== id));
        alert('删除成功');
      } else {
        alert(data.error || '删除失败');
      }
    } catch (error) {
      console.error('删除失败:', error);
      alert('删除失败');
    }
  };

  const handleEdit = (banner: Banner) => {
    setEditingBanner(banner);
    setFormData({
      title: banner.title || '',
      description: banner.description || '',
      imageUrl: banner.imageUrl || '',
      link: banner.link || '',
      isActive: banner.isActive ?? true,
      displayOrder: banner.displayOrder ?? 0,
    });
    setShowAddModal(true);
  };

  const handleAdd = () => {
    setEditingBanner(null);
    setFormData({
      title: '',
      description: '',
      imageUrl: '',
      link: '',
      isActive: true,
      displayOrder: banners.length > 0 ? Math.max(...banners.map(b => b.displayOrder)) + 1 : 1,
    });
    setShowAddModal(true);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <LoadingIcon className="w-10 h-10 animate-spin text-purple-400" />
      </div>
    );
  }

  // 安全检查：未登录或非管理员用户不能访问
  if (!user || !ADMIN_EMAILS.includes(user.email)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0f1117]">
        <div className="text-center">
          <div className="text-red-400 text-xl font-bold mb-4">访问被拒绝</div>
          <div className="text-[#9ca3af] mb-4">您没有权限访问此页面</div>
          <button
            onClick={() => router.push('/home')}
            className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
          >
            返回首页
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0f1117] pb-20">
      {/* 顶部栏 */}
      <div className="lg-topbar px-4 py-4 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center space-x-3">
          <button
            onClick={() => router.push('/profile')}
            className="p-2 hover:bg-[#23272f] rounded-lg"
          >
            <BackIcon className="w-6 h-6 text-[#e5e7eb]" />
          </button>
          <h1 className="text-lg font-semibold text-[#e5e7eb]">管理横幅</h1>
        </div>
        <button
          onClick={handleAdd}
          className="px-4 py-2 bg-purple-600 text-white rounded-lg text-sm font-medium hover:bg-purple-700 flex items-center space-x-2"
        >
          <PlusIcon className="w-4 h-4" />
          <span>添加横幅</span>
        </button>
      </div>

      {/* 横幅列表 */}
      <div className="px-4 py-4 space-y-4">
        {banners.length === 0 ? (
          <div className="text-center py-12">
            <div className="text-[#6b7280] text-5xl mb-4">🎨</div>
            <div className="text-[#9ca3af]">还没有横幅</div>
            <button
              onClick={handleAdd}
              className="mt-4 px-6 py-2 bg-purple-600 text-white rounded-full text-sm font-medium"
            >
              添加第一个横幅
            </button>
          </div>
        ) : (
          banners.map((banner) => (
            <div key={banner.id} className="lg-card rounded-2xl overflow-hidden">
              <div className="relative aspect-[16/9]">
                {banner.imageUrl ? (
                  <img
                    src={banner.imageUrl}
                    alt={banner.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-[#23272f] flex items-center justify-center">
                    <span className="text-[#6b7280]">暂无图片</span>
                  </div>
                )}
                {!banner.isActive && (
                  <div className="absolute inset-0 bg-black bg-opacity-50 flex items-center justify-center">
                    <span className="text-white font-medium">已停用</span>
                  </div>
                )}
              </div>
              <div className="p-4">
                <div className="flex items-start justify-between mb-2">
                  <div className="flex-1">
                    <h3 className="font-medium text-[#e5e7eb] mb-1">{banner.title}</h3>
                    {banner.description && (
                      <p className="text-sm text-[#9ca3af]">{banner.description}</p>
                    )}
                  </div>
                  <div className="flex items-center space-x-2 ml-4">
                    <button
                      onClick={() => handleEdit(banner)}
                      className="p-2 text-blue-400 hover:bg-blue-500/10 rounded-lg"
                    >
                      <EditIcon className="w-5 h-5" />
                    </button>
                    <button
                      onClick={() => handleDelete(banner.id)}
                      className="p-2 text-red-400 hover:bg-red-500/10 rounded-lg"
                    >
                      <TrashIcon className="w-5 h-5" />
                    </button>
                  </div>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#9ca3af]">
                    显示顺序: {banner.displayOrder}
                  </span>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                    banner.isActive
                      ? 'bg-green-500/15 text-green-300'
                      : 'bg-[#23272f] text-[#e5e7eb]'
                  }`}>
                    {banner.isActive ? '启用' : '停用'}
                  </span>
                </div>
                {banner.link && (
                  <div className="mt-2 text-sm text-purple-400 truncate">
                    链接: {banner.link}
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* 添加/编辑横幅弹窗 */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="lg-modal w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-semibold text-[#e5e7eb]">
                  {editingBanner ? '编辑横幅' : '添加横幅'}
                </h2>
                <button
                  onClick={() => {
                    setShowAddModal(false);
                    setEditingBanner(null);
                  }}
                  className="p-2 hover:bg-[#23272f] rounded-lg"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-[#e5e7eb] mb-1">
                    标题 *
                  </label>
                  <input
                    type="text"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    className="w-full px-3 py-2 lg-input rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                    placeholder="输入横幅标题"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#e5e7eb] mb-1">
                    描述
                  </label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    className="w-full px-3 py-2 lg-input rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                    placeholder="输入横幅描述"
                    rows={2}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#e5e7eb] mb-1">
                    横幅图片 *（推荐比例 16:9）
                  </label>
                  <div className="border-2 border-dashed border-[#2d323c] rounded-lg p-4 text-center hover:border-purple-500 transition-colors">
                    {formData.imageUrl ? (
                      <div className="relative">
                        <img
                          src={formData.imageUrl}
                          alt="横幅预览"
                          className="w-full aspect-[16/9] object-cover rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, imageUrl: '' })}
                          className="absolute top-2 right-2 p-1 bg-red-500 text-white rounded-full hover:bg-red-600"
                        >
                          ✕
                        </button>
                      </div>
                    ) : (
                      <>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleFileUpload}
                          disabled={uploading}
                          className="hidden"
                          id="banner-upload"
                        />
                        <label htmlFor="banner-upload" className="cursor-pointer">
                          <div className="text-[#9ca3af] mb-2">
                            {uploading ? (
                              <div>
                                <LoadingIcon className="w-8 h-8 animate-spin text-purple-400 mx-auto mb-2" />
                                <div className="text-sm">上传中...</div>
                                {uploadProgress > 0 && (
                                  <div className="w-full bg-[#2d323c] rounded-full h-2 mt-2">
                                    <div
                                      className="bg-purple-600 h-2 rounded-full transition-all"
                                      style={{ width: `${uploadProgress}%` }}
                                    />
                                  </div>
                                )}
                              </div>
                            ) : (
                              <>
                                <div className="text-4xl mb-2">📤</div>
                                <div className="text-sm">点击上传图片</div>
                                <div className="text-xs text-[#6b7280] mt-1">
                                  支持 JPG、PNG、GIF、WebP，最大 5MB
                                </div>
                              </>
                            )}
                          </div>
                        </label>
                      </>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#e5e7eb] mb-1">
                    跳转链接
                  </label>
                  <input
                    type="text"
                    value={formData.link}
                    onChange={(e) => setFormData({ ...formData, link: e.target.value })}
                    className="w-full px-3 py-2 lg-input rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                    placeholder="输入跳转链接（可选）"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-[#e5e7eb] mb-1">
                    显示顺序
                  </label>
                  <input
                    type="number"
                    value={formData.displayOrder}
                    onChange={(e) => setFormData({ ...formData, displayOrder: parseInt(e.target.value) || 0 })}
                    className="w-full px-3 py-2 lg-input rounded-lg focus:ring-2 focus:ring-purple-500 focus:border-transparent"
                    min="0"
                  />
                  <p className="text-xs text-[#9ca3af] mt-1">数字越小显示越靠前</p>
                </div>

                <div className="flex items-center space-x-3">
                  <input
                    type="checkbox"
                    id="isActive"
                    checked={formData.isActive}
                    onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
                    className="w-4 h-4 text-purple-400 rounded focus:ring-purple-500"
                  />
                  <label htmlFor="isActive" className="text-sm text-[#e5e7eb]">
                    启用横幅
                  </label>
                </div>

                <div className="flex space-x-3 pt-4">
                  <button
                    type="button"
                    onClick={() => {
                      setShowAddModal(false);
                      setEditingBanner(null);
                    }}
                    className="flex-1 px-4 py-2 bg-[#23272f] text-[#e5e7eb] rounded-lg font-medium hover:bg-[#2d323c]"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    disabled={uploading}
                    className="flex-1 px-4 py-2 bg-purple-600 text-white rounded-lg font-medium hover:bg-purple-700 disabled:opacity-50"
                  >
                    {editingBanner ? '更新' : '创建'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
