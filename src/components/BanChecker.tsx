'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { PageLoader } from '@/components/loading';

interface BanInfo {
  isBanned: boolean;
  reason: string;
  bannedAt: string;
}

export default function BanChecker({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [banInfo, setBanInfo] = useState<BanInfo | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    checkBanStatus();
  }, []);

  const checkBanStatus = async () => {
    try {
      const userStr = localStorage.getItem('user');
      if (!userStr) {
        setIsLoading(false);
        return;
      }

      const user = JSON.parse(userStr);
      
      // 调用API检查封禁状态
      const response = await fetch(`/api/auth/check-ban?userId=${user.id}`);
      const data = await response.json();
      
      if (data.isBanned) {
        setBanInfo({
          isBanned: true,
          reason: data.reason || '您的账号已被封禁',
          bannedAt: data.bannedAt || new Date().toISOString(),
        });
      }
    } catch (error) {
      console.error('检查封禁状态失败:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('user');
    router.push('/login');
  };

  if (isLoading) {
    return <PageLoader variant="default" text="正在验证" />;
  }

  if (banInfo?.isBanned) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-900 to-gray-800 p-4">
        <div className="max-w-md w-full bg-[#181b22] rounded-2xl shadow-2xl overflow-hidden">
          {/* 头部 */}
          <div className="bg-red-500 px-6 py-8 text-center">
            <div className="w-20 h-20 mx-auto bg-[#181b22]/20 rounded-full flex items-center justify-center mb-4">
              <svg className="w-10 h-10 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
              </svg>
            </div>
            <h1 className="text-2xl font-bold text-white">账号已被封禁</h1>
          </div>
          
          {/* 内容 */}
          <div className="p-6 space-y-4">
            <div className="bg-red-500/10 border border-red-500/25 rounded-xl p-4">
              <p className="text-sm text-red-300 font-medium mb-2">封禁原因</p>
              <p className="text-[#e5e7eb]">{banInfo.reason}</p>
            </div>
            
            <div className="lg-soft rounded-xl p-4">
              <p className="text-sm text-[#9ca3af] mb-1">封禁时间</p>
              <p className="text-[#e5e7eb]">{new Date(banInfo.bannedAt).toLocaleString('zh-CN')}</p>
            </div>
            
            <div className="text-center text-sm text-[#9ca3af] pt-4 border-t">
              <p>如有疑问，请联系管理员</p>
            </div>
            
            <button
              onClick={handleLogout}
              className="w-full py-3 bg-gray-900 text-white rounded-xl font-medium hover:bg-gray-800 transition-colors"
            >
              退出登录
            </button>
          </div>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
