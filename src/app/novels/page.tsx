'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  SearchIcon,
  BookOpenIcon,
  PlusIcon,
  RefreshIcon,
  ListIcon,
  GridIcon,
  EyeIcon,
  HeartIcon,
  BookmarkIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  FlameIcon,
  ClockIcon,
  TrendingUpIcon,
  PenToolIcon,
} from '@/components/icons';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import DesktopNovels from '@/components/desktop/DesktopNovels';
import { useIsDesktop } from '@/hooks/use-device';

interface Novel {
  id: number;
  title: string;
  cover: string | null;
  description: string;
  author_name: string;
  category_name: string;
  category_icon: string;
  tags: string[];
  status: string;
  is_paid: boolean;
  word_count: number;
  view_count: number;
  like_count: number;
  collection_count: number;
  created_at: string;
}

interface Category {
  id: number;
  name: string;
  icon: string;
}

export default function NovelsPage() {
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const [novels, setNovels] = useState<Novel[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [keyword, setKeyword] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [sort, setSort] = useState('latest');
  const [userId, setUserId] = useState<number | null>(null);
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('grid');
  const [refreshing, setRefreshing] = useState(false);
  const [featuredIndex, setFeaturedIndex] = useState(0);
  const featuredTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    const storedUserId = localStorage.getItem('userId');
    if (storedUserId) {
      setUserId(parseInt(storedUserId));
    }
  }, []);

  useEffect(() => {
    fetchNovels();
  }, [keyword, selectedCategory, sort]);

  // Auto-rotate featured carousel
  useEffect(() => {
    const featured = novels.filter(n => n.view_count > 100 || n.like_count > 10);
    if (featured.length <= 1) return;
    featuredTimerRef.current = setInterval(() => {
      setFeaturedIndex(prev => (prev + 1) % Math.min(featured.length, 5));
    }, 4000);
    return () => {
      if (featuredTimerRef.current) clearInterval(featuredTimerRef.current);
    };
  }, [novels]);

  const fetchNovels = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        keyword,
        category: selectedCategory === 'all' ? '' : selectedCategory,
        sort,
        limit: '20'
      });
      const res = await fetch(`/api/novels?${params}`);
      const data = await res.json();
      if (data.success) {
        setNovels(data.novels);
        const uniqueCategories = Array.from(
          new Set(data.novels.map((n: Novel) => n.category_name))
        ).map(name => ({
          id: data.novels.find((n: Novel) => n.category_name === name)?.category_id || 0,
          name: String(name),
          icon: data.novels.find((n: Novel) => n.category_name === name)?.category_icon || ''
        }));
        setCategories(uniqueCategories);
      }
    } catch (error) {
      console.error('获取小说列表失败:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchNovels();
  };

  const formatNumber = (num: number) => {
    if (num >= 10000) return `${(num / 10000).toFixed(1)}万`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}k`;
    return num.toString();
  };

  const getStatusText = (status: string) => {
    const statusMap: Record<string, string> = {
      ongoing: '连载中',
      completed: '已完结',
      paused: '暂停'
    };
    return statusMap[status] || status;
  };

  const getStatusStyle = (status: string) => {
    const map: Record<string, string> = {
      ongoing: 'bg-gray-900 text-white',
      completed: 'bg-[#23272f] text-[#f9fafb] font-semibold',
      paused: 'bg-[#23272f] text-[#9ca3af]'
    };
    return map[status] || 'bg-[#23272f] text-[#9ca3af]';
  };

  const featuredNovels = novels.filter(n => n.view_count > 100 || n.like_count > 10).slice(0, 5);

  return (
    <ResponsiveLayout title="小说阅读" showRightPanel={false}>
    {isDesktop ? (
      <DesktopNovels
        user={userId ? { id: userId } : null}
        novels={novels}
        keyword={keyword}
        onKeywordChange={setKeyword}
        selectedCategory={selectedCategory}
        onCategoryChange={setSelectedCategory}
        categories={[{ value: 'all', label: '全部' }, ...categories.map(c => ({ value: String(c.id), label: c.name }))]}
        loading={loading}
      />
    ) : (
    <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0">
      {/* Header */}
      <header className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-2xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button
                onClick={() => router.back()}
                className="p-2 hover:bg-[#23272f] rounded-full transition-colors"
              >
                <ChevronLeftIcon size={20} />
              </button>
              <h1 className="text-lg font-bold text-[#f9fafb]">书架</h1>
            </div>
            {userId && (
              <Button
                size="sm"
                onClick={() => router.push('/novels/manage')}
                className="bg-gray-900 hover:bg-gray-800 text-white"
              >
                <PenToolIcon size={14} className="mr-1.5" />
                创作
              </Button>
            )}
          </div>
        </div>
      </header>

      <div className="max-w-2xl mx-auto">
        {/* Featured Carousel */}
        {!loading && featuredNovels.length > 0 && (
          <div className="px-4 pt-4">
            <div className="relative overflow-hidden rounded-xl bg-gray-900">
              {featuredNovels.map((novel, idx) => (
                <div
                  key={novel.id}
                  className={`transition-all duration-500 ${
                    idx === featuredIndex ? 'block' : 'hidden'
                  }`}
                >
                  <button
                    onClick={() => router.push(`/novels/${novel.id}`)}
                    className="w-full text-left"
                  >
                    <div className="flex h-44">
                      <div className="w-28 flex-shrink-0 relative overflow-hidden">
                        {novel.cover ? (
                          <img src={novel.cover} alt={novel.title} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full bg-gray-800 flex items-center justify-center">
                            <BookOpenIcon size={28} className="text-[#9ca3af]" />
                          </div>
                        )}
                      </div>
                      <div className="flex-1 p-4 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center gap-2 mb-2">
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#181b22]/10 text-white/70 font-medium">
                              精选推荐
                            </span>
                            {novel.is_paid && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-orange-500/20 text-orange-300 font-medium">
                                付费
                              </span>
                            )}
                          </div>
                          <h3 className="font-bold text-white text-base line-clamp-1">{novel.title}</h3>
                          <p className="text-white/50 text-xs mt-1 line-clamp-2">{novel.description}</p>
                        </div>
                        <div className="flex items-center gap-3 text-xs text-white/40">
                          <span className="flex items-center gap-1">
                            <EyeIcon size={12} />
                            {formatNumber(novel.view_count)}
                          </span>
                          <span className="flex items-center gap-1">
                            <HeartIcon size={12} />
                            {formatNumber(novel.like_count)}
                          </span>
                          <span>{formatNumber(novel.word_count)}字</span>
                        </div>
                      </div>
                    </div>
                  </button>
                </div>
              ))}
              {/* Carousel dots */}
              {featuredNovels.length > 1 && (
                <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1.5">
                  {featuredNovels.map((_, idx) => (
                    <button
                      key={idx}
                      onClick={() => setFeaturedIndex(idx)}
                      className={`h-1 rounded-full transition-all ${
                        idx === featuredIndex ? 'w-4 bg-[#181b22]' : 'w-1 bg-[#181b22]/30'
                      }`}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Search & Filters */}
        <div className="px-4 py-4">
          <div className="space-y-3">
            {/* Search */}
            <div className="relative">
              <SearchIcon size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6b7280]" />
              <input
                type="text"
                placeholder="搜索小说名称或描述..."
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-[#181b22] border border-[#2d323c] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-gray-900/10 focus:border-[#2d323c] transition-all"
              />
            </div>

            {/* Category tabs */}
            <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
              <button
                onClick={() => setSelectedCategory('all')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  selectedCategory === 'all'
                    ? 'bg-gray-900 text-white'
                    : 'bg-[#181b22] text-[#9ca3af] border border-[#2d323c] hover:bg-[#0f1117]'
                }`}
              >
                全部
              </button>
              {categories.slice(0, 8).map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id.toString())}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                    selectedCategory === cat.id.toString()
                      ? 'bg-gray-900 text-white'
                      : 'bg-[#181b22] text-[#9ca3af] border border-[#2d323c] hover:bg-[#0f1117]'
                  }`}
                >
                  {cat.name}
                </button>
              ))}
            </div>

            {/* Sort & View controls */}
            <div className="flex items-center justify-between">
              <div className="flex gap-1 bg-[#181b22] border border-[#2d323c] rounded-lg p-0.5">
                {[
                  { value: 'latest', label: '最新', icon: ClockIcon },
                  { value: 'popular', label: '热度', icon: TrendingUpIcon },
                  { value: 'rating', label: '好评', icon: HeartIcon },
                ].map(({ value, label, icon: Icon }) => (
                  <button
                    key={value}
                    onClick={() => setSort(value)}
                    className={`flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                      sort === value
                        ? 'bg-gray-900 text-white'
                        : 'text-[#9ca3af] hover:text-[#e5e7eb]'
                    }`}
                  >
                    <Icon size={12} />
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={handleRefresh}
                  disabled={refreshing}
                  className="p-2 hover:bg-[#23272f] rounded-lg transition-colors"
                >
                  <RefreshIcon size={14} className={refreshing ? 'animate-spin text-[#6b7280]' : 'text-[#9ca3af]'} />
                </button>
                <div className="flex bg-[#181b22] border border-[#2d323c] rounded-lg p-0.5">
                  <button
                    onClick={() => setViewMode('grid')}
                    className={`p-1.5 rounded-md transition-colors ${
                      viewMode === 'grid' ? 'bg-gray-900 text-white' : 'text-[#6b7280]'
                    }`}
                  >
                    <GridIcon size={14} />
                  </button>
                  <button
                    onClick={() => setViewMode('list')}
                    className={`p-1.5 rounded-md transition-colors ${
                      viewMode === 'list' ? 'bg-gray-900 text-white' : 'text-[#6b7280]'
                    }`}
                  >
                    <ListIcon size={14} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Novel List */}
        <div className="px-4 pb-4">
          {loading ? (
            <div className="space-y-4">
              {viewMode === 'grid' ? (
                <div className="grid grid-cols-2 gap-3">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="lg-card rounded-xl overflow-hidden animate-pulse">
                      <div className="aspect-[3/4] bg-[#23272f]" />
                      <div className="p-3">
                        <div className="h-4 bg-[#23272f] rounded w-3/4 mb-2" />
                        <div className="h-3 bg-[#0f1117] rounded w-1/2" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="lg-soft rounded-xl p-3 animate-pulse mb-3">
                    <div className="flex gap-3">
                      <div className="w-20 h-28 bg-[#23272f] rounded-lg flex-shrink-0" />
                      <div className="flex-1">
                        <div className="h-4 bg-[#23272f] rounded w-3/4 mb-2" />
                        <div className="h-3 bg-[#0f1117] rounded w-1/2 mb-2" />
                        <div className="h-3 bg-[#0f1117] rounded w-full" />
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          ) : novels.length === 0 ? (
            <Card className="border-[#23272f]">
              <CardContent className="py-16">
                <div className="text-center">
                  <div className="w-16 h-16 bg-[#23272f] rounded-xl flex items-center justify-center mx-auto mb-4">
                    <BookOpenIcon size={28} className="text-[#6b7280]" />
                  </div>
                  <h3 className="text-sm font-medium mb-1 text-[#f9fafb]">暂无小说</h3>
                  <p className="text-xs text-[#9ca3af]">
                    {keyword ? '没有找到匹配的小说' : '还没有小说内容，成为第一个创作者'}
                  </p>
                </div>
              </CardContent>
            </Card>
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-2 gap-3">
              {novels.map((novel) => (
                <button
                  key={novel.id}
                  onClick={() => router.push(`/novels/${novel.id}`)}
                  className="lg-card rounded-xl overflow-hidden text-left hover:shadow-md hover:border-[#2d323c] transition-all group"
                >
                  {/* Cover */}
                  <div className="aspect-[3/4] bg-[#0f1117] relative overflow-hidden">
                    {novel.cover ? (
                      <img
                        src={novel.cover}
                        alt={novel.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-2">
                        <BookOpenIcon size={32} className="text-gray-200" />
                        <span className="text-xs text-[#6b7280] line-clamp-2 text-center px-4">{novel.title}</span>
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />

                    {/* Status badge */}
                    <div className="absolute top-2 right-2 flex gap-1">
                      {novel.is_paid && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-orange-500/90 text-white font-medium backdrop-blur-sm">
                          付费
                        </span>
                      )}
                      <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium backdrop-blur-sm ${getStatusStyle(novel.status)}`}>
                        {getStatusText(novel.status)}
                      </span>
                    </div>

                    {/* Bottom overlay info */}
                    <div className="absolute bottom-0 left-0 right-0 p-3">
                      <h3 className="font-bold text-sm text-white line-clamp-1 drop-shadow-sm">{novel.title}</h3>
                      <p className="text-xs text-white/70 mt-0.5">{novel.author_name}</p>
                    </div>
                  </div>

                  {/* Stats */}
                  <div className="px-3 py-2.5">
                    <div className="flex items-center justify-between text-[11px] text-[#6b7280]">
                      <div className="flex items-center gap-2.5">
                        <span className="flex items-center gap-0.5">
                          <EyeIcon size={11} />
                          {formatNumber(novel.view_count)}
                        </span>
                        <span className="flex items-center gap-0.5">
                          <HeartIcon size={11} />
                          {formatNumber(novel.like_count)}
                        </span>
                      </div>
                      <span>{formatNumber(novel.word_count)}字</span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {novels.map((novel) => (
                <button
                  key={novel.id}
                  onClick={() => router.push(`/novels/${novel.id}`)}
                  className="w-full lg-card rounded-xl overflow-hidden text-left hover:shadow-md hover:border-[#2d323c] transition-all"
                >
                  <div className="flex gap-3 p-3">
                    {/* Cover */}
                    <div className="w-20 h-28 bg-[#0f1117] rounded-lg flex-shrink-0 overflow-hidden">
                      {novel.cover ? (
                        <img src={novel.cover} alt={novel.title} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center">
                          <BookOpenIcon size={24} className="text-gray-200" />
                        </div>
                      )}
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <h3 className="font-bold text-sm text-[#f9fafb] line-clamp-1">{novel.title}</h3>
                          <div className="flex gap-1 flex-shrink-0">
                            {novel.is_paid && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-orange-500/10 text-orange-400 font-medium">
                                付费
                              </span>
                            )}
                            <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${getStatusStyle(novel.status)}`}>
                              {getStatusText(novel.status)}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-[#9ca3af] mb-1.5">
                          <span>{novel.author_name}</span>
                          <span className="text-[#6b7280]">/</span>
                          <span>{novel.category_name}</span>
                        </div>
                        <p className="text-xs text-[#9ca3af] line-clamp-2 leading-relaxed">{novel.description}</p>
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-[#6b7280] mt-2">
                        <div className="flex items-center gap-2.5">
                          <span className="flex items-center gap-0.5">
                            <EyeIcon size={11} />
                            {formatNumber(novel.view_count)}
                          </span>
                          <span className="flex items-center gap-0.5">
                            <HeartIcon size={11} />
                            {formatNumber(novel.like_count)}
                          </span>
                          <span className="flex items-center gap-0.5">
                            <BookmarkIcon size={11} />
                            {formatNumber(novel.collection_count)}
                          </span>
                        </div>
                        <span>{formatNumber(novel.word_count)}字</span>
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <BottomNavigation />
    </div>
    )}
    </ResponsiveLayout>
  );
}
