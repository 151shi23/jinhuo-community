'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import { triggerPluginChange } from '@/components/PluginLoader';
import {
  ChevronLeftIcon,
  XIcon,
  CheckIcon,
  DownloadIcon,
} from '@/components/icons';
import {
  Puzzle,
  Clock,
  CheckCircle,
  XCircle,
  Package,
  Power,
  PowerOff,
  Trash2,
  Eye,
  AlertCircle,
  ArrowRight,
} from 'lucide-react';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

const STATUS_COLORS: Record<string, string> = {
  pending: 'bg-amber-500/15 text-amber-300',
  approved: 'bg-green-500/15 text-green-300',
  rejected: 'bg-red-500/15 text-red-300',
  taken_down: 'bg-[#2d323c] text-[#9ca3af]',
  draft: 'bg-[#23272f] text-[#9ca3af]',
};

const STATUS_LABELS: Record<string, string> = {
  pending: '审核中',
  approved: '已上架',
  rejected: '已拒绝',
  taken_down: '已下架',
  draft: '草稿',
};

interface Plugin {
  id: number;
  slug: string;
  name: string;
  description: string;
  category: string;
  type: string;
  price: number;
  icon_url: string;
  status: string;
  install_count?: number;
  version_count?: number;
  is_enabled?: boolean;
  installed_at?: string;
  installed_version?: string;
  created_at: string;
}

const CATEGORY_LABELS: Record<string, string> = {
  ui: '界面增强',
  feature: '功能扩展',
  integration: '第三方集成',
  theme: '主题皮肤',
  security: '安全增强',
  social: '社交互动',
  media: '多媒体',
  admin: '管理工具',
  analytics: '数据分析',
  other: '其他',
};

type TabType = 'developed' | 'downloaded';
type DevelopedFilter = 'all' | 'pending' | 'approved' | 'rejected' | 'taken_down';
type DownloadedFilter = 'all' | 'enabled' | 'disabled';

export default function MyPluginsPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<TabType>('developed');
  const [developedFilter, setDevelopedFilter] = useState<DevelopedFilter>('all');
  const [downloadedFilter, setDownloadedFilter] = useState<DownloadedFilter>('all');
  
  // 数据
  const [developedPlugins, setDevelopedPlugins] = useState<{
    all: Plugin[];
    pending: Plugin[];
    approved: Plugin[];
    rejected: Plugin[];
    takenDown: Plugin[];
    counts: Record<string, number>;
  }>({ all: [], pending: [], approved: [], rejected: [], takenDown: [], counts: {} });
  
  const [downloadedPlugins, setDownloadedPlugins] = useState<{
    all: Plugin[];
    enabled: Plugin[];
    disabled: Plugin[];
    counts: Record<string, number>;
  }>({ all: [], enabled: [], disabled: [], counts: {} });

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/login');
      return;
    }
    fetchMyPlugins();
  }, [router]);

  const fetchMyPlugins = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/plugins/my');
      const data = await response.json();
      
      if (data.success) {
        setDevelopedPlugins(data.data.developed);
        setDownloadedPlugins(data.data.downloaded);
      }
    } catch (error) {
      console.error('获取我的插件失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleToggleEnabled = async (pluginId: number, currentEnabled: boolean, slug: string) => {
    try {
      const response = await fetch('/api/user/plugins', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pluginId,
          isEnabled: !currentEnabled,
        }),
      });
      
      const data = await response.json();
      
      if (data.success) {
        // 触发插件变化事件
        triggerPluginChange(!currentEnabled ? 'enable' : 'disable', pluginId, slug);
        fetchMyPlugins();
      } else {
        alert(data.error || '操作失败');
      }
    } catch (error) {
      console.error('更新插件状态失败:', error);
      alert('操作失败');
    }
  };

  const handleUninstall = async (pluginId: number, slug: string) => {
    if (!confirm('确定要卸载这个插件吗？')) return;
    
    try {
      const response = await fetch(`/api/user/plugins?pluginId=${pluginId}`, {
        method: 'DELETE',
      });
      
      const data = await response.json();
      
      if (data.success) {
        // 触发插件卸载事件
        triggerPluginChange('disable', pluginId, slug);
        fetchMyPlugins();
      } else {
        alert(data.error || '卸载失败');
      }
    } catch (error) {
      console.error('卸载插件失败:', error);
      alert('卸载失败');
    }
  };

  const getDisplayPlugins = () => {
    if (activeTab === 'developed') {
      switch (developedFilter) {
        case 'pending': return developedPlugins.pending;
        case 'approved': return developedPlugins.approved;
        case 'rejected': return developedPlugins.rejected;
        case 'taken_down': return developedPlugins.takenDown;
        default: return developedPlugins.all;
      }
    } else {
      switch (downloadedFilter) {
        case 'enabled': return downloadedPlugins.enabled;
        case 'disabled': return downloadedPlugins.disabled;
        default: return downloadedPlugins.all;
      }
    }
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
  };

  return (
    <ResponsiveLayout title="我的插件" showRightPanel={false}>
    <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0">
      {/* 顶部导航 */}
      <header className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-2xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <button
              onClick={() => router.push('/plugins')}
              className="flex items-center gap-1 text-[#9ca3af] hover:text-[#f9fafb] active:scale-95 transition-all"
            >
              <ChevronLeftIcon size={20} />
              <span className="text-sm font-medium">返回</span>
            </button>
            <h1 className="font-bold text-[#f9fafb]">我的插件</h1>
            <Link
              href="/plugins/create"
              className="text-orange-500 text-sm font-medium"
            >
              发布
            </Link>
          </div>
        </div>
      </header>

      {/* Tab切换 */}
      <div className="lg-soft border-b border-[rgba(255,255,255,0.05)] px-4">
        <div className="max-w-2xl mx-auto">
          <div className="flex">
            <button
              onClick={() => setActiveTab('developed')}
              className={`flex-1 py-3 text-center text-sm font-medium border-b-2 transition-all ${
                activeTab === 'developed'
                  ? 'text-orange-500 border-orange-500'
                  : 'text-[#9ca3af] border-transparent'
              }`}
            >
              我开发的 ({developedPlugins.counts.all || 0})
            </button>
            <button
              onClick={() => setActiveTab('downloaded')}
              className={`flex-1 py-3 text-center text-sm font-medium border-b-2 transition-all ${
                activeTab === 'downloaded'
                  ? 'text-orange-500 border-orange-500'
                  : 'text-[#9ca3af] border-transparent'
              }`}
            >
              我下载的 ({downloadedPlugins.counts.all || 0})
            </button>
          </div>
        </div>
      </div>

      {/* 筛选标签 */}
      <div className="lg-soft px-4 py-3 border-b border-[rgba(255,255,255,0.05)]">
        <div className="max-w-2xl mx-auto">
          {activeTab === 'developed' ? (
            <div className="flex gap-2 overflow-x-auto hide-scrollbar">
              <button
                onClick={() => setDevelopedFilter('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                  developedFilter === 'all'
                    ? 'bg-gray-900 text-white'
                    : 'bg-[#23272f] text-[#9ca3af] hover:bg-[#2d323c]'
                }`}
              >
                全部 ({developedPlugins.counts.all || 0})
              </button>
              <button
                onClick={() => setDevelopedFilter('pending')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                  developedFilter === 'pending'
                    ? 'bg-amber-500 text-white'
                    : 'bg-[#23272f] text-[#9ca3af] hover:bg-[#2d323c]'
                }`}
              >
                审核中 ({developedPlugins.counts.pending || 0})
              </button>
              <button
                onClick={() => setDevelopedFilter('approved')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                  developedFilter === 'approved'
                    ? 'bg-green-500 text-white'
                    : 'bg-[#23272f] text-[#9ca3af] hover:bg-[#2d323c]'
                }`}
              >
                已上架 ({developedPlugins.counts.approved || 0})
              </button>
              <button
                onClick={() => setDevelopedFilter('rejected')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                  developedFilter === 'rejected'
                    ? 'bg-red-500 text-white'
                    : 'bg-[#23272f] text-[#9ca3af] hover:bg-[#2d323c]'
                }`}
              >
                已拒绝 ({developedPlugins.counts.rejected || 0})
              </button>
              <button
                onClick={() => setDevelopedFilter('taken_down')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                  developedFilter === 'taken_down'
                    ? 'bg-[#0f1117]0 text-white'
                    : 'bg-[#23272f] text-[#9ca3af] hover:bg-[#2d323c]'
                }`}
              >
                已下架 ({developedPlugins.counts.takenDown || 0})
              </button>
            </div>
          ) : (
            <div className="flex gap-2 overflow-x-auto hide-scrollbar">
              <button
                onClick={() => setDownloadedFilter('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                  downloadedFilter === 'all'
                    ? 'bg-gray-900 text-white'
                    : 'bg-[#23272f] text-[#9ca3af] hover:bg-[#2d323c]'
                }`}
              >
                全部 ({downloadedPlugins.counts.all || 0})
              </button>
              <button
                onClick={() => setDownloadedFilter('enabled')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                  downloadedFilter === 'enabled'
                    ? 'bg-green-500 text-white'
                    : 'bg-[#23272f] text-[#9ca3af] hover:bg-[#2d323c]'
                }`}
              >
                已装备 ({downloadedPlugins.counts.enabled || 0})
              </button>
              <button
                onClick={() => setDownloadedFilter('disabled')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all ${
                  downloadedFilter === 'disabled'
                    ? 'bg-[#0f1117]0 text-white'
                    : 'bg-[#23272f] text-[#9ca3af] hover:bg-[#2d323c]'
                }`}
              >
                已卸下 ({downloadedPlugins.counts.disabled || 0})
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 插件列表 */}
      <main className="max-w-2xl mx-auto px-4 py-4">
        {loading ? (
          <div className="flex justify-center py-20">
            <div className="w-8 h-8 border-4 border-orange-500/25 border-t-orange-500 rounded-full animate-spin" />
          </div>
        ) : getDisplayPlugins().length === 0 ? (
          <div className="text-center py-20">
            <div className="w-16 h-16 bg-[#23272f] rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Puzzle size={32} className="text-[#6b7280]" />
            </div>
            <p className="text-[#9ca3af] text-lg">
              {activeTab === 'developed' ? '还没有开发插件' : '还没有下载插件'}
            </p>
            {activeTab === 'developed' && (
              <Link
                href="/plugins/create"
                className="inline-flex items-center gap-2 mt-4 px-6 py-3 bg-orange-500 text-white rounded-xl text-sm font-medium hover:bg-orange-600 transition-all"
              >
                发布第一个插件
                <ArrowRight size={16} />
              </Link>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {getDisplayPlugins().map((plugin) => (
              <div
                key={plugin.id}
                className="lg-card rounded-xl p-4 hover:border-[#2d323c] transition-all"
              >
                <div className="flex items-start gap-3">
                  {/* 图标 */}
                  <div className="w-12 h-12 rounded-xl bg-[#23272f] flex items-center justify-center flex-shrink-0">
                    {plugin.icon_url ? (
                      <img src={plugin.icon_url} alt={plugin.name} className="w-full h-full object-cover rounded-xl" />
                    ) : (
                      <Puzzle size={24} className="text-[#6b7280]" />
                    )}
                  </div>
                  
                  {/* 信息 */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <Link
                          href={`/plugins/${plugin.slug}`}
                          className="font-medium text-[#f9fafb] hover:text-orange-500"
                        >
                          {plugin.name}
                        </Link>
                        <p className="text-sm text-[#9ca3af] mt-0.5 line-clamp-1">{plugin.description}</p>
                      </div>
                      {activeTab === 'developed' && (
                        <span className={`px-2 py-1 rounded text-xs font-medium ${STATUS_COLORS[plugin.status]}`}>
                          {STATUS_LABELS[plugin.status]}
                        </span>
                      )}
                      {activeTab === 'downloaded' && (
                        <span className={`px-2 py-1 rounded text-xs font-medium ${
                          plugin.is_enabled ? 'bg-green-500/15 text-green-300' : 'bg-[#23272f] text-[#9ca3af]'
                        }`}>
                          {plugin.is_enabled ? '已装备' : '已卸下'}
                        </span>
                      )}
                    </div>
                    
                    <div className="flex items-center gap-4 mt-2 text-xs text-[#6b7280]">
                      {activeTab === 'developed' ? (
                        <>
                          <span>下载: {plugin.install_count || 0}</span>
                          <span>版本: {plugin.version_count || 1}</span>
                          <span>{formatDate(plugin.created_at)}</span>
                        </>
                      ) : (
                        <>
                          <span>{CATEGORY_LABELS[plugin.category] || plugin.category}</span>
                          <span>{plugin.type === 'free' ? '免费' : `${plugin.price} 火币`}</span>
                          <span>安装于 {formatDate(plugin.installed_at || plugin.created_at)}</span>
                        </>
                      )}
                    </div>
                    
                    {/* 操作按钮 */}
                    <div className="flex gap-2 mt-3">
                      {activeTab === 'developed' && (
                        <Link
                          href={`/plugins/${plugin.slug}`}
                          className="flex items-center gap-1 px-3 py-1.5 bg-[#23272f] rounded-lg text-xs text-[#9ca3af] hover:bg-[#2d323c] transition-all"
                        >
                          <Eye size={12} />
                          查看详情
                        </Link>
                      )}
                      {activeTab === 'downloaded' && (
                        <>
                          <button
                            onClick={() => handleToggleEnabled(plugin.id, plugin.is_enabled || false, plugin.slug)}
                            className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs transition-all ${
                              plugin.is_enabled
                                ? 'bg-orange-500/10 text-orange-400 hover:bg-orange-500/15'
                                : 'bg-green-500/10 text-green-400 hover:bg-green-500/15'
                            }`}
                          >
                            {plugin.is_enabled ? (
                              <>
                                <PowerOff size={12} />
                                卸下
                              </>
                            ) : (
                              <>
                                <Power size={12} />
                                装备
                              </>
                            )}
                          </button>
                          <button
                            onClick={() => handleUninstall(plugin.id, plugin.slug)}
                            className="flex items-center gap-1 px-3 py-1.5 bg-red-500/10 text-red-400 rounded-lg text-xs hover:bg-red-500/15 transition-all"
                          >
                            <Trash2 size={12} />
                            卸载
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      <BottomNavigation activeTab="home" />

      <style jsx>{`
        .hide-scrollbar::-webkit-scrollbar {
          display: none;
        }
        .hide-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
        .line-clamp-1 {
          display: -webkit-box;
          -webkit-line-clamp: 1;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }
      `}</style>
    </div>
    </ResponsiveLayout>
  );
}
