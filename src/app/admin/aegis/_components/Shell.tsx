'use client';

/**
 * AEGIS 工作台外壳：左侧导航 + 顶栏（与原型一致）
 */
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import {
  LayoutDashboard,
  Gavel,
  Users,
  ScrollText,
  Ban,
  SlidersHorizontal,
  Radar,
  Server,
  ShieldCheck,
  ArrowLeft,
} from 'lucide-react';

const NAV = [
  { href: '/admin/aegis', label: '仪表盘', icon: LayoutDashboard },
  { href: '/admin/aegis/punishments', label: '处罚中心', icon: Gavel },
  { href: '/admin/aegis/users', label: '风险用户', icon: Users },
  { href: '/admin/aegis/events', label: '风险事件', icon: ScrollText },
  { href: '/admin/aegis/blacklist', label: '黑白名单', icon: Ban },
  { href: '/admin/aegis/rules', label: '规则配置', icon: SlidersHorizontal },
  { href: '/admin/aegis/monitor', label: '自动监控', icon: Radar },
  { href: '/admin/aegis/system', label: '系统状态', icon: Server },
];

export default function AegisShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <div className="min-h-screen bg-background text-on-surface">
      {/* 顶栏 */}
      <header className="h-14 bg-surface border-b border-outline-variant sticky top-0 z-40 flex items-center justify-between px-4 lg:px-6">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-primary text-on-primary flex items-center justify-center shrink-0">
            <ShieldCheck className="w-4.5 h-4.5" />
          </div>
          <span className="font-bold text-on-surface truncate">AEGIS 安全中心</span>
          <span className="hidden sm:inline px-1.5 py-0.5 rounded-full text-[10px] bg-primary/15 text-primary font-semibold">v2.0</span>
        </div>
        <div className="flex items-center gap-3 text-xs text-on-surface-variant">
          <span className="hidden md:inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            引擎运行中
          </span>
          <Link href="/admin" className="hover:text-on-surface transition-colors">管理后台</Link>
        </div>
      </header>

      <div className="flex">
        {/* 侧边导航 */}
        <aside className="hidden lg:flex w-56 shrink-0 bg-surface border-r border-outline-variant min-h-[calc(100vh-3.5rem)] sticky top-14 flex-col">
          <nav className="p-3 space-y-1 flex-1">
            {NAV.map((item) => {
              const active = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors ${
                    active
                      ? 'bg-surface-container text-on-surface font-semibold'
                      : 'text-on-surface-variant hover:bg-surface-container hover:text-on-surface'
                  }`}
                >
                  <Icon className={`w-4 h-4 ${active ? 'text-primary' : ''}`} />
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="p-3 border-t border-outline-variant">
            <Link
              href="/admin"
              className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs text-on-surface-variant hover:bg-surface-container hover:text-on-surface transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              返回管理后台
            </Link>
          </div>
        </aside>

        {/* 移动端顶部横向导航 */}
        <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-surface border-t border-outline-variant overflow-x-auto">
          <div className="flex p-2 gap-1 min-w-max">
            {NAV.map((item) => {
              const active = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex flex-col items-center gap-1 px-3 py-1.5 rounded-lg text-[11px] whitespace-nowrap transition-colors ${
                    active ? 'bg-surface-container text-primary font-semibold' : 'text-on-surface-variant'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </Link>
              );
            })}
          </div>
        </div>

        <main className="flex-1 min-w-0 p-4 lg:p-6 pb-24 lg:pb-6">{children}</main>
      </div>
    </div>
  );
}
