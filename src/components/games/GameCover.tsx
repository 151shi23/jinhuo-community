'use client';

import { useState } from 'react';

/**
 * 游戏封面：加载失败自动降级为首字母占位图
 */
export default function GameCover({
  src,
  name,
  className = '',
}: {
  src?: string | null;
  name: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const showImg = src && !failed;

  if (showImg) {
    return (
      <img
        src={src}
        alt={name}
        loading="lazy"
        onError={() => setFailed(true)}
        className={`w-full h-full object-cover ${className}`}
      />
    );
  }
  return (
    <div className={`w-full h-full flex items-center justify-center bg-gradient-to-br from-[#f59e0b]/25 via-[#181b22] to-[#1a1f2b] ${className}`}>
      <span className="text-3xl font-bold text-[#f59e0b]/80">{(name || '?').slice(0, 1)}</span>
    </div>
  );
}
