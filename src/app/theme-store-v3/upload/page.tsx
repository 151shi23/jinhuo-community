'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

/**
 * 上传主题页面 - 已移除
 * 重定向到主题商店
 */
export default function UploadThemeRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/theme-store-v3');
  }, [router]);

  return (
    <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
      <div className="text-center">
        <div className="w-8 h-8 mx-auto border-2 border-[#2d323c] border-t-gray-900 rounded-full animate-spin" />
        <p className="text-sm text-[#9ca3af] mt-4">正在跳转...</p>
      </div>
    </div>
  );
}
