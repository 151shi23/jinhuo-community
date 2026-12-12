'use client';

import { useState, useCallback, useRef, useEffect } from 'react';

interface PullToRefreshProps {
  onRefresh: () => Promise<void>;
  children: React.ReactNode;
  disabled?: boolean;
}

export default function PullToRefresh({ onRefresh, children, disabled = false }: PullToRefreshProps) {
  const [isPulling, setIsPulling] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [pullDistance, setPullDistance] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const startY = useRef(0);
  const currentY = useRef(0);

  const threshold = 80; // 触发刷新的下拉距离

  const handleTouchStart = useCallback((e: TouchEvent) => {
    if (disabled || isRefreshing) return;
    
    const container = containerRef.current;
    if (!container || container.scrollTop > 0) return;
    
    startY.current = e.touches[0].clientY;
    setIsPulling(true);
  }, [disabled, isRefreshing]);

  const handleTouchMove = useCallback((e: TouchEvent) => {
    if (!isPulling || disabled || isRefreshing) return;
    
    const container = containerRef.current;
    if (!container || container.scrollTop > 0) {
      setIsPulling(false);
      setPullDistance(0);
      return;
    }
    
    currentY.current = e.touches[0].clientY;
    const distance = Math.max(0, currentY.current - startY.current);
    
    // 添加阻尼效果
    const dampedDistance = distance * 0.4;
    setPullDistance(Math.min(dampedDistance, threshold * 1.5));
  }, [isPulling, disabled, isRefreshing]);

  const handleTouchEnd = useCallback(async () => {
    if (!isPulling || disabled || isRefreshing) return;
    
    if (pullDistance >= threshold) {
      setIsRefreshing(true);
      try {
        await onRefresh();
      } finally {
        setIsRefreshing(false);
      }
    }
    
    setIsPulling(false);
    setPullDistance(0);
  }, [isPulling, disabled, isRefreshing, pullDistance, onRefresh]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    container.addEventListener('touchstart', handleTouchStart, { passive: true });
    container.addEventListener('touchmove', handleTouchMove, { passive: true });
    container.addEventListener('touchend', handleTouchEnd);

    return () => {
      container.removeEventListener('touchstart', handleTouchStart);
      container.removeEventListener('touchmove', handleTouchMove);
      container.removeEventListener('touchend', handleTouchEnd);
    };
  }, [handleTouchStart, handleTouchMove, handleTouchEnd]);

  const progress = Math.min(pullDistance / threshold, 1);
  const indicatorOpacity = Math.min(pullDistance / 40, 1);

  return (
    <div ref={containerRef} className="relative overflow-y-auto h-full">
      {/* 下拉刷新指示器 */}
      {(isPulling || isRefreshing) && (
        <div
          className="absolute top-0 left-0 right-0 flex items-center justify-center overflow-hidden transition-all duration-200 z-10"
          style={{
            height: isRefreshing ? 50 : pullDistance,
            opacity: indicatorOpacity,
          }}
        >
          <div
            className={`flex flex-col items-center ${isRefreshing ? 'animate-pulse' : ''}`}
            style={{
              transform: `rotate(${progress * 360}deg)`,
              transition: isRefreshing ? 'none' : 'transform 0.2s',
            }}
          >
            {/* 刷新图标 */}
            <svg
              className="w-6 h-6 text-[#6b7280]"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
            {pullDistance >= threshold && !isRefreshing && (
              <span className="text-xs text-[#9ca3af] mt-1">松开刷新</span>
            )}
          </div>
        </div>
      )}

      {/* 刷新中遮罩 */}
      {isRefreshing && (
        <div className="sticky top-0 left-0 right-0 h-12 flex items-center justify-center lg-topbar z-20">
          <div className="flex items-center gap-2">
            <div className="w-5 h-5 border-2 border-[#2d323c] border-t-gray-600 rounded-full animate-spin" />
            <span className="text-sm text-[#9ca3af]">刷新中...</span>
          </div>
        </div>
      )}

      {children}
    </div>
  );
}
