'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { HomeIcon, ArticleIcon, PlusIcon, SearchIcon, UserIcon } from '@/components/icons';
import { useIsDesktop } from '@/hooks/use-device';
import { useZhongkaoTheme } from '@/hooks/use-zhongkao-theme';
import { ZhongkaoBottomNavGlow } from '@/components/zhongkao/ZhongkaoTheme';

interface NavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  path: string;
}

const navItems: NavItem[] = [
  { id: 'home', label: '首页', icon: <HomeIcon size={22} />, path: '/home' },
  { id: 'categories', label: '论坛', icon: <ArticleIcon size={22} />, path: '/categories' },
  { id: 'publish', label: '发布', icon: <PlusIcon size={22} />, path: '/publish' },
  { id: 'search', label: '发现', icon: <SearchIcon size={22} />, path: '/search' },
  { id: 'profile', label: '我的', icon: <UserIcon size={22} />, path: '/profile' },
];

interface BottomNavigationProps {
  activeTab?: string;
}

export default function BottomNavigation({ activeTab }: BottomNavigationProps) {
  const isDesktop = useIsDesktop();
  const zhongkao = useZhongkaoTheme();
  const router = useRouter();
  const pathname = usePathname();
  const [pressedItem, setPressedItem] = useState<string | null>(null);
  const [isAnimating, setIsAnimating] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [scrollY, setScrollY] = useState(0);
  const [isScrolling, setIsScrolling] = useState(false);
  const scrollTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  
  // 确定当前激活的标签
  const getActiveTab = (id: string) => {
    if (activeTab) return activeTab === id;
    return pathname === navItems.find(item => item.id === id)?.path;
  };

  // 滚动监听 - 动态模糊效果
  useEffect(() => {
    const handleScroll = () => {
      setScrollY(window.scrollY);
      setIsScrolling(true);
      
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }
      scrollTimeoutRef.current = setTimeout(() => {
        setIsScrolling(false);
      }, 150);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    
    // 入场动画
    requestAnimationFrame(() => {
      setIsVisible(true);
    });
    
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (scrollTimeoutRef.current) {
        clearTimeout(scrollTimeoutRef.current);
      }
    };
  }, []);

  // 创建涟漪效果
  const createRipple = useCallback((e: React.MouseEvent<HTMLElement>, itemId: string) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2;
    const x = e.clientX - rect.left - size / 2;
    const y = e.clientY - rect.top - size / 2;
    
    const ripple = document.createElement('span');
    ripple.style.cssText = `
      position: absolute;
      width: ${size}px;
      height: ${size}px;
      left: ${x}px;
      top: ${y}px;
      border-radius: 50%;
      background: rgba(0, 0, 0, 0.08);
      transform: scale(0);
      animation: rippleExpand 0.5s cubic-bezier(0.16, 1, 0.3, 1) forwards;
      pointer-events: none;
    `;
    
    (e.currentTarget as HTMLElement).appendChild(ripple);
    ripple.addEventListener('animationend', () => ripple.remove());
  }, []);

  const handleNavClick = (item: NavItem, e: React.MouseEvent<HTMLElement>) => {
    createRipple(e, item.id);
    
    // 访客模式下限制访问的页面
    const guestMode = localStorage.getItem('guest_mode');
    const userStr = localStorage.getItem('user');
    const isGuest = guestMode === 'true' && !userStr;
    const restrictedPaths = ['/publish', '/profile'];
    
    if (isGuest && restrictedPaths.includes(item.path)) {
      localStorage.removeItem('guest_mode');
      router.push('/login');
      return;
    }
    
    // 发布按钮特殊处理
    if (item.id === 'publish') {
      setIsAnimating(true);
      setTimeout(() => {
        setIsAnimating(false);
        router.push(item.path);
      }, 200);
      return;
    }
    
    // 延迟跳转以显示动画
    setTimeout(() => router.push(item.path), 100);
  };

  // 桌面端不渲染底部导航
  if (isDesktop) return null;

  return (
    <nav
      className={`fixed bottom-0 left-0 right-0 z-50 safe-area-bottom lg-bottomnav transition-all duration-300 ${
        isScrolling ? 'lg-bottomnav-raised' : ''
      }`}
      style={{
        opacity: isVisible ? 1 : 0,
        transform: isVisible ? 'translateY(0)' : 'translateY(20px)',
        transitionProperty: 'opacity, transform',
      }}
    >
      {/* 中考主题底部导航微光线 */}
      {zhongkao.isActive && <ZhongkaoBottomNavGlow />}
      <div className="max-w-lg mx-auto">
        <div className="flex items-center justify-around h-14 px-2">
          {navItems.map((item, index) => {
            const isActive = getActiveTab(item.id);
            const isPublish = item.id === 'publish';
            const isPressed = pressedItem === item.id;
            
            return (
              <button
                key={item.id}
                onClick={(e) => handleNavClick(item, e)}
                onMouseDown={() => setPressedItem(item.id)}
                onMouseUp={() => setPressedItem(null)}
                onMouseLeave={() => setPressedItem(null)}
                onTouchStart={() => setPressedItem(item.id)}
                onTouchEnd={() => setPressedItem(null)}
                className="relative overflow-hidden flex flex-col items-center justify-center w-full h-full"
                style={{
                  opacity: isVisible ? 1 : 0,
                  transform: isVisible 
                    ? (isPressed ? 'scale(0.9)' : 'scale(1)') 
                    : 'translateY(20px) scale(0.9)',
                  transition: 'all 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)',
                  transitionDelay: `${index * 0.05}s`,
                }}
              >
                {isPublish ? (
                  // 发布按钮 - 特殊样式
                  <div 
                    className={`
                      flex items-center justify-center w-12 h-12 
                      bg-gray-900 rounded-2xl 
                      shadow-lg shadow-gray-900/25 
                      -mt-4 
                      ${isAnimating ? 'scale-90 rotate-90' : 'scale-100 rotate-0'}
                      ${isPressed ? 'scale-90' : 'scale-100'}
                    `}
                    style={{
                      boxShadow: isPressed 
                        ? '0 2px 8px rgba(0, 0, 0, 0.2)'
                        : '0 8px 24px rgba(0, 0, 0, 0.25), 0 4px 8px rgba(0, 0, 0, 0.15)',
                      transition: 'all 300ms cubic-bezier(0.34, 1.56, 0.64, 1)',
                    }}
                  >
                    <PlusIcon 
                      size={24} 
                      className="text-white transition-transform duration-300"
                      strokeWidth={2}
                    />
                  </div>
                ) : (
                  <>
                    {/* 普通导航项 */}
                    <div 
                      className={`${isActive ? 'text-[#f9fafb]' : 'text-[#6b7280]'}`}
                      style={{
                        transform: isPressed ? 'scale(0.85)' : 'scale(1)',
                        transition: 'all 200ms cubic-bezier(0.34, 1.56, 0.64, 1)',
                      }}
                    >
                      {item.icon}
                    </div>
                    <span 
                      className={`mt-0.5 text-[10px] font-medium ${isActive ? 'text-[#f9fafb]' : 'text-[#6b7280]'}`}
                      style={{
                        transform: isPressed ? 'scale(0.85)' : 'scale(1)',
                        transition: 'all 200ms cubic-bezier(0.34, 1.56, 0.64, 1)',
                      }}
                    >
                      {item.label}
                    </span>
                    
                    {/* 激活指示器 - 优化动画 */}
                    <div 
                      className={`absolute top-0 left-1/2 h-0.5 bg-gray-900 rounded-full ${
                        isActive 
                          ? 'w-8 opacity-100 -translate-x-1/2' 
                          : 'w-0 opacity-0 -translate-x-1/2'
                      }`}
                      style={{
                        transition: 'all 400ms cubic-bezier(0.34, 1.56, 0.64, 1)',
                      }}
                    />
                    
                    {/* 激活背景光晕 */}
                    {isActive && (
                      <div 
                        className="absolute inset-0 -z-10 rounded-2xl transition-opacity duration-300"
                        style={{
                          background: 'radial-gradient(circle at center, rgba(0,0,0,0.03) 0%, transparent 70%)',
                        }}
                      />
                    )}
                  </>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
