'use client';

import { useEffect, useState } from 'react';
import LevelBadge from './level-badge';
import UserAvatar from './user-avatar';

interface PostViewsProps {
  postId: string | number;
  className?: string;
}

interface ViewUser {
  id: number;
  username: string;
  email: string;
  experience: number;
  isAdmin?: boolean;
  viewedAt: string;
}

// 眼睛图标
function EyeIcon({ size = 14, className = '' }: { size?: number; className?: string }) {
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
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
      <circle cx="12" cy="12" r="3"></circle>
    </svg>
  );
}

// 关闭图标
function CloseIcon({ size = 20 }: { size?: number }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18"></line>
      <line x1="6" y1="6" x2="18" y2="18"></line>
    </svg>
  );
}

// 用户图标
function UsersIcon({ size = 14, className = '' }: { size?: number; className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path>
      <circle cx="9" cy="7" r="4"></circle>
      <path d="M22 21v-2a4 4 0 0 0-3-3.87"></path>
      <path d="M16 3.13a4 4 0 0 1 0 7.75"></path>
    </svg>
  );
}

// 已读用户弹窗组件
function PostViewsModal({ 
  isOpen, 
  onClose, 
  viewUsers
}: { 
  isOpen: boolean; 
  onClose: () => void;
  viewUsers: ViewUser[];
}) {
  // 处理ESC键关闭
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onClose]);

  // 阻止body滚动
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const formatViewedAt = (timestamp: string) => {
    const date = new Date(timestamp);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);
    
    if (minutes < 1) return '刚刚';
    if (minutes < 60) return `${minutes}分钟前`;
    if (hours < 24) return `${hours}小时前`;
    if (days < 7) return `${days}天前`;
    return date.toLocaleDateString('zh-CN');
  };

  // 使用数组长度作为人数，确保一致性
  const count = viewUsers.length;

  return (
    <div 
      className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-sm"
      onClick={onClose}
    >
      {/* 弹窗内容 - 使用绝对定位居中 */}
      <div 
        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-[#181b22] rounded-2xl w-[90%] max-w-sm max-h-[70vh] overflow-hidden shadow-2xl"
        onClick={e => e.stopPropagation()}
      >
        {/* 头部 */}
        <div className="sticky top-0 lg-topbar px-4 py-3 flex items-center justify-between z-10">
          <div className="flex items-center gap-2">
            <EyeIcon size={16} className="text-blue-500" />
            <h3 className="text-base font-semibold text-[#f9fafb]">
              已读用户 ({count}人)
            </h3>
          </div>
          <button 
            onClick={onClose}
            className="p-1.5 hover:bg-[#23272f] rounded-lg transition-colors"
          >
            <CloseIcon size={18} />
          </button>
        </div>
        
        {/* 用户列表 */}
        <div className="overflow-y-auto max-h-[calc(70vh-60px)]">
          {count === 0 ? (
            <div className="py-12 text-center text-[#9ca3af]">
              <UsersIcon size={32} className="mx-auto mb-2 text-[#6b7280]" />
              <p>暂无已读记录</p>
            </div>
          ) : (
            <div className="divide-y divide-[#23272f]">
              {viewUsers.map((user) => (
                <div 
                  key={`${user.id}-${user.viewedAt}`}
                  className="px-4 py-3 flex items-center gap-3 hover:bg-[#0f1117] transition-colors cursor-pointer"
                  onClick={() => {
                    onClose();
                    window.location.href = `/users/${user.id}`;
                  }}
                >
                  <UserAvatar 
                    userId={user.id} 
                    name={user.username} 
                    size="medium" 
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-medium text-[#f9fafb] truncate">
                        {user.username}
                      </span>
                      {user.isAdmin && (
                        <span className="text-[10px] px-1.5 py-0.5 bg-gray-900 text-white rounded">
                          管理员
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <LevelBadge points={user.experience} size="small" />
                      <span className="text-xs text-[#6b7280]">
                        {formatViewedAt(user.viewedAt)}
                      </span>
                    </div>
                  </div>
                  <EyeIcon size={14} className="text-[#6b7280]" />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function PostViews({ postId, className = '' }: PostViewsProps) {
  const [viewCount, setViewCount] = useState<number>(0);
  const [viewUsers, setViewUsers] = useState<ViewUser[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);

  // 初始化获取已读人数
  useEffect(() => {
    const init = async () => {
      try {
        const response = await fetch(`/api/post-views?postId=${postId}`);
        const data = await response.json();
        if (data.success) {
          setViewCount(data.viewCount || 0);
          setIsInitialized(true);
        }
      } catch (error) {
        console.error('获取已读人数失败:', error);
      }
    };
    init();
  }, [postId]);

  // 获取已读用户列表
  const fetchViewUsers = async () => {
    try {
      const response = await fetch(`/api/post-views?postId=${postId}&withUsers=true&limit=50`);
      const data = await response.json();
      
      if (data.success) {
        const users = data.viewUsers || [];
        setViewUsers(users);
        // 使用数组长度更新人数，确保一致性
        setViewCount(users.length);
      }
    } catch (error) {
      console.error('获取已读用户失败:', error);
    }
  };

  // 点击显示弹窗
  const handleClick = () => {
    setShowModal(true);
    fetchViewUsers();
  };

  // 关闭弹窗
  const handleCloseModal = () => {
    setShowModal(false);
  };

  return (
    <>
      <button 
        onClick={handleClick}
        className={`flex items-center gap-1 px-2 py-0.5 bg-blue-500/10 rounded-full border border-blue-500/20 hover:bg-blue-500/15 transition-all active:scale-95 ${className}`}
      >
        <EyeIcon size={12} className="text-blue-500" />
        <span className="text-xs font-medium text-blue-300">
          {isInitialized ? viewCount : '...'}
        </span>
      </button>

      <PostViewsModal 
        isOpen={showModal}
        onClose={handleCloseModal}
        viewUsers={viewUsers}
      />
    </>
  );
}

// 用于记录已读的钩子
export function usePostView(postId: string | number, userId?: number) {
  const recordView = async () => {
    if (!postId || !userId) return;
    
    try {
      await fetch('/api/post-views', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ postId, userId })
      });
    } catch (error) {
      console.error('记录已读失败:', error);
    }
  };

  return { recordView };
}
