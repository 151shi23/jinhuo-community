'use client';

import { useEffect, useState, useRef, ReactNode } from 'react';
import { usePathname } from 'next/navigation';

interface PageTransitionProps {
  children: ReactNode;
}

export default function PageTransition({ children }: PageTransitionProps) {
  const pathname = usePathname();
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [displayChildren, setDisplayChildren] = useState(children);
  const prevPathRef = useRef(pathname);

  useEffect(() => {
    if (prevPathRef.current !== pathname) {
      // 页面切换开始
      setIsTransitioning(true);
      
      // 短暂延迟后切换内容
      const timer = setTimeout(() => {
        setDisplayChildren(children);
        prevPathRef.current = pathname;
        
        // 内容切换后开始进入动画
        requestAnimationFrame(() => {
          setIsTransitioning(false);
        });
      }, 50);
      
      return () => clearTimeout(timer);
    } else {
      setDisplayChildren(children);
    }
  }, [pathname, children]);

  return (
    <div
      className={`
        min-h-screen
        ${isTransitioning 
          ? 'opacity-0 translate-x-2' 
          : 'opacity-100 translate-x-0'
        }
      `}
      style={{
        transition: 'all 300ms cubic-bezier(0.23, 1, 0.32, 1)',
      }}
    >
      {displayChildren}
    </div>
  );
}
