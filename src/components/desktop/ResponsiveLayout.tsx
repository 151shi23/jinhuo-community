'use client';

import React, { createContext, useContext, useState, useEffect, type ReactNode } from 'react';
import { useIsDesktop } from '@/hooks/use-device';
import DesktopSidebar from '@/components/desktop/DesktopSidebar';
import DesktopRightPanel from '@/components/desktop/DesktopRightPanel';
import ParticleBackground from '@/components/desktop/ParticleBackground';
import { useZhongkaoTheme } from '@/hooks/use-zhongkao-theme';
import { ZhongkaoHeaderGlow } from '@/components/zhongkao/ZhongkaoTheme';

// ====== 全局桌面布局状态 ======
interface DesktopLayoutState {
  sidebarCollapsed: boolean;
  toggleSidebar: () => void;
}

const DesktopLayoutContext = createContext<DesktopLayoutState>({
  sidebarCollapsed: false,
  toggleSidebar: () => {},
});

export const useDesktopLayout = () => useContext(DesktopLayoutContext);

// ====== ResponsiveLayout ======
interface ResponsiveLayoutProps {
  children: ReactNode;
  user?: any;
  title?: string;
  showRightPanel?: boolean;
  /** 在桌面端隐藏页面自带的 sticky header（默认 true，因为桌面端有自己的顶栏） */
  hideDesktopHeader?: boolean;
}

export default function ResponsiveLayout({
  children,
  user,
  title = '方块社区',
  showRightPanel = true,
  hideDesktopHeader = true,
}: ResponsiveLayoutProps) {
  const isDesktop = useIsDesktop();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  const zhongkao = useZhongkaoTheme();

  useEffect(() => {
    setIsMounted(true);
  }, []);

  if (!isMounted) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-[#2d323c] border-t-gray-900 rounded-full animate-spin" />
      </div>
    );
  }

  // Mobile: render children as-is
  if (!isDesktop) {
    return <>{children}</>;
  }

  // Desktop: wrap with sidebar + right panel layout
  return (
    <DesktopLayoutContext.Provider
      value={{ sidebarCollapsed, toggleSidebar: () => setSidebarCollapsed(!sidebarCollapsed) }}
    >
      <div className="min-h-screen bg-[#0f1117]">
        <ParticleBackground />

        {/* Sidebar */}
        <DesktopSidebar
          user={user}
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
        />

        {/* Main Content Area */}
        <main
          className={`
            transition-[margin] duration-300 ease-[var(--ease-out-expo)]
            ${sidebarCollapsed ? 'ml-[72px]' : 'ml-[240px]'}
          `}
        >
          <div className="flex min-h-screen">
            {/* Center Content */}
            <div className="flex-1 min-w-0">
              {/* Desktop Top Bar */}
              <header className="sticky top-0 z-30 h-14 lg-topbar" style={{ position: 'relative' }}>
                {zhongkao.isActive && <ZhongkaoHeaderGlow />}
                <div className="px-6 h-full flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
                      className="p-1.5 -ml-1.5 rounded-lg text-[#6b7280] hover:text-[#9ca3af] hover:bg-[#23272f] transition-all"
                      title={sidebarCollapsed ? '展开侧栏' : '收起侧栏'}
                    >
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                        <line x1="3" y1="6" x2="21" y2="6"/>
                        <line x1="3" y1="12" x2="21" y2="12"/>
                        <line x1="3" y1="18" x2="21" y2="18"/>
                      </svg>
                    </button>
                    <h1 className="text-[15px] font-semibold text-[#e5e7eb] tracking-tight">{title}</h1>
                  </div>
                </div>
              </header>

              {/* Page Content - with data-desktop-content for CSS targeting */}
              <div
                className="px-6 py-5"
                data-desktop-content
              >
                {children}
              </div>
            </div>

            {/* Right Panel - only on ultra-wide screens */}
            {showRightPanel && (
              <div className="hidden 2xl:block w-[300px] flex-shrink-0 py-5 pr-5">
                <DesktopRightPanel user={user} />
              </div>
            )}
          </div>
        </main>
      </div>
    </DesktopLayoutContext.Provider>
  );
}
