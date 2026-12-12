'use client';

import { useEffect, useState } from 'react';
import { clearAllCaches } from '@/lib/auto-clear-cache';

export default function AutoCacheCleaner() {
  const [showMessage, setShowMessage] = useState(false);
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');

  useEffect(() => {
    async function autoClearCache() {
      try {
        console.log('🧹 [AutoCacheCleaner] 开始自动清除缓存...');

        setStatus('loading');

        // 显示清除中消息
        setShowMessage(true);
        setMessage('正在清除旧版本缓存...');

        // 清除所有缓存
        const success = await clearAllCaches();

        if (success) {
          setStatus('success');
          setMessage('✅ 缓存已清除，正在加载最新版本...');
          console.log('✅ [AutoCacheCleaner] 缓存清除成功');

          // 3秒后隐藏消息
          setTimeout(() => {
            setShowMessage(false);
          }, 3000);
        } else {
          setStatus('error');
          setMessage('⚠️ 缓存清除失败，请尝试手动刷新页面');
          console.error('❌ [AutoCacheCleaner] 缓存清除失败');
        }
      } catch (error) {
        setStatus('error');
        setMessage('⚠️ 缓存清除失败，请尝试手动刷新页面');
        console.error('❌ [AutoCacheCleaner] 错误:', error);
      }
    }

    // 页面加载后自动执行
    // 使用 requestAnimationFrame 确保在下一帧执行，不阻塞渲染
    requestAnimationFrame(() => {
      autoClearCache();
    });
  }, []);

  if (!showMessage) {
    return null;
  }

  return (
    <div className="fixed top-4 right-4 z-[9999] bg-[#181b22] shadow-lg rounded-lg p-4 max-w-sm border-2 border-blue-500 animate-in fade-in slide-in-from-top-2 duration-300">
      <div className="flex items-start gap-3">
        {status === 'loading' && (
          <div className="flex-shrink-0">
            <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
          </div>
        )}
        {status === 'success' && (
          <div className="flex-shrink-0">
            <svg className="w-6 h-6 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
        )}
        {status === 'error' && (
          <div className="flex-shrink-0">
            <svg className="w-6 h-6 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </div>
        )}
        <div className="flex-1">
          <p className="text-sm font-medium text-[#f9fafb]">
            {message}
          </p>
          {status === 'error' && (
            <button
              onClick={() => window.location.reload()}
              className="mt-2 text-xs text-blue-400 hover:text-blue-300 underline"
            >
              点击刷新页面
            </button>
          )}
          {status === 'success' && (
            <p className="mt-1 text-xs text-[#9ca3af]">
              如仍有问题，请按 <kbd className="px-1.5 py-0.5 bg-[#23272f] border rounded">Ctrl</kbd> + <kbd className="px-1.5 py-0.5 bg-[#23272f] border rounded">Shift</kbd> + <kbd className="px-1.5 py-0.5 bg-[#23272f] border rounded">R</kbd> 强制刷新
            </p>
          )}
        </div>
        {status === 'success' && (
          <button
            onClick={() => setShowMessage(false)}
            className="flex-shrink-0 text-[#6b7280] hover:text-[#9ca3af]"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
}
