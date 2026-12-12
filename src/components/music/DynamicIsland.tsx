'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useMusic } from './MusicContext';

// 图标
const Icons = {
  Play: ({ size = 14, className = '' }: { size?: number; className?: string }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M8 5v14l11-7z"/>
    </svg>
  ),
  Pause: ({ size = 14, className = '' }: { size?: number; className?: string }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z"/>
    </svg>
  ),
  Music: ({ size = 14, className = '' }: { size?: number; className?: string }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <path d="M9 18V5l12-2v13"/>
      <circle cx="6" cy="18" r="3"/>
      <circle cx="18" cy="16" r="3"/>
    </svg>
  ),
};

// 音频波形动画
function AudioWave() {
  return (
    <div className="flex items-center gap-[2px] h-3">
      {[0, 1, 2, 3].map((i) => (
        <div
          key={i}
          className="w-[2px] bg-[#181b22] rounded-full"
          style={{
            animation: `wave 0.8s ease-in-out infinite`,
            animationDelay: `${i * 100}ms`,
            height: '100%',
          }}
        />
      ))}
      <style jsx>{`
        @keyframes wave {
          0%, 100% { transform: scaleY(0.4); }
          50% { transform: scaleY(1); }
        }
      `}</style>
    </div>
  );
}

export default function DynamicIsland() {
  const router = useRouter();
  const { currentTrack, isPlaying, progress, duration, togglePlay } = useMusic();
  const [isExpanded, setIsExpanded] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  
  // 当有音乐播放时显示灵动岛
  useEffect(() => {
    if (currentTrack) {
      setIsVisible(true);
    }
  }, [currentTrack]);
  
  // 计算进度百分比
  const progressPercent = duration ? (progress / duration) * 100 : 0;
  
  // 如果没有音乐，不显示
  if (!isVisible || !currentTrack) {
    return null;
  }
  
  return (
    <div 
      className="fixed top-3 left-1/2 -translate-x-1/2 z-[100]"
      onMouseEnter={() => setIsExpanded(true)}
      onMouseLeave={() => setIsExpanded(false)}
    >
      {/* 灵动岛容器 */}
      <div
        className={`
          bg-black rounded-[24px] shadow-2xl cursor-pointer
          transition-all duration-500 ease-out
          overflow-hidden
          ${isExpanded ? 'w-[320px]' : 'w-[120px]'}
          ${isExpanded ? 'h-[72px]' : 'h-[36px]'}
        `}
        onClick={() => !isExpanded && router.push('/music')}
      >
        {/* 进度条（底部） */}
        <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#181b22]/20">
          <div 
            className="h-full bg-[#181b22] transition-all duration-100"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        
        {/* 内容区域 */}
        <div className="relative h-full flex items-center px-3">
          {/* 迷你模式 */}
          <div 
            className={`
              absolute inset-0 flex items-center px-3
              transition-opacity duration-300
              ${isExpanded ? 'opacity-0 pointer-events-none' : 'opacity-100'}
            `}
          >
            {/* 图标/波形 */}
            <div className="w-6 h-6 flex items-center justify-center">
              {isPlaying ? (
                <AudioWave />
              ) : (
                <Icons.Music size={14} />
              )}
            </div>
            
            {/* 标题 */}
            <div className="flex-1 px-2 min-w-0">
              <p className="text-xs text-white font-medium truncate">
                {currentTrack.title}
              </p>
            </div>
          </div>
          
          {/* 展开模式 */}
          <div 
            className={`
              absolute inset-0 flex items-center gap-3 px-4
              transition-opacity duration-300
              ${isExpanded ? 'opacity-100' : 'opacity-0 pointer-events-none'}
            `}
          >
            {/* 专辑封面 */}
            <div className="w-12 h-12 bg-neutral-800 rounded-xl flex items-center justify-center flex-shrink-0">
              <Icons.Music size={20} className="text-neutral-600" />
            </div>
            
            {/* 音乐信息 */}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-white truncate">
                {currentTrack.title}
              </p>
              <p className="text-xs text-neutral-400 truncate mt-0.5">
                {currentTrack.artist}
              </p>
            </div>
            
            {/* 控制按钮 */}
            <div className="flex items-center gap-1">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  togglePlay();
                }}
                className="w-8 h-8 flex items-center justify-center text-white hover:bg-[#181b22]/10 rounded-full transition-colors"
              >
                {isPlaying ? <Icons.Pause size={16} /> : <Icons.Play size={16} />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
