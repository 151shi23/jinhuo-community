'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Html5Qrcode } from 'html5-qrcode';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import { ChevronLeftIcon, CloseIcon, ImageIcon, CameraIcon } from '@/components/icons';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

export default function ScanPage() {
  const router = useRouter();
  const scannerRef = useRef<Html5Qrcode | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [manualInput, setManualInput] = useState('');
  const [showManualInput, setShowManualInput] = useState(false);
  const [scanningImage, setScanningImage] = useState(false);

  useEffect(() => {
    // 检查用户登录状态
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/login');
      return;
    }

    // 启动扫描
    startScanner();

    return () => {
      // 清理扫描器
      stopScanner();
    };
  }, [router]);

  const startScanner = async () => {
    try {
      setError(null);
      
      const html5QrCode = new Html5Qrcode('qr-reader');
      scannerRef.current = html5QrCode;

      await html5QrCode.start(
        { facingMode: 'environment' },
        {
          fps: 10,
          qrbox: { width: 250, height: 250 },
        },
        (decodedText) => {
          // 扫描成功
          handleScanResult(decodedText);
        },
        (errorMessage) => {
          // 扫描失败，忽略
        }
      );
      
      setScanning(true);
    } catch (err: any) {
      console.error('启动扫描失败:', err);
      setError('无法启动摄像头，请检查权限设置或使用其他方式');
      setScanning(false);
    }
  };

  const stopScanner = async () => {
    if (scannerRef.current && scanning) {
      try {
        await scannerRef.current.stop();
        scannerRef.current = null;
        setScanning(false);
      } catch (err) {
        console.error('停止扫描失败:', err);
      }
    }
  };

  const handleScanResult = async (decodedText: string) => {
    // 解析URL
    try {
      const url = new URL(decodedText);
      
      // 检查是否是本站的收款码
      if (url.pathname === '/fire-coins/pay' && url.searchParams.has('to')) {
        // 跳转到支付页面
        router.push(url.pathname + url.search);
      } else {
        // 不是收款码，提示用户
        setError('这不是有效的收款码');
        // 重新启动扫描
        setTimeout(() => {
          setError(null);
          if (scannerRef.current) {
            startScanner();
          }
        }, 2000);
      }
    } catch (err) {
      // 不是有效的URL
      setError('无法识别的二维码');
      setTimeout(() => {
        setError(null);
        if (scannerRef.current) {
          startScanner();
        }
      }, 2000);
    }
  };

  const handleImageUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    // 验证文件类型
    if (!file.type.startsWith('image/')) {
      alert('请选择图片文件');
      return;
    }

    setScanningImage(true);
    setError(null);

    try {
      // 使用 html5-qrcode 扫描图片
      const html5QrCode = new Html5Qrcode('qr-reader-hidden');
      
      const decodedText = await html5QrCode.scanFile(file, true);
      
      // 扫描成功，处理结果
      await handleScanResult(decodedText);
      
    } catch (err: any) {
      console.error('图片扫描失败:', err);
      setError('无法识别图片中的二维码，请确保图片清晰');
      setTimeout(() => {
        setError(null);
      }, 2000);
    } finally {
      setScanningImage(false);
      // 清空文件输入，允许重复选择同一文件
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  const handleManualInput = () => {
    if (!manualInput.trim()) {
      alert('请输入收款链接');
      return;
    }

    try {
      // 尝试解析为URL
      const url = new URL(manualInput.trim());
      
      if (url.pathname === '/fire-coins/pay' && url.searchParams.has('to')) {
        router.push(url.pathname + url.search);
      } else {
        alert('这不是有效的收款链接');
      }
    } catch (err) {
      alert('请输入有效的链接');
    }
  };

  return (
    <ResponsiveLayout title="扫一扫" showRightPanel={false}>
    <div className="min-h-screen bg-black pb-20 lg:pb-0">
      {/* 隐藏的二维码扫描器用于图片扫描 */}
      <div id="qr-reader-hidden" className="hidden" />
      
      {/* 隐藏的文件输入 */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleImageUpload}
        className="hidden"
      />

      {/* 顶部导航栏 */}
      <header className="fixed top-0 left-0 right-0 z-40 bg-black/50 backdrop-blur-sm">
        <div className="max-w-2xl mx-auto px-4 h-12 flex items-center justify-between">
          <button onClick={() => router.back()} className="text-white">
            <ChevronLeftIcon size={20} />
          </button>
          <h1 className="text-base font-semibold text-white">扫一扫</h1>
          <div className="w-5" />
        </div>
      </header>

      {/* 扫描区域 */}
      <div className="pt-12 flex flex-col items-center justify-center min-h-screen">
        {error ? (
          <div className="text-center px-6">
            <div className="w-16 h-16 mx-auto mb-4 bg-[#181b22]/10 rounded-full flex items-center justify-center">
              <CloseIcon size={32} className="text-white" />
            </div>
            <p className="text-white text-sm mb-4">{error}</p>
            <div className="flex gap-3 justify-center">
              <button
                onClick={() => {
                  setError(null);
                  startScanner();
                }}
                className="px-6 py-2 bg-[#181b22] text-black text-sm font-medium rounded-full"
              >
                重试
              </button>
              <button
                onClick={triggerFileInput}
                className="px-6 py-2 bg-[#181b22]/20 text-white text-sm font-medium rounded-full"
              >
                从相册选择
              </button>
            </div>
          </div>
        ) : scanningImage ? (
          <div className="text-center px-6">
            <div className="w-16 h-16 mx-auto mb-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
            <p className="text-white text-sm">正在识别二维码...</p>
          </div>
        ) : (
          <>
            {/* 扫描框 */}
            <div className="relative w-72 h-72 mb-6">
              {/* 扫描框四角 */}
              <div className="absolute top-0 left-0 w-8 h-8 border-t-4 border-l-4 border-white rounded-tl-lg" />
              <div className="absolute top-0 right-0 w-8 h-8 border-t-4 border-r-4 border-white rounded-tr-lg" />
              <div className="absolute bottom-0 left-0 w-8 h-8 border-b-4 border-l-4 border-white rounded-bl-lg" />
              <div className="absolute bottom-0 right-0 w-8 h-8 border-b-4 border-r-4 border-white rounded-br-lg" />
              
              {/* 扫描线动画 */}
              {scanning && (
                <div className="absolute inset-4 overflow-hidden">
                  <div className="w-full h-0.5 bg-green-500 shadow-lg shadow-green-500/50 animate-scan" />
                </div>
              )}
              
              {/* 扫描区域 */}
              <div id="qr-reader" className="w-full h-full" />
            </div>

            <p className="text-white/60 text-sm mb-6">
              {scanning ? '将二维码放入框内即可扫描' : '正在启动摄像头...'}
            </p>
          </>
        )}

        {/* 功能按钮 */}
        <div className="flex gap-6 mb-6">
          {/* 从相册选择 */}
          <button
            onClick={triggerFileInput}
            disabled={scanningImage}
            className="flex flex-col items-center gap-2"
          >
            <div className="w-14 h-14 rounded-full bg-[#181b22]/10 flex items-center justify-center">
              <ImageIcon size={24} className="text-white" />
            </div>
            <span className="text-white/80 text-xs">相册</span>
          </button>

          {/* 手动输入 */}
          <button
            onClick={() => setShowManualInput(!showManualInput)}
            className="flex flex-col items-center gap-2"
          >
            <div className="w-14 h-14 rounded-full bg-[#181b22]/10 flex items-center justify-center">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="text-white">
                <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
              </svg>
            </div>
            <span className="text-white/80 text-xs">链接</span>
          </button>
        </div>

        {/* 手动输入框 */}
        {showManualInput && (
          <div className="w-full px-6">
            <div className="lg-soft rounded-xl p-4">
              <input
                type="text"
                value={manualInput}
                onChange={(e) => setManualInput(e.target.value)}
                placeholder="粘贴收款链接"
                className="w-full px-3 py-2 lg-input rounded-lg text-white text-sm placeholder-white/40"
              />
              <button
                onClick={handleManualInput}
                className="w-full mt-3 py-2 bg-[#181b22] text-black text-sm font-medium rounded-lg"
              >
                确认
              </button>
            </div>
          </div>
        )}

        {/* 提示文字 */}
        <p className="text-white/40 text-xs mt-4 px-6 text-center">
          支持扫描收款码图片或手动输入链接
        </p>
      </div>

      <BottomNavigation />

      <style jsx>{`
        @keyframes scan {
          0% {
            transform: translateY(0);
          }
          100% {
            transform: translateY(260px);
          }
        }
        .animate-scan {
          animation: scan 2s linear infinite;
        }
      `}</style>
    </div>
    </ResponsiveLayout>
  );
}
