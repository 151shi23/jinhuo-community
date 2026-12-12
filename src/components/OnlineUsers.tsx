'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';

interface OnlineUsersProps {
  userId?: number;
  className?: string;
}

// 在线用户图标组件
function UsersIcon({ size = 14, className = '' }: { size?: number; className?: string }) {
  return (
    <svg 
      xmlns="http://www.w3.org/2000/svg" 
      width={size} 
      height={size} 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round"
      className={className}
    >
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path>
      <circle cx="9" cy="7" r="4"></circle>
      <path d="M22 21v-2a4 4 0 0 0-3-3.87"></path>
      <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
    </svg>
  );
}

// 脉冲动画点
function PulseDot() {
  return (
    <span className="relative flex h-2 w-2">
      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
      <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
    </span>
  );
}

export default function OnlineUsers({ userId, className = '' }: OnlineUsersProps) {
  const router = useRouter();
  const [onlineCount, setOnlineCount] = useState<number>(0);
  const [isInitialized, setIsInitialized] = useState(false);

  // 更新心跳
  const sendHeartbeat = useCallback(async () => {
    if (!userId) return;
    
    try {
      const userStr = localStorage.getItem('user');
      let token = '';
      if (userStr) {
        try {
          const parsed = JSON.parse(userStr);
          token = parsed?.token || localStorage.getItem('token') || '';
        } catch { token = localStorage.getItem('token') || ''; }
      }
      await fetch('/api/online-users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ userId })
      });
    } catch (error) {
      console.error('心跳发送失败:', error);
    }
  }, [userId]);

  // 获取在线人数
  const fetchOnlineCount = useCallback(async () => {
    try {
      const response = await fetch('/api/online-users');
      const data = await response.json();
      
      if (data.success) {
        setOnlineCount(data.onlineCount);
        setIsInitialized(true);
      }
    } catch (error) {
      console.error('获取在线人数失败:', error);
    }
  }, []);

  // 点击跳转到在线用户页面
  const handleClick = () => {
    router.push('/online-users');
  };

  // 初始化和定时更新
  useEffect(() => {
    // 立即发送心跳和获取在线人数
    if (userId) {
      sendHeartbeat();
    }
    fetchOnlineCount();

    // 定时发送心跳（每2分钟）
    const heartbeatInterval = setInterval(() => {
      if (userId) {
        sendHeartbeat();
      }
    }, 2 * 60 * 1000);

    // 定时获取在线人数（每30秒）
    const countInterval = setInterval(() => {
      fetchOnlineCount();
    }, 30 * 1000);

    // 页面可见性变化时更新
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        if (userId) {
          sendHeartbeat();
        }
        fetchOnlineCount();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearInterval(heartbeatInterval);
      clearInterval(countInterval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [userId, sendHeartbeat, fetchOnlineCount]);

  return (
    <button 
      onClick={handleClick}
      className={`flex items-center gap-1.5 px-2.5 py-1 bg-gradient-to-r from-green-50 to-emerald-50 rounded-full border border-green-500/20 hover:from-green-100 hover:to-emerald-100 transition-all active:scale-95 ${className}`}
    >
      <PulseDot />
      <UsersIcon size={14} className="text-green-400" />
      <span className="text-xs font-medium text-green-300">
        {isInitialized ? onlineCount : '...'} 人在线
      </span>
    </button>
  );
}
