'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  BookOpenIcon,
  FileTextIcon,
} from '@/components/icons';
import { Puzzle } from 'lucide-react';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

interface MenuItem {
  id: string;
  label: string;
  description: string;
  icon: React.ReactNode;
  path: string;
  badge?: number;
}

interface MenuGroup {
  id: string;
  title: string;
  items: MenuItem[];
}

export default function CreationCenterPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/login');
      return;
    }
    setUser(JSON.parse(userStr));
    requestAnimationFrame(() => {
      setIsVisible(true);
    });
  }, [router]);

  const menuGroups: MenuGroup[] = [
    {
      id: 'novels',
      title: '小说创作',
      items: [
        {
          id: 'novels-center',
          label: '小说中心',
          description: '发现和阅读小说',
          icon: <BookOpenIcon size={20} />,
          path: '/novels',
        },
        {
          id: 'novels-manage',
          label: '创作中心',
          description: '管理我的小说作品',
          icon: <FileTextIcon size={20} />,
          path: '/novels/manage',
        },
      ],
    },
    {
      id: 'plugins',
      title: '插件开发',
      items: [
        {
          id: 'plugin-store',
          label: '插件商店',
          description: '扩展论坛功能',
          icon: <Puzzle size={20} />,
          path: '/plugins',
        },
        {
          id: 'my-plugins',
          label: '我的插件',
          description: '管理我的插件',
          icon: <Puzzle size={20} />,
          path: '/plugins/my',
        },
        {
          id: 'plugin-review',
          label: '插件审核',
          description: '审核待上架插件',
          icon: <Puzzle size={20} />,
          path: '/admin/plugins/review',
        },
      ],
    },
  ];

  return (
    <ResponsiveLayout user={user} title="创作中心" showRightPanel={false}>
    <div 
      className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0"
      style={{
        opacity: isVisible ? 1 : 0,
        transform: isVisible ? 'translateX(0)' : 'translateX(20px)',
        transition: 'all 0.3s ease-out',
      }}
    >
      {/* 顶部导航 */}
      <header className="lg-topbar sticky top-0 z-40">
        <div className="max-w-2xl mx-auto px-4 py-3">
          <div className="flex items-center gap-2">
            <button
              onClick={() => router.back()}
              className="p-2 hover:bg-[#23272f] rounded-full transition-colors"
            >
              <ChevronLeftIcon size={20} />
            </button>
            <h1 className="text-lg font-bold text-[#f9fafb]">创作中心</h1>
          </div>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 py-4 space-y-4">
        {menuGroups.map((group) => (
          <div key={group.id} className="lg-card rounded-2xl overflow-hidden">
            <div className="px-4 py-3 bg-[#0f1117] border-b border-[#23272f]">
              <h2 className="text-sm font-semibold text-[#e5e7eb]">{group.title}</h2>
            </div>
            <div className="divide-y divide-gray-100">
              {group.items.map((item) => (
                <button
                  key={item.id}
                  onClick={() => router.push(item.path)}
                  className="w-full px-4 py-4 flex items-center gap-3 hover:bg-[#0f1117] transition-colors"
                >
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-100 to-amber-100 flex items-center justify-center flex-shrink-0">
                    <div className="text-orange-400">
                      {item.icon}
                    </div>
                  </div>
                  <div className="flex-1 min-w-0 text-left">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-medium text-[#f9fafb]">{item.label}</h3>
                      {item.badge !== undefined && item.badge > 0 && (
                        <span className="px-2 py-0.5 bg-red-500 text-white text-[10px] font-medium rounded-full">
                          {item.badge}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#9ca3af] mt-0.5">{item.description}</p>
                  </div>
                  <ChevronRightIcon size={18} className="text-[#6b7280] flex-shrink-0" />
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* 底部导航 */}
      <BottomNavigation />
    </div>
    </ResponsiveLayout>
  );
}
