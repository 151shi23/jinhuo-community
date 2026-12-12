'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import { ChevronLeftIcon, ShareIcon, DownloadIcon } from '@/components/icons';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

export default function ReceivePage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [qrUrl, setQrUrl] = useState('');

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/login');
      return;
    }
    const userData = JSON.parse(userStr);
    setUser(userData);
    
    // 生成收款码URL - 指向支付页面
    const baseUrl = window.location.origin;
    const receiveUrl = `${baseUrl}/fire-coins/pay?to=${userData.id}`;
    setQrUrl(receiveUrl);
  }, [router]);

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: '扫码支付火币',
          text: `${user?.nickname || '用户'}的收款码`,
          url: qrUrl,
        });
      } catch (err) {
        console.log('分享取消');
      }
    } else {
      // 复制链接
      try {
        await navigator.clipboard.writeText(qrUrl);
        alert('链接已复制到剪贴板');
      } catch (err) {
        alert('复制失败，请手动复制链接');
      }
    }
  };

  const handleDownload = () => {
    // 获取SVG元素并转换为图片下载
    const svg = document.querySelector('#qrcode svg');
    if (!svg) return;

    const svgData = new XMLSerializer().serializeToString(svg);
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();
    
    img.onload = () => {
      canvas.width = img.width * 2;
      canvas.height = img.height * 2;
      ctx?.scale(2, 2);
      ctx?.drawImage(img, 0, 0);
      
      const pngFile = canvas.toDataURL('image/png');
      const downloadLink = document.createElement('a');
      downloadLink.download = `收款码-${user?.id}.png`;
      downloadLink.href = pngFile;
      downloadLink.click();
    };
    
    img.src = 'data:image/svg+xml;base64,' + btoa(unescape(encodeURIComponent(svgData)));
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#2d323c] border-t-gray-900 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <ResponsiveLayout user={user} title="火币收款" showRightPanel={false}>
    <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0">
      {/* 顶部导航栏 */}
      <header className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-2xl mx-auto px-4 h-12 flex items-center justify-between">
          <button onClick={() => router.back()} className="text-[#9ca3af] hover:text-[#f9fafb]">
            <ChevronLeftIcon size={20} />
          </button>
          <h1 className="text-base font-semibold text-[#f9fafb]">收款码</h1>
          <div className="w-5" />
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 py-6">
        {/* 收款码卡片 */}
        <div className="lg-card rounded-2xl p-6">
          {/* 用户信息 */}
          <div className="flex items-center gap-3 mb-6 pb-4 border-b border-[#23272f]">
            <div className="w-12 h-12 rounded-full bg-[#2d323c] flex items-center justify-center overflow-hidden">
              {user.avatar ? (
                <img src={user.avatar} alt="头像" className="w-full h-full object-cover" />
              ) : (
                <span className="text-lg font-semibold text-[#9ca3af]">
                  {user.nickname?.charAt(0) || 'U'}
                </span>
              )}
            </div>
            <div>
              <div className="font-semibold text-[#f9fafb]">{user.nickname || `用户${user.id}`}</div>
              <div className="text-xs text-[#9ca3af]">ID: {user.id}</div>
            </div>
          </div>

          {/* 二维码 */}
          <div className="flex justify-center mb-6">
            <div 
              id="qrcode" 
              className="p-4 bg-[#181b22] rounded-2xl border border-[#2d323c]"
              style={{ width: 'fit-content' }}
            >
              <QRCodeSVG
                value={qrUrl}
                size={200}
                level="H"
                includeMargin={false}
                bgColor="#ffffff"
                fgColor="#000000"
              />
            </div>
          </div>

          {/* 提示文字 */}
          <div className="text-center mb-6">
            <p className="text-sm text-[#9ca3af]">扫描上方二维码向我支付火币</p>
            <p className="text-xs text-[#6b7280] mt-1">使用论坛扫一扫或微信扫码</p>
          </div>

          {/* 操作按钮 */}
          <div className="flex gap-3">
            <button
              onClick={handleShare}
              className="flex-1 flex items-center justify-center gap-2 py-3 bg-[#23272f] rounded-xl text-sm font-medium text-[#e5e7eb] hover:bg-[#2d323c] transition-colors"
            >
              <ShareIcon size={16} />
              分享链接
            </button>
            <button
              onClick={handleDownload}
              className="flex-1 flex items-center justify-center gap-2 py-3 bg-gray-900 rounded-xl text-sm font-medium text-white hover:bg-gray-800 transition-colors"
            >
              <DownloadIcon size={16} />
              保存图片
            </button>
          </div>
        </div>

        {/* 使用说明 */}
        <div className="mt-4 lg-card rounded-2xl p-4">
          <h3 className="text-sm font-semibold text-[#f9fafb] mb-3">使用说明</h3>
          <ul className="space-y-2 text-xs text-[#9ca3af]">
            <li className="flex items-start gap-2">
              <span className="text-[#6b7280] mt-0.5">1.</span>
              <span>将收款码分享给好友或保存图片</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-[#6b7280] mt-0.5">2.</span>
              <span>好友使用论坛扫一扫或微信扫码</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-[#6b7280] mt-0.5">3.</span>
              <span>好友输入支付金额完成转账</span>
            </li>
          </ul>
        </div>

        {/* 我的链接 */}
        <div className="mt-4 lg-card rounded-2xl p-4">
          <h3 className="text-sm font-semibold text-[#f9fafb] mb-2">收款链接</h3>
          <div className="lg-soft rounded-xl p-3 flex items-center gap-2">
            <p className="flex-1 text-xs text-[#9ca3af] break-all">{qrUrl}</p>
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(qrUrl);
                  alert('链接已复制');
                } catch (err) {
                  alert('复制失败');
                }
              }}
              className="px-3 py-1.5 bg-gray-900 text-white text-xs rounded-lg hover:bg-gray-800 transition-colors whitespace-nowrap"
            >
              复制
            </button>
          </div>
        </div>
      </div>

      <BottomNavigation />
    </div>
    </ResponsiveLayout>
  );
}
