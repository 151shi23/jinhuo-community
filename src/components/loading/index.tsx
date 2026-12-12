'use client';

import { memo, useEffect, useState } from 'react';

// ============== 页面级加载动画 ==============
// 用于页面初始加载，展示品牌感的加载体验
interface PageLoaderProps {
  text?: string;
  variant?: 'default' | 'minimal' | 'fullscreen';
}

export function PageLoader({ text = '加载中', variant = 'default' }: PageLoaderProps) {
  const [dots, setDots] = useState('');

  useEffect(() => {
    const interval = setInterval(() => {
      setDots(prev => prev.length >= 3 ? '' : prev + '.');
    }, 400);
    return () => clearInterval(interval);
  }, []);

  if (variant === 'fullscreen') {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-br from-gray-50 via-white to-gray-50">
        <div className="flex flex-col items-center gap-6">
          {/* 动态光环 */}
          <div className="relative">
            <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-amber-400 via-rose-400 to-violet-500 animate-loading-ring" />
            <div className="absolute inset-1 rounded-full bg-[#181b22] flex items-center justify-center">
              <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-gray-900 to-gray-700 animate-loading-pulse" />
            </div>
          </div>
          <div className="text-center">
            <p className="text-sm font-medium text-[#e5e7eb]">{text}<span className="inline-block w-6 text-left">{dots}</span></p>
            <p className="text-xs text-[#6b7280] mt-1">正在准备内容</p>
          </div>
        </div>
      </div>
    );
  }

  if (variant === 'minimal') {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="flex items-center gap-3">
          <div className="flex gap-1">
            <span className="w-2 h-2 rounded-full bg-amber-400 animate-loading-bounce" style={{ animationDelay: '0ms' }} />
            <span className="w-2 h-2 rounded-full bg-rose-400 animate-loading-bounce" style={{ animationDelay: '150ms' }} />
            <span className="w-2 h-2 rounded-full bg-violet-400 animate-loading-bounce" style={{ animationDelay: '300ms' }} />
          </div>
          <span className="text-sm text-[#9ca3af]">{text}</span>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center py-16">
      <div className="flex flex-col items-center gap-4">
        {/* 三色旋转环 */}
        <div className="relative w-12 h-12">
          <div className="absolute inset-0 rounded-full border-2 border-transparent border-t-amber-400 animate-spin" />
          <div className="absolute inset-1 rounded-full border-2 border-transparent border-t-rose-400 animate-spin" style={{ animationDuration: '1.2s', animationDirection: 'reverse' }} />
          <div className="absolute inset-2 rounded-full border-2 border-transparent border-t-violet-400 animate-spin" style={{ animationDuration: '1.5s' }} />
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-2 h-2 rounded-full bg-gray-900 animate-loading-pulse" />
          </div>
        </div>
        <p className="text-sm text-[#9ca3af]">{text}<span className="inline-block w-6 text-left">{dots}</span></p>
      </div>
    </div>
  );
}

// ============== 内容加载指示器 ==============
// 用于列表、卡片等内容区域的加载状态
interface ContentLoaderProps {
  size?: 'sm' | 'md' | 'lg';
  color?: 'default' | 'brand' | 'white';
  text?: string;
  className?: string;
}

export function ContentLoader({ size = 'md', color = 'default', text, className = '' }: ContentLoaderProps) {
  const sizeMap = {
    sm: 'w-5 h-5',
    md: 'w-8 h-8',
    lg: 'w-12 h-12',
  };

  const colorMap = {
    default: {
      ring1: 'border-t-gray-900',
      ring2: 'border-t-amber-500',
      dot: 'bg-gray-900',
    },
    brand: {
      ring1: 'border-t-amber-500',
      ring2: 'border-t-rose-500',
      dot: 'bg-amber-500',
    },
    white: {
      ring1: 'border-t-white',
      ring2: 'border-t-white/60',
      dot: 'bg-[#181b22]',
    },
  };

  const colors = colorMap[color];

  return (
    <div className={`flex items-center justify-center ${text ? 'gap-3' : ''} ${className}`}>
      <div className={`relative ${sizeMap[size]}`}>
        <div className={`absolute inset-0 rounded-full border-2 border-transparent ${colors.ring1} animate-spin`} />
        <div className={`absolute inset-0.5 rounded-full border-2 border-transparent ${colors.ring2} animate-spin`} style={{ animationDuration: '1.2s', animationDirection: 'reverse' }} />
        <div className="absolute inset-0 flex items-center justify-center">
          <div className={`w-1.5 h-1.5 rounded-full ${colors.dot} animate-loading-pulse`} />
        </div>
      </div>
      {text && <span className="text-sm text-[#9ca3af]">{text}</span>}
    </div>
  );
}

// ============== 弹跳点加载器 ==============
// 用于按钮、操作反馈等场景
interface DotsLoaderProps {
  size?: 'sm' | 'md';
  color?: 'gray' | 'white' | 'brand';
  className?: string;
}

export function DotsLoader({ size = 'sm', color = 'gray', className = '' }: DotsLoaderProps) {
  const sizeMap = {
    sm: 'w-1.5 h-1.5',
    md: 'w-2 h-2',
  };

  const colorMap = {
    gray: ['bg-gray-400', 'bg-[#0f1117]0', 'bg-gray-600'],
    white: ['bg-[#181b22]/60', 'bg-[#181b22]/80', 'bg-[#181b22]'],
    brand: ['bg-amber-400', 'bg-rose-400', 'bg-violet-400'],
  };

  const colors = colorMap[color];

  return (
    <div className={`flex items-center gap-1 ${className}`}>
      {colors.map((c, i) => (
        <span
          key={i}
          className={`${sizeMap[size]} rounded-full ${c} animate-loading-bounce`}
          style={{ animationDelay: `${i * 150}ms` }}
        />
      ))}
    </div>
  );
}

// ============== 骨架屏闪光条 ==============
// 用于骨架屏中的闪光效果
interface ShimmerBarProps {
  className?: string;
  width?: string;
  height?: string;
  rounded?: 'sm' | 'md' | 'lg' | 'full';
}

export function ShimmerBar({ className = '', width, height = 'h-4', rounded = 'md' }: ShimmerBarProps) {
  const roundedMap = {
    sm: 'rounded',
    md: 'rounded-md',
    lg: 'rounded-lg',
    full: 'rounded-full',
  };

  return (
    <div
      className={`${height} ${roundedMap[rounded]} bg-gradient-to-r from-gray-100 via-gray-200 to-gray-100 bg-[length:200%_100%] animate-shimmer ${className}`}
      style={{ width }}
    />
  );
}

// ============== 骨架屏圆形 ==============
interface ShimmerCircleProps {
  size?: string;
  className?: string;
}

export function ShimmerCircle({ size = 'w-10 h-10', className = '' }: ShimmerCircleProps) {
  return (
    <div
      className={`${size} rounded-full bg-gradient-to-r from-gray-100 via-gray-200 to-gray-100 bg-[length:200%_100%] animate-shimmer ${className}`}
    />
  );
}

// ============== 骨架屏矩形 ==============
interface ShimmerRectProps {
  className?: string;
  aspectRatio?: string;
}

export function ShimmerRect({ className = '', aspectRatio = 'aspect-video' }: ShimmerRectProps) {
  return (
    <div
      className={`${aspectRatio} rounded-xl bg-gradient-to-r from-gray-100 via-gray-200 to-gray-100 bg-[length:200%_100%] animate-shimmer ${className}`}
    />
  );
}

// ============== 列表骨架屏 ==============
interface ListSkeletonProps {
  count?: number;
  className?: string;
}

export function ListSkeleton({ count = 3, className = '' }: ListSkeletonProps) {
  return (
    <div className={`space-y-3 ${className}`}>
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="lg-card rounded-xl p-4"
          style={{ animationDelay: `${i * 80}ms` }}
        >
          <div className="flex items-center gap-3 mb-3">
            <ShimmerCircle size="w-8 h-8" />
            <div className="flex-1 space-y-2">
              <ShimmerBar height="h-3" width="40%" rounded="full" />
              <ShimmerBar height="h-2" width="25%" rounded="full" />
            </div>
          </div>
          <div className="space-y-2">
            <ShimmerBar height="h-4" width="90%" />
            <ShimmerBar height="h-4" width="70%" />
          </div>
        </div>
      ))}
    </div>
  );
}

// ============== 卡片网格骨架屏 ==============
interface GridSkeletonProps {
  count?: number;
  cols?: 2 | 3 | 4;
  className?: string;
}

export function GridSkeleton({ count = 4, cols = 2, className = '' }: GridSkeletonProps) {
  const colsMap = {
    2: 'grid-cols-2',
    3: 'grid-cols-3',
    4: 'grid-cols-4',
  };

  return (
    <div className={`grid ${colsMap[cols]} gap-4 ${className}`}>
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="lg-card rounded-xl overflow-hidden"
          style={{ animationDelay: `${i * 80}ms` }}
        >
          <ShimmerRect aspectRatio="aspect-video" className="rounded-none" />
          <div className="p-4 space-y-3">
            <ShimmerBar height="h-4" width="80%" />
            <ShimmerBar height="h-3" width="60%" />
            <div className="flex items-center gap-2 pt-2">
              <ShimmerCircle size="w-5 h-5" />
              <ShimmerBar height="h-2" width="30%" rounded="full" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

// ============== 操作加载按钮 ==============
// 用于按钮点击后的加载状态
interface ActionButtonLoaderProps {
  text?: string;
  variant?: 'primary' | 'secondary' | 'ghost';
  className?: string;
}

export function ActionButtonLoader({ text = '处理中', variant = 'primary', className = '' }: ActionButtonLoaderProps) {
  const variantMap = {
    primary: 'bg-gray-900 text-white',
    secondary: 'bg-[#23272f] text-[#e5e7eb]',
    ghost: 'bg-transparent text-[#9ca3af]',
  };

  return (
    <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg ${variantMap[variant]} ${className}`}>
      <DotsLoader size="sm" color={variant === 'primary' ? 'white' : 'gray'} />
      <span className="text-sm">{text}</span>
    </div>
  );
}

// ============== 脉冲加载器 ==============
// 用于头像、图片等圆形内容的加载
interface PulseLoaderProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function PulseLoader({ size = 'md', className = '' }: PulseLoaderProps) {
  const sizeMap = {
    sm: 'w-8 h-8',
    md: 'w-12 h-12',
    lg: 'w-16 h-16',
  };

  return (
    <div className={`relative ${sizeMap[size]} ${className}`}>
      <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-amber-400 via-rose-400 to-violet-500 animate-loading-ring" />
      <div className="absolute inset-1 rounded-full bg-[#181b22]" />
      <div className="absolute inset-2 rounded-full bg-gradient-to-tr from-gray-200 to-gray-100 animate-loading-pulse" />
    </div>
  );
}

// ============== 进度条加载 ==============
interface ProgressLoaderProps {
  progress?: number;
  showPercent?: boolean;
  className?: string;
}

export function ProgressLoader({ progress, showPercent = false, className = '' }: ProgressLoaderProps) {
  return (
    <div className={`w-full ${className}`}>
      <div className="h-1.5 bg-[#23272f] rounded-full overflow-hidden">
        {progress !== undefined ? (
          <div
            className="h-full bg-gradient-to-r from-amber-400 via-rose-400 to-violet-500 rounded-full transition-all duration-300"
            style={{ width: `${Math.min(100, Math.max(0, progress))}%` }}
          />
        ) : (
          <div className="h-full w-1/3 bg-gradient-to-r from-amber-400 via-rose-400 to-violet-500 rounded-full animate-loading-progress" />
        )}
      </div>
      {showPercent && progress !== undefined && (
        <p className="text-xs text-[#6b7280] mt-1 text-right">{Math.round(progress)}%</p>
      )}
    </div>
  );
}

// ============== 导出所有组件 ==============
export default {
  PageLoader,
  ContentLoader,
  DotsLoader,
  ShimmerBar,
  ShimmerCircle,
  ShimmerRect,
  ListSkeleton,
  GridSkeleton,
  ActionButtonLoader,
  PulseLoader,
  ProgressLoader,
};
