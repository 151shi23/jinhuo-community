'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useMusic } from './MusicContext';

// 图标组件
const Icons = {
  Play: ({ size = 16, className = '' }: { size?: number; className?: string }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M8 5v14l11-7z"/>
    </svg>
  ),
  Pause: ({ size = 16, className = '' }: { size?: number; className?: string }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z"/>
    </svg>
  ),
  SkipNext: ({ size = 14, className = '' }: { size?: number; className?: string }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z"/>
    </svg>
  ),
  SkipPrevious: ({ size = 14, className = '' }: { size?: number; className?: string }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M6 6h2v12H6zm3.5 6l8.5 6V6z"/>
    </svg>
  ),
  Music: ({ size = 16, className = '' }: { size?: number; className?: string }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <path d="M9 18V5l12-2v13"/>
      <circle cx="6" cy="18" r="3"/>
      <circle cx="18" cy="16" r="3"/>
    </svg>
  ),
  X: ({ size = 14, className = '' }: { size?: number; className?: string }) => (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <line x1="18" y1="6" x2="6" y2="18"/>
      <line x1="6" y1="6" x2="18" y2="18"/>
    </svg>
  ),
};

// 音频波形动画
function AudioWave({ size = 12 }: { size?: number }) {
  return (
    <div className="flex items-center gap-[2px] h-3">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="bg-[#181b22] rounded-full"
          style={{
            animation: `wave 0.6s ease-in-out infinite`,
            animationDelay: `${i * 80}ms`,
            width: size === 12 ? 2 : 3,
            height: '100%',
          }}
        />
      ))}
    </div>
  );
}

// 进度环组件
function ProgressRing({ progress, size = 44, strokeWidth = 3 }: { progress: number; size?: number; strokeWidth?: number }) {
  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const offset = circumference - (progress / 100) * circumference;

  return (
    <svg width={size} height={size} className="transform -rotate-90">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="rgba(255,255,255,0.2)"
        strokeWidth={strokeWidth}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="white"
        strokeWidth={strokeWidth}
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
        style={{ transition: 'stroke-dashoffset 0.3s ease' }}
      />
    </svg>
  );
}

// 滚动文字组件 - 跑马灯效果
function MarqueeText({ text, width }: { text: string; width: number }) {
  const textRef = useRef<HTMLSpanElement>(null);
  const [shouldScroll, setShouldScroll] = useState(false);
  
  useEffect(() => {
    if (textRef.current) {
      const textWidth = textRef.current.scrollWidth;
      setShouldScroll(textWidth > width);
    }
  }, [text, width]);
  
  if (!shouldScroll) {
    return <span className="text-white text-sm font-medium truncate block">{text}</span>;
  }
  
  return (
    <div 
      className="overflow-hidden relative" 
      style={{ width }}
    >
      <div 
        className="flex animate-marquee whitespace-nowrap"
        style={{ 
          animationDuration: `${Math.max(6, text.length * 0.15)}s`,
        }}
      >
        <span 
          ref={textRef}
          className="text-white text-sm font-medium inline-block pr-8"
        >
          {text}
        </span>
        <span className="text-white text-sm font-medium inline-block pr-8">
          {text}
        </span>
      </div>
    </div>
  );
}

// 位置存储
const POSITION_KEY = 'musicIslandPosition';

export default function MusicIsland() {
  const router = useRouter();
  const pathname = usePathname();
  const { 
    currentTrack, 
    isPlaying, 
    progress, 
    duration, 
    togglePlay, 
    nextTrack, 
    prevTrack 
  } = useMusic();
  
  const islandRef = useRef<HTMLDivElement>(null);
  
  // 所有状态hooks - 必须在条件性return之前
  const [position, setPosition] = useState({ x: 20, y: 100 });
  const [isDragging, setIsDragging] = useState(false);
  const [isExpanded, setIsExpanded] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  
  // 拖动状态refs
  const dragStartRef = useRef({ x: 0, y: 0, startX: 0, startY: 0 });
  const hasMovedRef = useRef(false);
  
  // 所有useEffect hooks - 必须在条件性return之前
  // 客户端挂载检测
  useEffect(() => {
    setIsMounted(true);
  }, []);
  
  // 加载保存的位置
  useEffect(() => {
    if (!isMounted) return;
    const saved = localStorage.getItem(POSITION_KEY);
    if (saved) {
      try {
        const pos = JSON.parse(saved);
        const maxX = window.innerWidth - 80;
        const maxY = window.innerHeight - 80;
        setPosition({
          x: Math.max(10, Math.min(maxX, pos.x)),
          y: Math.max(60, Math.min(maxY, pos.y)),
        });
      } catch (e) {
        console.error('加载位置失败:', e);
      }
    }
  }, [isMounted]);
  
  // 保存位置
  useEffect(() => {
    if (!isMounted || isDragging) return;
    localStorage.setItem(POSITION_KEY, JSON.stringify(position));
  }, [position, isDragging, isMounted]);
  
  // 拖动处理
  const handleDragStart = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    
    dragStartRef.current = {
      x: clientX,
      y: clientY,
      startX: position.x,
      startY: position.y,
    };
    
    hasMovedRef.current = false;
    setIsDragging(true);
  }, [position]);
  
  const handleDragMove = useCallback((e: MouseEvent | TouchEvent) => {
    if (!isDragging) return;
    
    e.preventDefault();
    e.stopPropagation();
    
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    
    const deltaX = clientX - dragStartRef.current.x;
    const deltaY = clientY - dragStartRef.current.y;
    
    if (Math.abs(deltaX) > 5 || Math.abs(deltaY) > 5) {
      hasMovedRef.current = true;
    }
    
    const islandWidth = isExpanded ? 320 : 140;
    const islandHeight = isExpanded ? 80 : 56;
    
    // 使用视口尺寸，确保可以拖动到任意位置
    const maxX = globalThis.innerWidth - islandWidth - 10;
    const maxY = globalThis.innerHeight - islandHeight - 10;
    
    const newX = Math.max(10, Math.min(maxX, dragStartRef.current.startX + deltaX));
    const newY = Math.max(10, Math.min(maxY, dragStartRef.current.startY + deltaY));
    
    setPosition({ x: newX, y: newY });
  }, [isDragging, isExpanded]);
  
  const handleDragEnd = useCallback(() => {
    setIsDragging(false);
  }, []);
  
  // 拖动事件监听
  useEffect(() => {
    if (!isMounted || !isDragging) return;
    
    // 使用捕获阶段确保事件优先处理
    window.addEventListener('mousemove', handleDragMove, true);
    window.addEventListener('mouseup', handleDragEnd, true);
    window.addEventListener('touchmove', handleDragMove, { passive: false, capture: true });
    window.addEventListener('touchend', handleDragEnd, true);
    
    return () => {
      window.removeEventListener('mousemove', handleDragMove, true);
      window.removeEventListener('mouseup', handleDragEnd, true);
      window.removeEventListener('touchmove', handleDragMove, true);
      window.removeEventListener('touchend', handleDragEnd, true);
    };
  }, [isMounted, isDragging, handleDragMove, handleDragEnd]);
  
  // 点击事件处理
  const handleIslandClick = useCallback(() => {
    if (hasMovedRef.current) return;
    setIsExpanded(prev => !prev);
  }, []);
  
  // 点击头像跳转到音乐上传页面
  const handleAvatarClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    router.push('/music');
  }, [router]);
  
  // 播放控制
  const handlePlayPause = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    togglePlay();
  }, [togglePlay]);
  
  const handleNext = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    nextTrack();
  }, [nextTrack]);
  
  const handlePrev = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    prevTrack();
  }, [prevTrack]);
  
  // 进度百分比
  const progressPercent = duration ? (progress / duration) * 100 : 0;
  
  // 文字显示宽度
  const textWidth = isExpanded ? 150 : 50;
  
  // 条件性return - 在所有hooks之后
  const shouldHide = !isMounted || pathname === '/music';
  
  // 收起状态
  if (!shouldHide && isCollapsed) {
    return (
      <>
        <style jsx global>{`
          @keyframes wave {
            0%, 100% { transform: scaleY(0.3); }
            50% { transform: scaleY(1); }
          }
        `}</style>
        <div
          onClick={() => setIsCollapsed(false)}
          className="fixed z-[9999] cursor-pointer"
          style={{
            left: position.x,
            top: position.y,
          }}
        >
          <div className="w-12 h-12 bg-black rounded-full flex items-center justify-center shadow-xl">
            <Icons.Music size={20} className="text-white" />
          </div>
        </div>
      </>
    );
  }
  
  // 隐藏或主渲染
  return (
    <>
      <style jsx global>{`
        @keyframes wave {
          0%, 100% { transform: scaleY(0.3); }
          50% { transform: scaleY(1); }
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateX(10px); }
          to { opacity: 1; transform: translateX(0); }
        }
        @keyframes marquee {
          0% { transform: translateX(0); }
          100% { transform: translateX(-50%); }
        }
        .animate-marquee {
          animation: marquee 8s linear infinite;
        }
      `}</style>
      
      {!shouldHide && (
        <div
          ref={islandRef}
          onMouseDown={handleDragStart}
          onTouchStart={handleDragStart}
          onClick={handleIslandClick}
          className="fixed z-[9999] select-none group"
          style={{
            left: position.x,
            top: position.y,
            cursor: isDragging ? 'grabbing' : 'grab',
            touchAction: 'none',
            transform: isDragging ? 'scale(1.02)' : 'scale(1)',
            transition: isDragging ? 'none' : 'transform 0.2s ease',
          }}
        >
          <div
            className={`relative overflow-hidden transition-all duration-300 ease-out ${isDragging ? 'shadow-2xl' : 'shadow-xl'}`}
            style={{
              width: isExpanded ? 320 : 140,
              height: 56,
              borderRadius: 28,
              background: 'linear-gradient(135deg, #1a1a1a 0%, #2d2d2d 100%)',
              backdropFilter: 'blur(20px)',
              WebkitBackdropFilter: 'blur(20px)',
            }}
          >
            {/* 内容区域 */}
            <div className="h-full flex items-center px-2 gap-2">
              {/* 左侧：进度环和头像 */}
              <div 
                className="relative flex-shrink-0 cursor-pointer"
                onClick={handleAvatarClick}
              >
                <ProgressRing progress={progressPercent} size={44} strokeWidth={3} />
                <div className="absolute inset-0 flex items-center justify-center">
                  {currentTrack ? (
                    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-purple-500 to-pink-500 flex items-center justify-center overflow-hidden">
                      {isPlaying ? (
                        <AudioWave />
                      ) : (
                        <Icons.Music size={16} className="text-white" />
                      )}
                    </div>
                  ) : (
                    <div className="w-9 h-9 rounded-full bg-gray-700 flex items-center justify-center">
                      <Icons.Music size={16} className="text-[#6b7280]" />
                    </div>
                  )}
                </div>
              </div>
              
              {/* 中间：音乐信息 */}
              <div className="flex-1 min-w-0 overflow-hidden">
                {currentTrack ? (
                  <div style={{ animation: isExpanded ? 'fadeIn 0.2s ease-out' : 'none' }}>
                    <MarqueeText text={currentTrack.title} width={textWidth} />
                    {isExpanded && (
                      <p className="text-[#6b7280] text-xs truncate mt-0.5">
                        {currentTrack.artist}
                      </p>
                    )}
                  </div>
                ) : (
                  <p 
                    className="text-[#6b7280] text-sm cursor-pointer hover:text-white transition-colors"
                    onClick={handleAvatarClick}
                  >
                    点击选择音乐
                  </p>
                )}
              </div>
              
              {/* 右侧：控制按钮（展开时显示） */}
              {isExpanded && currentTrack && (
                <div className="flex items-center gap-1 pr-2" style={{ animation: 'fadeIn 0.2s ease-out' }}>
                  <button
                    onClick={handlePrev}
                    className="w-8 h-8 flex items-center justify-center text-white/70 hover:text-white hover:bg-[#181b22]/10 rounded-full transition-colors"
                  >
                    <Icons.SkipPrevious />
                  </button>
                  <button
                    onClick={handlePlayPause}
                    className="w-9 h-9 flex items-center justify-center bg-[#181b22] text-black rounded-full hover:bg-[#2d323c] transition-colors"
                  >
                    {isPlaying ? <Icons.Pause size={16} /> : <Icons.Play size={16} />}
                  </button>
                  <button
                    onClick={handleNext}
                    className="w-8 h-8 flex items-center justify-center text-white/70 hover:text-white hover:bg-[#181b22]/10 rounded-full transition-colors"
                  >
                    <Icons.SkipNext />
                  </button>
                </div>
              )}
              
              {/* 收起状态：播放按钮 */}
              {!isExpanded && currentTrack && (
                <button
                  onClick={handlePlayPause}
                  className="w-8 h-8 flex items-center justify-center text-white mr-1"
                >
                  {isPlaying ? <Icons.Pause size={18} /> : <Icons.Play size={18} />}
                </button>
              )}
            </div>
            
            {/* 收起按钮 */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                setIsCollapsed(true);
              }}
              className="absolute top-1 right-1 w-5 h-5 flex items-center justify-center text-[#9ca3af] hover:text-white rounded-full hover:bg-[#181b22]/10 transition-colors opacity-0 group-hover:opacity-100"
            >
              <Icons.X size={12} />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
