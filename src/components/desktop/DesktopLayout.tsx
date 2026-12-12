'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import DesktopSidebar from './DesktopSidebar';
import DesktopRightPanel from './DesktopRightPanel';
import { PageLoader } from '@/components/loading';

interface DesktopLayoutProps {
  children: React.ReactNode;
  user?: any;
}

export default function DesktopLayout({ children, user }: DesktopLayoutProps) {
  const router = useRouter();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  if (!isMounted) {
    return <PageLoader variant="default" text="正在加载" />;
  }

  return (
    <div className="min-h-screen bg-[#080706] relative">
      {/* Ambient Aurora Light Field - gives the glass something to refract */}
      <div className="fixed inset-0 pointer-events-none z-0 lg-ambient" aria-hidden="true">
        <div className="lg-orb lg-orb-1" />
        <div className="lg-orb lg-orb-2" />
        <div className="lg-orb lg-orb-3" />
        <div className="lg-vignette" />
      </div>

      {/* Sidebar */}
      <DesktopSidebar
        user={user}
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed(!sidebarCollapsed)}
      />

      {/* Main Content Area */}
      <main
        className={`
          relative z-10
          transition-all duration-300 ease-[var(--ease-out-expo)]
          ${sidebarCollapsed ? 'ml-[72px]' : 'ml-[210px]'}
        `}
      >
        <div className="flex min-h-screen">
          {/* Center Content */}
          <div className="flex-1 min-w-0">
            {/* Top Bar - Liquid Glass */}
            <header className="lg-topbar">
              <div className="max-w-[800px] mx-auto px-6 h-14 flex items-center justify-between">
                <div className="flex items-center gap-4">
                  <h1 className="text-lg font-semibold text-[#e0dcd4]">方块社区</h1>
                </div>
                <div className="flex items-center gap-3">
                  {user ? (
                    <>
                      {/* Notifications */}
                      <button
                        onClick={() => router.push('/profile')}
                        className="lg-icon-btn relative"
                      >
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                          <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
                          <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
                        </svg>
                        {/* Notification dot */}
                        <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-[#c89b5c] rounded-full shadow-[0_0_6px_rgba(200,155,92,0.8)]" />
                      </button>

                      {/* Quick publish - Liquid Glass Amber */}
                      <button
                        onClick={() => router.push('/publish')}
                        className="lg-accent text-[13px]"
                      >
                        发布帖子
                      </button>
                    </>
                  ) : (
                    <button
                      onClick={() => {
                        localStorage.removeItem('guest_mode');
                        router.push('/login');
                      }}
                      className="lg-accent text-[13px]"
                    >
                      登录
                    </button>
                  )}
                </div>
              </div>
            </header>

            {/* Page Content */}
            <div className="max-w-[800px] mx-auto px-6 py-6">
              {children}
            </div>

            {/* Footer */}
            <footer className="border-t border-[#252218] py-6 px-6">
              <div className="max-w-[800px] mx-auto">
                <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[11px] text-[#504a42]">
                  <button onClick={() => router.push('/about')} className="hover:text-[#8a8278] transition-colors">关于我们</button>
                  <span className="text-[#252218]">·</span>
                  <button onClick={() => router.push('/rules')} className="hover:text-[#8a8278] transition-colors">社区规则</button>
                  <span className="text-[#252218]">·</span>
                  <button onClick={() => router.push('/privacy')} className="hover:text-[#8a8278] transition-colors">隐私政策</button>
                  <span className="text-[#252218]">·</span>
                  <button onClick={() => router.push('/contact')} className="hover:text-[#8a8278] transition-colors">联系我们</button>
                  <span className="text-[#252218]">·</span>
                  <button onClick={() => router.push('/feedback')} className="hover:text-[#8a8278] transition-colors">反馈建议</button>
                </div>
                <div className="text-center text-[10px] text-[#38342e] mt-3">
                  © 2024 方块社区 · 创意工坊
                </div>
              </div>
            </footer>
          </div>

          {/* Right Panel - Only show on wide screens */}
          <div className="hidden xl:block flex-shrink-0">
            <DesktopRightPanel user={user} />
          </div>
        </div>
      </main>
    </div>
  );
}
