'use client';

import { useState, useEffect, useCallback } from 'react';

const DESKTOP_BREAKPOINT = 1024;

export function useIsDesktop(breakpoint: number = DESKTOP_BREAKPOINT): boolean {
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    const check = () => setIsDesktop(window.innerWidth >= breakpoint);
    check();
    
    let timeout: NodeJS.Timeout;
    const handleResize = () => {
      clearTimeout(timeout);
      timeout = setTimeout(check, 150);
    };
    
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      clearTimeout(timeout);
    };
  }, [breakpoint]);

  return isDesktop;
}

export function useDeviceInfo() {
  const isDesktop = useIsDesktop();
  
  const getDeviceType = useCallback((): 'mobile' | 'tablet' | 'desktop' => {
    if (typeof window === 'undefined') return 'desktop';
    const width = window.innerWidth;
    if (width >= 1024) return 'desktop';
    if (width >= 768) return 'tablet';
    return 'mobile';
  }, []);

  return {
    isDesktop,
    isMobile: !isDesktop,
    deviceType: isDesktop ? 'desktop' : 'mobile',
  };
}

export { DESKTOP_BREAKPOINT };
