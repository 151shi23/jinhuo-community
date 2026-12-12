'use client';

import { memo } from 'react';
import { ShimmerBar, ShimmerCircle, ShimmerRect } from '@/components/loading';

interface PostSkeletonProps {
  mode?: 'list' | 'grid';
  index?: number;
}

function PostSkeleton({ mode = 'list', index = 0 }: PostSkeletonProps) {
  const delay = `${index * 80}ms`;

  if (mode === 'grid') {
    // 瀑布流/大图模式骨架屏 - 带闪光效果
    return (
      <div
        className="lg-card rounded-2xl overflow-hidden animate-skeleton-fade-in"
        style={{ animationDelay: delay }}
      >
        {/* 图片区域 - 带渐变闪光 */}
        <ShimmerRect aspectRatio="aspect-video" className="rounded-none" />
        
        {/* 内容区域 */}
        <div className="p-4">
          {/* 标签 */}
          <div className="flex gap-2 mb-3">
            <ShimmerBar height="h-5" width="3rem" rounded="full" />
            <ShimmerBar height="h-5" width="4rem" rounded="full" />
          </div>
          
          {/* 标题 */}
          <div className="space-y-2 mb-3">
            <ShimmerBar height="h-4" width="100%" />
            <ShimmerBar height="h-4" width="75%" />
          </div>
          
          {/* 底部信息 */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShimmerCircle size="w-6 h-6" />
              <ShimmerBar height="h-3" width="4rem" rounded="full" />
            </div>
            <div className="flex items-center gap-3">
              <ShimmerBar height="h-3" width="2rem" rounded="full" />
              <ShimmerBar height="h-3" width="2rem" rounded="full" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 列表模式骨架屏 - 带闪光效果
  return (
    <div
      className="lg-card rounded-2xl overflow-hidden animate-skeleton-fade-in"
      style={{ animationDelay: delay }}
    >
      {/* 标签行 */}
      <div className="flex items-center gap-1.5 px-4 pt-3 pb-2">
        <ShimmerBar height="h-5" width="3rem" rounded="full" />
        <ShimmerBar height="h-5" width="2.5rem" rounded="full" />
      </div>
      
      {/* 内容区域 */}
      <div className="px-4 pb-3">
        {/* 标题 */}
        <div className="space-y-2 mb-2">
          <ShimmerBar height="h-4" width="100%" />
          <ShimmerBar height="h-4" width="66%" />
        </div>
        
        {/* 描述 */}
        <div className="space-y-1.5">
          <ShimmerBar height="h-3" width="100%" />
          <ShimmerBar height="h-3" width="80%" />
        </div>
      </div>
      
      {/* 图片区域 */}
      <ShimmerRect aspectRatio="aspect-[21/9]" className="rounded-none" />
      
      {/* 底部信息 */}
      <div className="flex items-center justify-between px-4 py-3">
        <div className="flex items-center gap-2">
          <ShimmerCircle size="w-6 h-6" />
          <ShimmerBar height="h-3" width="3rem" rounded="full" />
          <ShimmerBar height="h-3" width="4rem" rounded="full" />
        </div>
        <div className="flex items-center gap-3">
          <ShimmerBar height="h-3" width="2rem" rounded="full" />
          <ShimmerBar height="h-3" width="2rem" rounded="full" />
        </div>
      </div>
    </div>
  );
}

// 多个骨架屏
export function PostSkeletonList({ count = 3, mode = 'list' }: { count?: number; mode?: 'list' | 'grid' }) {
  return (
    <div className={mode === 'grid' ? 'grid grid-cols-2 gap-3' : 'space-y-3'}>
      {Array.from({ length: count }).map((_, i) => (
        <PostSkeleton key={i} mode={mode} index={i} />
      ))}
    </div>
  );
}

export default memo(PostSkeleton);
