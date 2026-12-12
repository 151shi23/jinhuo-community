'use client';

import { useState, useEffect, ReactNode, useCallback } from 'react';
import { MusicProvider } from './MusicContext';
import MusicIsland from './MusicIsland';

interface MusicWrapperProps {
  children: ReactNode;
}

export const MUSIC_FLOATING_ENABLED_KEY = 'musicFloatingEnabled';

export default function MusicWrapper({ children }: MusicWrapperProps) {
  const [userId, setUserId] = useState<number | undefined>(undefined);
  const [floatingEnabled, setFloatingEnabled] = useState(false); // 改为默认关闭
  const [isInitialized, setIsInitialized] = useState(false);

  // 获取用户ID的函数
  const loadUserId = useCallback(() => {
    try {
      const userStr = localStorage.getItem('user');
      if (userStr) {
        const user = JSON.parse(userStr);
        setUserId(user.id);
      } else {
        setUserId(undefined);
      }
    } catch {
      setUserId(undefined);
    }
  }, []);

  // 加载音乐悬浮球设置
  const loadFloatingSetting = useCallback(() => {
    try {
      const saved = localStorage.getItem(MUSIC_FLOATING_ENABLED_KEY);
      // 如果没有设置，默认开启
      if (saved === null) {
        setFloatingEnabled(true);
        localStorage.setItem(MUSIC_FLOATING_ENABLED_KEY, 'true');
      } else {
        setFloatingEnabled(saved === 'true');
      }
      setIsInitialized(true);
    } catch {
      setFloatingEnabled(true);
      setIsInitialized(true);
    }
  }, []);

  // 监听设置变化
  const handleStorageChange = useCallback((e: StorageEvent) => {
    if (e.key === 'user') {
      loadUserId();
    } else if (e.key === MUSIC_FLOATING_ENABLED_KEY) {
      loadFloatingSetting();
    }
  }, [loadUserId, loadFloatingSetting]);

  useEffect(() => {
    // 初始加载
    loadUserId();
    loadFloatingSetting();

    window.addEventListener('storage', handleStorageChange);

    // 定期检查用户状态（解决同一标签页登录后状态不更新的问题）
    const intervalId = setInterval(loadUserId, 1000);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
      clearInterval(intervalId);
    };
  }, [loadUserId, loadFloatingSetting, handleStorageChange]);

  // 只有在初始化完成后才渲染
  if (!isInitialized) {
    return <MusicProvider userId={userId}>{children}</MusicProvider>;
  }

  return (
    <MusicProvider userId={userId}>
      {children}
      {floatingEnabled && <MusicIsland />}
    </MusicProvider>
  );
}
