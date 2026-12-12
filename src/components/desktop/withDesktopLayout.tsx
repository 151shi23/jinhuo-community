/**
 * withDesktopLayout - HOC that wraps a page component with ResponsiveLayout.
 * 
 * On mobile: renders the page unchanged.
 * On desktop: wraps in sidebar + right panel, hides BottomNavigation,
 *             and removes pb-20 from child container for cleaner layout.
 * 
 * Usage:
 *   export default withDesktopLayout(MyPage, { title: 'Settings' });
 * 
 * Or in the page component itself:
 *   const isDesktop = useIsDesktop();
 *   return (
 *     <ResponsiveLayout user={user} title="Settings">
 *       <div className="pb-20 lg:pb-0">...</div>
 *       {!isDesktop && <BottomNavigation />}
 *     </ResponsiveLayout>
 *   );
 */

'use client';

import React from 'react';
import { useIsDesktop } from '@/hooks/use-device';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

interface DesktopLayoutOptions {
  title?: string;
  showRightPanel?: boolean;
}

export function withDesktopLayout<P extends object>(
  WrappedComponent: React.ComponentType<P>,
  options: DesktopLayoutOptions = {}
) {
  const { title = '方块社区', showRightPanel = true } = options;

  const WithDesktopLayout = (props: P) => {
    const isDesktop = useIsDesktop();

    // Extract user from props if available
    const user = (props as any).user;

    if (!isDesktop) {
      return <WrappedComponent {...props} />;
    }

    return (
      <ResponsiveLayout user={user} title={title} showRightPanel={showRightPanel}>
        <WrappedComponent {...props} />
      </ResponsiveLayout>
    );
  };

  WithDesktopLayout.displayName = `withDesktopLayout(${WrappedComponent.displayName || WrappedComponent.name || 'Component'})`;

  return WithDesktopLayout;
}
