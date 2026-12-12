'use client';

import { useEffect, useState } from 'react';

interface UserAvatarProps {
  userId?: number;
  name?: string;
  username?: string;
  email?: string;
  className?: string;
  size?: 'small' | 'medium' | 'large';
}

const sizeClasses = {
  small: 'w-6 h-6 text-xs',
  medium: 'w-10 h-10 text-sm',
  large: 'w-20 h-20 text-2xl',
};

export default function UserAvatar({ userId, name, username, email, className = '', size = 'medium' }: UserAvatarProps) {
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadAvatar = async () => {
      if (!userId) {
        setLoading(false);
        return;
      }

      try {
        const response = await fetch(`/api/user/avatar/${userId}`);
        const data = await response.json();
        if (data.success && data.avatarUrl) {
          setAvatarUrl(data.avatarUrl);
        }
      } catch (error) {
        console.error(`加载头像失败 (userId: ${userId}):`, error);
      } finally {
        setLoading(false);
      }
    };

    loadAvatar();
  }, [userId]);

  const displayName = name || username || (email?.split('@')[0]) || 'U';
  const firstChar = displayName.charAt(0).toUpperCase();

  const baseSizeClass = sizeClasses[size];

  if (loading) {
    return (
      <div className={`bg-gray-200 rounded-full flex items-center justify-center ${baseSizeClass} ${className}`}>
        <div className="animate-pulse bg-gray-300 rounded-full w-full h-full"></div>
      </div>
    );
  }

  if (avatarUrl) {
    return (
      <div className={`rounded-full overflow-hidden ${baseSizeClass} ${className}`}>
        <img src={avatarUrl} alt={displayName} className="w-full h-full object-cover" />
      </div>
    );
  }

  // 默认头像（使用首字母）
  return (
    <div className={`bg-gradient-to-br from-gray-600 to-gray-700 rounded-full flex items-center justify-center text-white font-medium ${baseSizeClass} ${className}`}>
      {firstChar}
    </div>
  );
}
