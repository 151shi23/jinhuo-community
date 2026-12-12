'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeftIcon } from '@/components/icons';

export default function MinecraftPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);

  return (
    <div className="min-h-screen bg-[#0f1117] flex flex-col">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 lg-soft border-b border-[rgba(255,255,255,0.05)]">
        <button
          onClick={() => router.back()}
          className="p-2 rounded-lg hover:bg-[#1a1f2b] transition-colors"
        >
          <ChevronLeftIcon className="w-5 h-5 text-[#e5e7eb]" />
        </button>
        <h1 className="text-lg font-bold text-[#f9fafb]">MC 网页版</h1>
        <span className="text-xs text-[#9ca3af] ml-2">Prismarine Web Client</span>
      </div>

      {/* Instructions */}
      <div className="px-4 py-3 lg-soft border-b border-[rgba(255,255,255,0.05)]">
        <div className="flex flex-wrap gap-4 text-xs text-[#9ca3af]">
          <span>操作: WASD 移动 | 空格跳跃 | 鼠标左键破坏 | 鼠标右键放置</span>
          <span>多人联机: 在游戏内输入服务器地址即可连接</span>
        </div>
      </div>

      {/* Game iframe */}
      <div className="flex-1 relative">
        {isLoading && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#0f1117] z-10">
            <div className="text-center">
              <div className="w-12 h-12 border-4 border-[#f59e0b] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
              <p className="text-[#e5e7eb] text-sm">正在加载 Minecraft...</p>
              <p className="text-[#9ca3af] text-xs mt-2">首次加载可能需要 30-60 秒</p>
            </div>
          </div>
        )}
        <iframe
          src="/minecraft-game/index.html"
          className="w-full h-full border-0"
          style={{ minHeight: 'calc(100vh - 120px)' }}
          allow="fullscreen; gamepad; xr-spatial-tracking"
          onLoad={() => setIsLoading(false)}
        />
      </div>
    </div>
  );
}
