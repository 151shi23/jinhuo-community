'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

export default function RootPage() {
  const router = useRouter();

  useEffect(() => {
    // 根路径始终重定向到首页
    // 已登录用户直接进首页，未登录用户也可自由浏览首页
    router.replace('/home');
  }, [router]);

  return (
    <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
      <div className="w-6 h-6 border-2 border-[#2d323c] border-t-gray-900 rounded-full animate-spin" />
    </div>
  );
}
