'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import { 
  Search,
  SlidersHorizontal,
  Puzzle,
  Palette,
  Zap,
  Link2,
  Shield,
  MessageCircle,
  Video,
  Settings,
  BarChart3,
  Package,
  FileText,
  Plus,
  User,
  Download,
  Star,
  TrendingUp,
  Sparkles,
  ChevronRight,
  Filter,
  Grid3X3,
  List,
  X,
  Crown,
  Gift,
  ArrowRight,
  BookOpen,
} from 'lucide-react';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

interface Plugin {
  id: number;
  slug: string;
  name: string;
  description: string;
  long_description?: string;
  author_id: number;
  author_name: string;
  author_avatar: string;
  category: string;
  type: string;
  price: number;
  icon_url: string;
  cover_url: string;
  download_count: number;
  purchase_count: number;
  rating_avg: number;
  rating_count: number;
  version: string;
  tags: string[];
  created_at: string;
  published_at: string;
}

const CATEGORY_CONFIG: Record<string, { label: string; icon: React.ReactNode; color: string; bg: string }> = {
  ui: { label: '界面增强', icon: <Palette size={18} />, color: 'text-purple-400', bg: 'bg-purple-500/10' },
  feature: { label: '功能扩展', icon: <Zap size={18} />, color: 'text-amber-400', bg: 'bg-amber-500/10' },
  integration: { label: '第三方集成', icon: <Link2 size={18} />, color: 'text-blue-400', bg: 'bg-blue-500/10' },
  theme: { label: '主题皮肤', icon: <Palette size={18} />, color: 'text-pink-400', bg: 'bg-pink-500/10' },
  security: { label: '安全增强', icon: <Shield size={18} />, color: 'text-green-400', bg: 'bg-green-500/10' },
  social: { label: '社交互动', icon: <MessageCircle size={18} />, color: 'text-cyan-400', bg: 'bg-cyan-500/10' },
  media: { label: '多媒体', icon: <Video size={18} />, color: 'text-red-400', bg: 'bg-red-500/10' },
  admin: { label: '管理工具', icon: <Settings size={18} />, color: 'text-[#9ca3af]', bg: 'bg-[#0f1117]' },
  analytics: { label: '数据分析', icon: <BarChart3 size={18} />, color: 'text-indigo-400', bg: 'bg-indigo-500/10' },
  other: { label: '其他', icon: <Package size={18} />, color: 'text-slate-300', bg: 'bg-slate-500/10' },
};

export default function PluginStorePage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [plugins, setPlugins] = useState<Plugin[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState(searchParams.get('category') || '');
  const [type, setType] = useState(searchParams.get('type') || '');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [showFilters, setShowFilters] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    fetchPlugins();
  }, []);

  useEffect(() => {
    fetchPlugins();
  }, [category, type, page]);

  const fetchPlugins = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (category) params.append('category', category);
      if (type) params.append('type', type);
      if (search) params.append('search', search);
      params.append('page', String(page));
      params.append('limit', '20');

      const response = await fetch(`/api/plugins?${params}`);
      const data = await response.json();
      
      if (data.success) {
        setPlugins(data.data.plugins);
        setTotalPages(data.data.pagination.totalPages);
        setTotal(data.data.pagination.total);
      }
    } catch (error) {
      console.error('获取插件列表失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchPlugins();
  };

  const clearFilters = () => {
    setCategory('');
    setType('');
    setSearch('');
    setPage(1);
  };

  const hasActiveFilters = category || type || search;

  // 热门插件（按下载量排序的前3个）
  const hotPlugins = useMemo(() => {
    return [...plugins].sort((a, b) => b.download_count - a.download_count).slice(0, 3);
  }, [plugins]);

  if (!mounted) return null;

  return (
    <ResponsiveLayout title="插件商店" showRightPanel={false}>
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-white pb-24">
      {/* 顶部横幅 */}
      <div className="bg-gradient-to-r from-orange-500 via-amber-500 to-yellow-500 text-white">
        <div className="max-w-6xl mx-auto px-4 py-8">
          {/* 导航栏 */}
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-[#181b22]/20 backdrop-blur-sm rounded-xl flex items-center justify-center">
                <Puzzle size={22} className="text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold">插件商店</h1>
                <p className="text-white/80 text-xs">发现精彩扩展，定制你的体验</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href="/docs?category=plugin-dev"
                className="flex items-center gap-1.5 px-3 py-2 bg-[#181b22]/20 backdrop-blur-sm rounded-lg text-sm font-medium hover:bg-[#181b22]/30 transition-all"
              >
                <BookOpen size={16} />
                开发文档
              </Link>
            </div>
          </div>
          
          {/* 搜索栏 */}
          <form onSubmit={handleSearch} className="relative max-w-xl">
            <Search size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-[#6b7280]" />
            <input
              type="text"
              placeholder="搜索插件名称、描述、标签..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-11 pr-4 py-3 bg-[#181b22] rounded-xl text-[#e5e7eb] placeholder-[#6b7280] focus:outline-none focus:ring-4 focus:ring-white/30 shadow-lg text-sm"
            />
          </form>
          
          {/* 快捷入口 */}
          <div className="flex items-center gap-3 mt-4 overflow-x-auto hide-scrollbar">
            <Link
              href="/plugins/create"
              className="flex-shrink-0 flex items-center gap-2 px-4 py-2 bg-[#181b22] text-orange-400 rounded-lg text-sm font-medium hover:bg-orange-500/10 transition-all shadow-sm"
            >
              <Plus size={16} />
              发布插件
            </Link>
            <Link
              href="/plugins/my"
              className="flex-shrink-0 flex items-center gap-2 px-4 py-2 bg-[#181b22]/20 backdrop-blur-sm text-white rounded-lg text-sm font-medium hover:bg-[#181b22]/30 transition-all"
            >
              <User size={16} />
              我的插件
            </Link>
            <div className="h-6 w-px bg-[#181b22]/30" />
            <button
              onClick={() => setType('free')}
              className="flex-shrink-0 flex items-center gap-2 px-4 py-2 bg-[#181b22]/20 backdrop-blur-sm text-white rounded-lg text-sm font-medium hover:bg-[#181b22]/30 transition-all"
            >
              <Gift size={16} />
              免费插件
            </button>
            <button
              onClick={() => setType('paid')}
              className="flex-shrink-0 flex items-center gap-2 px-4 py-2 bg-[#181b22]/20 backdrop-blur-sm text-white rounded-lg text-sm font-medium hover:bg-[#181b22]/30 transition-all"
            >
              <Crown size={16} />
              精选付费
            </button>
          </div>
        </div>
      </div>

      {/* 主内容区 */}
      <div className="max-w-6xl mx-auto px-4 py-6">
        {/* 工具栏 */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-bold text-[#f9fafb]">
              {category ? CATEGORY_CONFIG[category]?.label : '全部插件'}
            </h2>
            <span className="px-2 py-0.5 bg-[#23272f] text-[#9ca3af] rounded-full text-xs">
              {total} 个插件
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowFilters(!showFilters)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm transition-all ${
                showFilters || hasActiveFilters
                  ? 'bg-orange-500/15 text-orange-400'
                  : 'bg-[#23272f] text-[#9ca3af] hover:bg-[#2d323c]'
              }`}
            >
              <Filter size={16} />
              筛选
              {hasActiveFilters && (
                <span className="w-2 h-2 bg-orange-500 rounded-full" />
              )}
            </button>
            <div className="lg-soft flex rounded-lg p-1 border border-[rgba(255,255,255,0.06)]">
              <button
                onClick={() => setViewMode('grid')}
                className={`p-2 rounded-md transition-all ${
                  viewMode === 'grid' ? 'bg-[#181b22] text-[#f9fafb] shadow-sm' : 'text-[#9ca3af]'
                }`}
              >
                <Grid3X3 size={16} />
              </button>
              <button
                onClick={() => setViewMode('list')}
                className={`p-2 rounded-md transition-all ${
                  viewMode === 'list' ? 'bg-[#181b22] text-[#f9fafb] shadow-sm' : 'text-[#9ca3af]'
                }`}
              >
                <List size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* 筛选面板 */}
        {showFilters && (
          <div className="mb-6 p-5 lg-card rounded-2xl shadow-sm">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-[#f9fafb]">筛选条件</h3>
              {hasActiveFilters && (
                <button
                  onClick={clearFilters}
                  className="text-sm text-orange-400 hover:text-orange-300"
                >
                  清除全部
                </button>
              )}
            </div>
            
            {/* 分类筛选 */}
            <div className="mb-4">
              <h4 className="text-sm font-medium text-[#9ca3af] mb-3">插件分类</h4>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setCategory('')}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all ${
                    category === '' 
                      ? 'bg-gray-900 text-white shadow-sm' 
                      : 'bg-[#0f1117] text-[#9ca3af] hover:bg-[#23272f]'
                  }`}
                >
                  全部
                </button>
                {Object.entries(CATEGORY_CONFIG).map(([key, config]) => (
                  <button
                    key={key}
                    onClick={() => setCategory(key)}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-medium transition-all ${
                      category === key 
                        ? 'bg-orange-500 text-white shadow-sm' 
                        : `${config.bg} ${config.color} hover:opacity-80`
                    }`}
                  >
                    {config.icon}
                    {config.label}
                  </button>
                ))}
              </div>
            </div>
            
            {/* 类型筛选 */}
            <div>
              <h4 className="text-sm font-medium text-[#9ca3af] mb-3">价格类型</h4>
              <div className="flex gap-2">
                <button
                  onClick={() => setType('')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                    type === '' 
                      ? 'bg-gray-900 text-white shadow-sm' 
                      : 'bg-[#0f1117] text-[#9ca3af] hover:bg-[#23272f]'
                  }`}
                >
                  全部
                </button>
                <button
                  onClick={() => setType('free')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                    type === 'free' 
                      ? 'bg-green-500 text-white shadow-sm' 
                      : 'bg-green-500/10 text-green-400 hover:bg-green-500/15'
                  }`}
                >
                  <Gift size={16} />
                  免费
                </button>
                <button
                  onClick={() => setType('paid')}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                    type === 'paid' 
                      ? 'bg-amber-500 text-white shadow-sm' 
                      : 'bg-amber-500/10 text-amber-400 hover:bg-amber-500/15'
                  }`}
                >
                  <Crown size={16} />
                  付费
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 当前筛选标签 */}
        {hasActiveFilters && (
          <div className="flex items-center gap-2 mb-4">
            <span className="text-sm text-[#9ca3af]">当前筛选:</span>
            {category && (
              <span className="flex items-center gap-1 px-2 py-1 bg-orange-500/15 text-orange-400 rounded-lg text-xs font-medium">
                {CATEGORY_CONFIG[category]?.label}
                <button onClick={() => setCategory('')} className="hover:text-orange-300">
                  <X size={12} />
                </button>
              </span>
            )}
            {type && (
              <span className="flex items-center gap-1 px-2 py-1 bg-green-500/15 text-green-400 rounded-lg text-xs font-medium">
                {type === 'free' ? '免费' : '付费'}
                <button onClick={() => setType('')} className="hover:text-green-300">
                  <X size={12} />
                </button>
              </span>
            )}
            {search && (
              <span className="lg-btn px-2 py-1 text-[#9ca3af] text-xs font-medium">
                &quot;{search}&quot;
                <button onClick={() => { setSearch(''); fetchPlugins(); }} className="hover:text-[#e5e7eb]">
                  <X size={12} />
                </button>
              </span>
            )}
          </div>
        )}
        
        {/* 插件列表 */}
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="w-12 h-12 border-4 border-orange-500/25 border-t-orange-500 rounded-full animate-spin" />
            <p className="mt-4 text-[#9ca3af]">加载中...</p>
          </div>
        ) : plugins.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20">
            <div className="w-20 h-20 bg-[#23272f] rounded-3xl flex items-center justify-center mb-4">
              <Puzzle size={40} className="text-[#6b7280]" />
            </div>
            <p className="text-[#9ca3af] text-lg font-medium">暂无插件</p>
            <p className="text-[#6b7280] text-sm mt-2">试试其他筛选条件，或发布一个新插件</p>
            <Link
              href="/plugins/create"
              className="mt-4 flex items-center gap-2 px-4 py-2 bg-orange-500 text-white rounded-lg text-sm font-medium hover:bg-orange-600 transition-all"
            >
              <Plus size={16} />
              发布插件
            </Link>
          </div>
        ) : (
          <div className={
            viewMode === 'grid' 
              ? 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4' 
              : 'space-y-3'
          }>
            {plugins.map((plugin, index) => (
              <PluginCard 
                key={plugin.id} 
                plugin={plugin} 
                viewMode={viewMode}
                index={index}
              />
            ))}
          </div>
        )}

        {/* 分页 */}
        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 mt-8">
            <button
              onClick={() => setPage(p => Math.max(1, p - 1))}
              disabled={page === 1}
              className="px-4 py-2 bg-[#181b22] border border-[#2d323c] text-[#9ca3af] rounded-lg text-sm hover:bg-[#0f1117] disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
              上一页
            </button>
            <div className="flex items-center gap-1">
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                const pageNum = i + 1;
                return (
                  <button
                    key={pageNum}
                    onClick={() => setPage(pageNum)}
                    className={`w-10 h-10 rounded-lg text-sm font-medium transition-all ${
                      page === pageNum
                        ? 'bg-orange-500 text-white'
                        : 'bg-[#181b22] border border-[#2d323c] text-[#9ca3af] hover:bg-[#0f1117]'
                    }`}
                  >
                    {pageNum}
                  </button>
                );
              })}
              {totalPages > 5 && (
                <>
                  <span className="text-[#6b7280]">...</span>
                  <button
                    onClick={() => setPage(totalPages)}
                    className={`w-10 h-10 rounded-lg text-sm font-medium transition-all ${
                      page === totalPages
                        ? 'bg-orange-500 text-white'
                        : 'bg-[#181b22] border border-[#2d323c] text-[#9ca3af] hover:bg-[#0f1117]'
                    }`}
                  >
                    {totalPages}
                  </button>
                </>
              )}
            </div>
            <button
              onClick={() => setPage(p => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="px-4 py-2 bg-[#181b22] border border-[#2d323c] text-[#9ca3af] rounded-lg text-sm hover:bg-[#0f1117] disabled:opacity-50 disabled:cursor-not-allowed transition-all"
            >
              下一页
            </button>
          </div>
        )}
      </div>

      {/* 底部导航 */}
      <BottomNavigation activeTab="home" />

      <style jsx>{`
        .hide-scrollbar::-webkit-scrollbar {
          display: none;
        }
        .hide-scrollbar {
          -ms-overflow-style: none;
          scrollbar-width: none;
        }
      `}</style>
    </div>
    </ResponsiveLayout>
  );
}

// 插件卡片组件
function PluginCard({ plugin, viewMode, index }: { plugin: Plugin; viewMode: 'grid' | 'list'; index: number }) {
  const categoryConfig = CATEGORY_CONFIG[plugin.category] || CATEGORY_CONFIG.other;
  const isPaid = plugin.type === 'paid' && plugin.price > 0;
  const isHot = plugin.download_count >= 10;

  if (viewMode === 'list') {
    return (
      <Link
        href={`/plugins/${plugin.slug}`}
        className="flex gap-4 lg-card rounded-2xl p-4 hover:border-orange-500/25 hover:shadow-lg transition-all group"
        style={{ animationDelay: `${index * 0.05}s` }}
      >
        {/* 图标 */}
        <div className={`w-20 h-20 rounded-2xl ${categoryConfig.bg} flex-shrink-0 flex items-center justify-center overflow-hidden`}>
          {plugin.icon_url ? (
            <img src={plugin.icon_url} alt={plugin.name} className="w-full h-full object-cover" />
          ) : (
            <div className={categoryConfig.color}>
              {categoryConfig.icon}
            </div>
          )}
        </div>
        
        {/* 信息 */}
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-semibold text-[#f9fafb] group-hover:text-orange-400 transition-colors">
                  {plugin.name}
                </h3>
                {isHot && (
                  <span className="flex items-center gap-1 px-1.5 py-0.5 bg-red-500/15 text-red-400 rounded text-xs">
                    <TrendingUp size={10} />
                    热门
                  </span>
                )}
                {isPaid && (
                  <span className="flex items-center gap-1 px-1.5 py-0.5 bg-amber-500/15 text-amber-400 rounded text-xs">
                    <Crown size={10} />
                    {plugin.price} 🔥
                  </span>
                )}
              </div>
              <p className="text-[#9ca3af] text-sm mt-1 line-clamp-1">{plugin.description}</p>
            </div>
            <ChevronRight size={20} className="text-[#6b7280] group-hover:text-orange-400 transition-colors flex-shrink-0" />
          </div>
          
          <div className="flex items-center gap-4 mt-3 text-sm text-[#6b7280]">
            <span className="flex items-center gap-1">
              <Download size={14} />
              {plugin.download_count}
            </span>
            <span className="flex items-center gap-1">
              <Star size={14} className="text-amber-400 fill-amber-400" />
              {plugin.rating_avg > 0 ? plugin.rating_avg.toFixed(1) : '暂无评分'}
            </span>
            <span className={`flex items-center gap-1 ${categoryConfig.color}`}>
              {categoryConfig.icon}
              {categoryConfig.label}
            </span>
          </div>
        </div>
      </Link>
    );
  }

  return (
    <Link
      href={`/plugins/${plugin.slug}`}
      className="group lg-card rounded-2xl hover:border-orange-500/25 hover:shadow-xl transition-all overflow-hidden"
      style={{ animationDelay: `${index * 0.05}s` }}
    >
      {/* 封面区域 */}
      <div className="relative aspect-[4/3] bg-gradient-to-br from-gray-100 to-gray-50 overflow-hidden">
        {plugin.cover_url ? (
          <img src={plugin.cover_url} alt={plugin.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
        ) : (
          <div className={`w-full h-full flex items-center justify-center ${categoryConfig.bg}`}>
            <div className={`w-16 h-16 rounded-2xl lg-soft flex items-center justify-center ${categoryConfig.color}`}>
              {plugin.icon_url ? (
                <img src={plugin.icon_url} alt={plugin.name} className="w-12 h-12" />
              ) : (
                categoryConfig.icon
              )}
            </div>
          </div>
        )}
        
        {/* 标签 */}
        <div className="absolute top-3 left-3 flex items-center gap-2">
          {isHot && (
            <span className="flex items-center gap-1 px-2 py-1 bg-red-500 text-white rounded-lg text-xs font-medium shadow-lg">
              <TrendingUp size={12} />
              热门
            </span>
          )}
          {isPaid ? (
            <span className="flex items-center gap-1 px-2 py-1 bg-amber-500 text-white rounded-lg text-xs font-medium shadow-lg">
              <Crown size={12} />
              {plugin.price} 🔥
            </span>
          ) : (
            <span className="flex items-center gap-1 px-2 py-1 bg-green-500 text-white rounded-lg text-xs font-medium shadow-lg">
              <Gift size={12} />
              免费
            </span>
          )}
        </div>
        
        {/* 分类标签 */}
        <div className="absolute top-3 right-3">
          <span className={`flex items-center gap-1 px-2 py-1 ${categoryConfig.bg} ${categoryConfig.color} rounded-lg text-xs font-medium backdrop-blur-sm`}>
            {categoryConfig.icon}
            {categoryConfig.label}
          </span>
        </div>
      </div>
      
      {/* 信息区域 */}
      <div className="p-4">
        <h3 className="font-semibold text-[#f9fafb] group-hover:text-orange-400 transition-colors line-clamp-1">
          {plugin.name}
        </h3>
        <p className="text-[#9ca3af] text-sm mt-1.5 line-clamp-2">{plugin.description}</p>
        
        {/* 统计信息 */}
        <div className="flex items-center justify-between mt-4 pt-3 border-t border-[#23272f]">
          <div className="flex items-center gap-3 text-xs text-[#6b7280]">
            <span className="flex items-center gap-1">
              <Download size={12} />
              {plugin.download_count}
            </span>
            <span className="flex items-center gap-1">
              <Star size={12} className="text-amber-400 fill-amber-400" />
              {plugin.rating_avg > 0 ? plugin.rating_avg.toFixed(1) : '-'}
            </span>
          </div>
          <span className="text-xs text-[#6b7280]">v{plugin.version}</span>
        </div>
      </div>
    </Link>
  );
}
