'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  SearchIcon,
  BookOpenIcon,
  PlusIcon,
  EyeIcon,
  HeartIcon,
  BookmarkIcon,
  ClockIcon,
  TrendingUpIcon,
  PenToolIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
} from '@/components/icons';
import { GridSkeleton } from '@/components/loading';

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

interface DesktopNovelsProps {
  user: any;
  novels: Novel[];
  keyword: string;
  onKeywordChange: (k: string) => void;
  selectedCategory: string;
  onCategoryChange: (c: string) => void;
  categories: { value: string; label: string }[];
  loading: boolean;
}

export default function DesktopNovels({
  user,
  novels,
  keyword,
  onKeywordChange,
  selectedCategory,
  onCategoryChange,
  categories,
  loading,
}: DesktopNovelsProps) {
  const router = useRouter();
  const [sort, setSort] = useState('latest');
  const [featuredIndex, setFeaturedIndex] = useState(0);
  const featuredTimerRef = useRef<NodeJS.Timeout | null>(null);

  const featuredNovels = novels.filter(n => n.view_count > 100 || n.like_count > 10).slice(0, 5);

  useEffect(() => {
    if (featuredNovels.length <= 1) return;
    featuredTimerRef.current = setInterval(() => {
      setFeaturedIndex(prev => (prev + 1) % featuredNovels.length);
    }, 5000);
    return () => {
      if (featuredTimerRef.current) clearInterval(featuredTimerRef.current);
    };
  }, [featuredNovels.length]);

  const formatNumber = (num: number) => {
    if (num >= 10000) return `${(num / 10000).toFixed(1)}万`;
    if (num >= 1000) return `${(num / 1000).toFixed(1)}k`;
    return num.toString();
  };

  const getStatusLabel = (status: string) => {
    const map: Record<string, string> = {
      ongoing: '连载中',
      completed: '已完结',
      paused: '暂停中',
    };
    return map[status] || status;
  };

  const getStatusStyle = (status: string) => {
    const map: Record<string, string> = {
      ongoing: 'bg-gray-900 text-white',
      completed: 'bg-[#23272f] text-[#f9fafb] font-semibold',
      paused: 'bg-[#23272f] text-[#9ca3af]',
    };
    return map[status] || 'bg-[#23272f] text-[#9ca3af]';
  };

  return (
    <div className="max-w-5xl mx-auto">
      {/* Featured Carousel */}
      {!loading && featuredNovels.length > 0 && (
        <div className="mb-8">
          <div className="relative overflow-hidden rounded-xl bg-gray-900 h-52">
            {featuredNovels.map((novel, idx) => (
              <div
                key={novel.id}
                className={`absolute inset-0 transition-opacity duration-700 ${
                  idx === featuredIndex ? 'opacity-100' : 'opacity-0'
                }`}
              >
                <button
                  onClick={() => router.push(`/novels/${novel.id}`)}
                  className="w-full h-full text-left flex"
                >
                  <div className="w-36 flex-shrink-0 relative overflow-hidden">
                    {novel.cover ? (
                      <img src={novel.cover} alt={novel.title} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full bg-gray-800 flex items-center justify-center">
                        <BookOpenIcon size={32} className="text-[#9ca3af]" />
                      </div>
                    )}
                  </div>
                  <div className="flex-1 p-6 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center gap-2 mb-3">
                        <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-[#181b22]/10 text-white/60 font-medium">
                          精选推荐
                        </span>
                        {novel.is_paid && (
                          <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-orange-500/20 text-orange-300 font-medium">
                            付费
                          </span>
                        )}
                      </div>
                      <h3 className="font-bold text-white text-xl line-clamp-1 mb-2">{novel.title}</h3>
                      <p className="text-white/40 text-sm line-clamp-2 leading-relaxed">{novel.description}</p>
                    </div>
                    <div className="flex items-center gap-4 text-xs text-white/30">
                      <span>{novel.author_name}</span>
                      <span className="flex items-center gap-1"><EyeIcon size={12} />{formatNumber(novel.view_count)}</span>
                      <span className="flex items-center gap-1"><HeartIcon size={12} />{formatNumber(novel.like_count)}</span>
                      <span>{formatNumber(novel.word_count)}字</span>
                    </div>
                  </div>
                </button>
              </div>
            ))}

            {/* Navigation */}
            {featuredNovels.length > 1 && (
              <>
                <button
                  onClick={() => setFeaturedIndex(prev => (prev - 1 + featuredNovels.length) % featuredNovels.length)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-[#181b22]/10 hover:bg-[#181b22]/20 text-white/60 transition-colors"
                >
                  <ChevronLeftIcon size={16} />
                </button>
                <button
                  onClick={() => setFeaturedIndex(prev => (prev + 1) % featuredNovels.length)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-[#181b22]/10 hover:bg-[#181b22]/20 text-white/60 transition-colors"
                >
                  <ChevronRightIcon size={16} />
                </button>
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
                  {featuredNovels.map((_, idx) => (
                    <button
                      key={idx}
                      onClick={() => setFeaturedIndex(idx)}
                      className={`h-1 rounded-full transition-all ${
                        idx === featuredIndex ? 'w-6 bg-[#181b22]' : 'w-1.5 bg-[#181b22]/30'
                      }`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Search & Controls */}
      <div className="flex items-center gap-4 mb-6">
        <div className="flex-1 relative">
          <SearchIcon size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6b7280]" />
          <input
            type="text"
            value={keyword}
            onChange={(e) => onKeywordChange(e.target.value)}
            placeholder="搜索小说名称或描述..."
            className="w-full pl-10 pr-4 py-2.5 bg-[#181b22] border border-[#2d323c] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-gray-900/10 focus:border-[#2d323c] transition-all"
          />
        </div>
        <div className="lg-soft flex gap-1 rounded-lg p-0.5 border border-[rgba(255,255,255,0.06)]">
          {[
            { value: 'latest', label: '最新', icon: ClockIcon },
            { value: 'popular', label: '热度', icon: TrendingUpIcon },
            { value: 'rating', label: '好评', icon: HeartIcon },
          ].map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              onClick={() => setSort(value)}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                sort === value ? 'bg-gray-900 text-white' : 'text-[#9ca3af] hover:text-[#e5e7eb]'
              }`}
            >
              <Icon size={12} />
              {label}
            </button>
          ))}
        </div>
        {user && (
          <button
            onClick={() => router.push('/novels/manage')}
            className="flex items-center gap-2 px-4 py-2.5 bg-gray-900 text-white text-sm font-medium rounded-xl hover:bg-gray-800 transition-colors flex-shrink-0"
          >
            <PenToolIcon size={14} />
            创作
          </button>
        )}
      </div>

      {/* Category tabs */}
      <div className="flex items-center gap-2 mb-6 overflow-x-auto scrollbar-hide">
        {categories.map((cat) => (
          <button
            key={cat.value}
            onClick={() => onCategoryChange(cat.value)}
            className={`flex-shrink-0 px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              selectedCategory === cat.value
                ? 'bg-gray-900 text-white'
                : 'bg-[#181b22] text-[#9ca3af] border border-[#2d323c] hover:bg-[#0f1117]'
            }`}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {/* Novel Grid */}
      {loading ? (
        <GridSkeleton count={6} cols={3} />
      ) : novels.length === 0 ? (
        <div className="text-center py-20 lg-card rounded-xl">
          <div className="w-16 h-16 mx-auto mb-4 bg-[#0f1117] rounded-xl flex items-center justify-center">
            <BookOpenIcon size={24} className="text-[#6b7280]" />
          </div>
          <p className="text-sm text-[#9ca3af] mb-1">暂无小说</p>
          <p className="text-xs text-[#6b7280]">成为第一个创作者</p>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-5">
          {novels.map((novel) => (
            <button
              key={novel.id}
              onClick={() => router.push(`/novels/${novel.id}`)}
              className="lg-card lg-hover rounded-xl overflow-hidden text-left group"
            >
              {/* Cover */}
              <div className="h-48 bg-[#0f1117] relative overflow-hidden">
                {novel.cover ? (
                  <img src={novel.cover} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center gap-2">
                    <BookOpenIcon size={32} className="text-gray-200" />
                    <span className="text-xs text-[#6b7280] line-clamp-2 text-center px-6">{novel.title}</span>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent" />
                <div className="absolute top-2 right-2 flex gap-1">
                  {novel.is_paid && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-orange-500/90 text-white font-medium backdrop-blur-sm">
                      付费
                    </span>
                  )}
                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium backdrop-blur-sm ${getStatusStyle(novel.status)}`}>
                    {getStatusLabel(novel.status)}
                  </span>
                </div>
              </div>

              <div className="p-4">
                <h3 className="text-sm font-bold text-[#f9fafb] line-clamp-1 mb-1">{novel.title}</h3>
                <p className="text-xs text-[#6b7280] line-clamp-2 mb-3 leading-relaxed">{novel.description || '暂无简介'}</p>
                <div className="flex items-center justify-between">
                  <span className="text-xs text-[#9ca3af]">{novel.author_name}</span>
                  <div className="flex items-center gap-3 text-[11px] text-[#6b7280]">
                    <span className="flex items-center gap-0.5"><EyeIcon size={11} />{formatNumber(novel.view_count)}</span>
                    <span className="flex items-center gap-0.5"><HeartIcon size={11} />{formatNumber(novel.like_count)}</span>
                    <span>{formatNumber(novel.word_count)}字</span>
                  </div>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
