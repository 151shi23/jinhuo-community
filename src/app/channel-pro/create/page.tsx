'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

// 图标组件
function ChevronLeftIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="m15 18-6-6 6-6"/>
    </svg>
  );
}

function ImageIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className={className}>
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
      <circle cx="8.5" cy="8.5" r="1.5"/>
      <polyline points="21 15 16 10 5 21"/>
    </svg>
  );
}

function CoinIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className={className}>
      <circle cx="12" cy="12" r="10"/>
      <path d="M12 6v12"/>
      <path d="M15 9.5a3 3 0 0 0-3-2.5c-1.7 0-3 1.1-3 2.5s1.3 2.5 3 2.5 3 1.1 3 2.5-1.3 2.5-3 2.5a3 3 0 0 1-3-2.5"/>
    </svg>
  );
}

function InfoIcon({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <circle cx="12" cy="12" r="10"/>
      <line x1="12" y1="16" x2="12" y2="12"/>
      <line x1="12" y1="8" x2="12.01" y2="8"/>
    </svg>
  );
}

export default function ChannelProCreatePage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [settings, setSettings] = useState<any>(null);
  const [fireCoins, setFireCoins] = useState<number>(0);
  
  // 表单数据
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [logoUrl, setLogoUrl] = useState('');
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [uploadingLogo, setUploadingLogo] = useState(false);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/login');
      return;
    }
    const userData = JSON.parse(userStr);
    setUser(userData);
    loadSettings();
    if (userData?.id) {
      loadFireCoins(userData.id);
    }
  }, [router]);

  const loadFireCoins = async (userId: number) => {
    try {
      const response = await fetch(`/api/user/fire-coins?userId=${userId}`);
      const data = await response.json();
      if (data.success) {
        setFireCoins(data.fireCoins || 0);
      }
    } catch (error) {
      console.error('加载火币余额失败:', error);
    }
  };

  const loadSettings = async () => {
    try {
      const response = await fetch('/api/channel-pro/settings');
      const data = await response.json();
      if (data.success) {
        setSettings(data.settings);
      }
    } catch (error) {
      console.error('加载设置失败:', error);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // 检查文件类型
    if (!file.type.startsWith('image/')) {
      alert('请上传图片文件');
      return;
    }

    // 检查文件大小（最大2MB）
    if (file.size > 2 * 1024 * 1024) {
      alert('图片大小不能超过2MB');
      return;
    }

    setLogoFile(file);
    setUploadingLogo(true);

    try {
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData
      });

      const data = await response.json();
      if (data.success && data.url) {
        setLogoUrl(data.url);
      } else {
        alert(data.error || '上传失败');
      }
    } catch (error) {
      console.error('上传失败:', error);
      alert('上传失败');
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSubmit = async () => {
    if (!name.trim()) {
      alert('请输入频道名称');
      return;
    }

    if (name.length > 20) {
      alert('频道名称最多20个字符');
      return;
    }

    if (!user?.id) {
      alert('请先登录');
      return;
    }

    // 检查余额
    const createPrice = settings?.create_price || 55;
    if (fireCoins < createPrice) {
      alert(`火币不足，创建频道需要 ${createPrice}🔥币，当前余额 ${fireCoins}🔥币`);
      return;
    }

    setLoading(true);

    try {
      const response = await fetch('/api/channel-pro', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          name: name.trim(),
          description: description.trim(),
          logoUrl
        })
      });

      const data = await response.json();

      if (data.success) {
        // 更新本地余额显示（使用API返回的新余额）
        if (data.newBalance !== undefined) {
          setFireCoins(data.newBalance);
        } else {
          setFireCoins(fireCoins - createPrice);
        }
        alert('频道创建成功！');
        router.push(`/channel-pro/${data.channel.id}`);
      } else {
        alert(data.error || '创建失败');
      }
    } catch (error) {
      console.error('创建频道失败:', error);
      alert('创建失败');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ResponsiveLayout user={user} title="创建频道" showRightPanel={false}>
    <div className="min-h-screen bg-[#181b22] pb-20 lg:pb-0">
      {/* 顶部导航 */}
      <header className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-lg mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <button
              onClick={() => router.back()}
              className="flex items-center gap-1 text-[#9ca3af]"
            >
              <ChevronLeftIcon size={20} />
              <span className="text-sm">返回</span>
            </button>
            <h1 className="font-semibold text-[#f9fafb]">创建频道</h1>
            <div className="w-16" />
          </div>
        </div>
      </header>

      {/* 表单内容 */}
      <div className="max-w-lg mx-auto px-4 py-6">
        {/* 费用提示 */}
        {settings && (
          <div className="mb-6 p-4 lg-input rounded-xl">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 bg-gray-900 rounded-lg flex items-center justify-center flex-shrink-0">
                <CoinIcon size={16} className="text-white" />
              </div>
              <div className="flex-1">
                <h3 className="font-medium text-[#f9fafb] mb-1">创建费用</h3>
                <p className="text-sm text-[#9ca3af]">
                  创建频道需要支付 <span className="font-semibold text-[#f9fafb]">{settings.create_price}🔥币</span>，
                  首月免费，之后每月 <span className="font-semibold text-[#f9fafb]">{settings.default_monthly_price}🔥币</span>
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Logo上传 */}
        <div className="mb-6">
          <label className="block text-sm font-medium text-[#e5e7eb] mb-2">频道图标</label>
          <div className="flex items-center gap-4">
            <div 
              className="w-20 h-20 bg-[#23272f] border-2 border-dashed border-[#2d323c] rounded-xl flex items-center justify-center cursor-pointer hover:border-gray-400 transition-colors overflow-hidden"
              onClick={() => document.getElementById('logo-input')?.click()}
            >
              {logoUrl ? (
                <img src={logoUrl} alt="" className="w-full h-full object-cover" />
              ) : (
                <ImageIcon size={24} className="text-[#6b7280]" />
              )}
            </div>
            <div className="flex-1">
              <button
                type="button"
                onClick={() => document.getElementById('logo-input')?.click()}
                disabled={uploadingLogo}
                className="px-4 py-2 bg-[#23272f] text-[#e5e7eb] text-sm rounded-lg border border-[#2d323c] hover:bg-[#2d323c]"
              >
                {uploadingLogo ? '上传中...' : '上传图标'}
              </button>
              <p className="text-xs text-[#6b7280] mt-2">建议尺寸 200x200，最大2MB</p>
            </div>
            <input
              id="logo-input"
              type="file"
              accept="image/*"
              onChange={handleLogoUpload}
              className="hidden"
            />
          </div>
        </div>

        {/* 频道名称 */}
        <div className="mb-6">
          <label className="block text-sm font-medium text-[#e5e7eb] mb-2">
            频道名称 <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={20}
            placeholder="输入频道名称（最多20字）"
            className="w-full px-4 py-3 lg-input rounded-xl text-[#f9fafb] placeholder-[#6b7280] focus:outline-none focus:border-gray-400"
          />
          <p className="text-xs text-[#6b7280] mt-1 text-right">{name.length}/20</p>
        </div>

        {/* 频道简介 */}
        <div className="mb-6">
          <label className="block text-sm font-medium text-[#e5e7eb] mb-2">频道简介</label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            maxLength={200}
            rows={4}
            placeholder="介绍一下您的频道（选填）"
            className="w-full px-4 py-3 lg-input rounded-xl text-[#f9fafb] placeholder-[#6b7280] focus:outline-none focus:border-gray-400 resize-none"
          />
          <p className="text-xs text-[#6b7280] mt-1 text-right">{description.length}/200</p>
        </div>

        {/* 功能说明 */}
        <div className="mb-8 p-4 lg-input rounded-xl">
          <div className="flex items-start gap-2 mb-3">
            <InfoIcon size={16} className="text-[#9ca3af] mt-0.5" />
            <span className="text-sm font-medium text-[#e5e7eb]">创建后自动生成</span>
          </div>
          <ul className="text-sm text-[#9ca3af] space-y-1 ml-6">
            <li>• 综合讨论板块</li>
            <li>• 公告板块</li>
            <li>• 综合聊天群</li>
          </ul>
        </div>

        {/* 提交按钮 */}
        <button
          onClick={handleSubmit}
          disabled={loading || !name.trim() || fireCoins < (settings?.create_price || 55)}
          className="w-full py-3 bg-gray-900 text-white font-medium rounded-xl disabled:bg-gray-300 disabled:cursor-not-allowed hover:bg-gray-800 transition-colors"
        >
          {loading ? '创建中...' : `创建频道 (${settings?.create_price || 55}🔥币)`}
        </button>

        {/* 用户余额 */}
        {user && (
          <p className="text-center text-sm text-[#9ca3af] mt-4">
            当前余额：<span className={`font-medium ${fireCoins < (settings?.create_price || 55) ? 'text-red-500' : 'text-[#f9fafb]'}`}>{fireCoins}🔥币</span>
            {fireCoins < (settings?.create_price || 55) && (
              <span className="text-red-500 ml-2">(余额不足)</span>
            )}
          </p>
        )}
      </div>

      <BottomNavigation />
    </div>
    </ResponsiveLayout>
  );
}
