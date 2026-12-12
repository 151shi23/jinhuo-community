'use client';

import { useEffect } from 'react';

/**
 * 全局在线心跳组件
 * 挂载在根布局：用户登录后，无论停留在哪个页面都会持续上报心跳，
 * 保证在线人数统计准确（修复只有首页才心跳导致的人数波动问题）。
 */
export default function OnlineHeartbeat() {
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | null = null;
    let stopped = false;

    const sendHeartbeat = async () => {
      if (stopped || typeof window === 'undefined') return;
      // 页面不可见时跳过，避免后台标签页刷心跳
      if (document.visibilityState === 'hidden') return;

      try {
        const userStr = localStorage.getItem('user');
        if (!userStr) return;
        const user = JSON.parse(userStr);
        const userId = user?.id;
        if (!userId) return;
        await fetch('/api/online-users', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${user.token || localStorage.getItem('token') || ''}`,
          },
          body: JSON.stringify({ userId }),
        });
      } catch {
        // 心跳失败静默忽略
      }
    };

    // 立即上报一次 + 每 60s 心跳
    sendHeartbeat();
    timer = setInterval(sendHeartbeat, 60_000);

    // 页面重新可见时立即补一次心跳
    const onVisible = () => {
      if (document.visibilityState === 'visible') sendHeartbeat();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      stopped = true;
      if (timer) clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  return null;
}
