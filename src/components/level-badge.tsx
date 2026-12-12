'use client';

import React from 'react';
import { getLevelByExperience, getLevelProgress } from '@/lib/level-system';

interface LevelBadgeProps {
  points: number;
  showProgress?: boolean;
  size?: 'small' | 'medium' | 'large';
  showIcon?: boolean;
  showName?: boolean;
}

export default function LevelBadge({
  points,
  showProgress = false,
  size = 'medium',
  showIcon = true,
  showName = true
}: LevelBadgeProps) {
  const level = getLevelByExperience(points);
  const progress = getLevelProgress(points);

  const sizeClasses = {
    small: {
      text: 'text-xs',
      padding: 'px-1.5 py-0.5',
      icon: 'text-xs',
    },
    medium: {
      text: 'text-xs',
      padding: 'px-2 py-0.5',
      icon: 'text-sm',
    },
    large: {
      text: 'text-sm',
      padding: 'px-3 py-1',
      icon: 'text-base',
    },
  };

  const currentSize = sizeClasses[size];

  return (
    <div className="flex flex-col items-start gap-1">
      <div
        className={`inline-flex items-center gap-1 rounded ${currentSize.padding} ${level.bgColor} ${level.borderColor} border font-bold ${level.color} ${currentSize.text}`}
        title={level.description}
      >
        {/* 等级图标 */}
        {showIcon && <span className={currentSize.icon}>{level.icon}</span>}
        {/* 等级名称 */}
        {showName && <span>{level.name}</span>}
      </div>

      {/* 进度条 */}
      {showProgress && level.level < 6 && (
        <div className="w-full max-w-[60px] h-1.5 bg-gray-200 rounded-full overflow-hidden">
          <div
            className={`h-full transition-all duration-300 ${level.bgColor.replace('to-gray-200', 'to-gray-400').replace('to-emerald-200', 'to-emerald-500').replace('to-sky-200', 'to-sky-500').replace('to-pink-200', 'to-pink-500').replace('to-amber-200', 'to-amber-500').replace('to-rose-200', 'to-rose-500')}`}
            style={{ width: `${progress}%` }}
          />
        </div>
      )}
    </div>
  );
}
