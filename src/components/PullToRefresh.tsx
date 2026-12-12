'use client';

import { useState, useRef, useCallback, useEffect, ReactNode } from 'react';

interface PullToRefreshProps {
  children: ReactNode;
  onRefresh: () => Promise<void>;
  disabled?: boolean;
}

// OriginOS 风格下拉刷新指示器
function RefreshIndicator({ progress, refreshing }: { progress: number; refreshing: boolean }) {
  const rotation = refreshing ? 0 : progress * 360;
  
  return (
    <div 
      className="flex items-center justify-center"
      style={{
        height: `${Math.min(progress * 60, 60)}px`,
        opacity: Math.min(progress * 1.5, 1),
      }}
    >
      <div 
        className={`
          w-6 h-6 border-2 border-gray-300 border-t-gray-900 rounded-full
          transition-all duration-200
          ${refreshing ? 'animate-spin' : ''}
        `}
        style={{
          transform: `rotate(${rotation}deg)`,
          transitionTimingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)',
        }}
      />
    </div>
  );
}

export default function PullToRefresh({ children, onRefresh, disabled = false }: PullToRefreshProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isPulling, setIsPulling] = useState(false);
  const [pullProgress, setPullProgress] = useState(0);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const startYRef = useRef(0);
  const pullingRef = useRef(false);

  const handleStart = useCallback((clientY: number) => {
    if (disabled || isRefreshing) return;
    
    const container = containerRef.current;
    if (!container || container.scrollTop > 0) return;
    
    startYRef.current = clientY;
    pullingRef.current = true;
    setIsPulling(true);
  }, [disabled, isRefreshing]);

  const handleMove = useCallback((clientY: number) => {
    if (!pullingRef.current || disabled || isRefreshing) return;
    
    const container = containerRef.current;
    if (!container) return;
    
    const diff = clientY - startYRef.current;
    
    if (diff > 0 && container.scrollTop <= 0) {
      // 添加阻尼效果 - 越拉越难拉
      const dampedDiff = diff * 0.4;
      const progress = Math.min(dampedDiff / 100, 1.5);
      setPullProgress(progress);
    }
  }, [disabled, isRefreshing]);

  const handleEnd = useCallback(async () => {
    if (!pullingRef.current) return;
    
    pullingRef.current = false;
    setIsPulling(false);
    
    if (pullProgress >= 1 && !isRefreshing) {
      setIsRefreshing(true);
      try {
        await onRefresh();
      } finally {
        setIsRefreshing(false);
      }
    }
    
    setPullProgress(0);
  }, [pullProgress, isRefreshing, onRefresh]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || disabled) return;

    const onTouchStart = (e: TouchEvent) => {
      handleStart(e.touches[0].clientY);
    };

    const onTouchMove = (e: TouchEvent) => {
      handleMove(e.touches[0].clientY);
    };

    const onTouchEnd = () => {
      handleEnd();
    };

    const onMouseDown = (e: MouseEvent) => {
      if (e.button === 0) {
        handleStart(e.clientY);
      }
    };

    const onMouseMove = (e: MouseEvent) => {
      handleMove(e.clientY);
    };

    const onMouseUp = () => {
      handleEnd();
    };

    container.addEventListener('touchstart', onTouchStart, { passive: true });
    container.addEventListener('touchmove', onTouchMove, { passive: true });
    container.addEventListener('touchend', onTouchEnd);
    container.addEventListener('mousedown', onMouseDown);
    container.addEventListener('mousemove', onMouseMove);
    container.addEventListener('mouseup', onMouseUp);
    container.addEventListener('mouseleave', onMouseUp);

    return () => {
      container.removeEventListener('touchstart', onTouchStart);
      container.removeEventListener('touchmove', onTouchMove);
      container.removeEventListener('touchend', onTouchEnd);
      container.removeEventListener('mousedown', onMouseDown);
      container.removeEventListener('mousemove', onMouseMove);
      container.removeEventListener('mouseup', onMouseUp);
      container.removeEventListener('mouseleave', onMouseUp);
    };
  }, [disabled, handleStart, handleMove, handleEnd]);

  return (
    <div className="relative h-full overflow-auto" ref={containerRef}>
      {/* 刷新指示器 */}
      {(isPulling || isRefreshing) && (
        <div 
          className="absolute top-0 left-0 right-0 z-10 flex justify-center overflow-hidden"
          style={{
            transition: 'height 0.2s cubic-bezier(0.23, 1, 0.32, 1)',
          }}
        >
          <RefreshIndicator progress={isRefreshing ? 1 : pullProgress} refreshing={isRefreshing} />
        </div>
      )}
      
      {/* 内容区域 - 添加下拉偏移 */}
      <div
        style={{
          transform: isPulling && pullProgress > 0 
            ? `translateY(${Math.min(pullProgress * 40, 60)}px)` 
            : 'translateY(0)',
          transition: isPulling ? 'none' : 'transform 0.2s cubic-bezier(0.23, 1, 0.32, 1)',
        }}
      >
        {children}
      </div>
    </div>
  );
}
