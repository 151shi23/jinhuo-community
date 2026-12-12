'use client';

import { useEffect } from 'react';
import { clearCache, showCacheInfo } from '@/lib/clear-cache-client';

/**
 * 缓存辅助组件
 * 提供浏览器控制台工具函数
 * 不执行任何自动清除操作
 */
export default function CacheHelper() {
  useEffect(() => {
    // 只在开发环境或首次加载时提示
    if (process.env.NODE_ENV === 'development') {
      console.log('💡 [CacheHelper] 提示: 在浏览器控制台输入 clearCache() 可手动清除缓存');
      console.log('💡 [CacheHelper] 提示: 在浏览器控制台输入 showCacheInfo() 可查看缓存状态');
    }
  }, []);

  return null;
}
