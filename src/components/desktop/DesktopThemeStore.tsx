'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import {
  SearchIcon,
  FilterIcon,
  ChevronDownIcon,
  CoinIcon,
  PaletteIcon,
  HeartIcon,
  DownloadIcon,
  BookOpenIcon,
  StarIcon,
} from '@/components/icons';

interface Theme {
  id: number;
  name: string;
  description: string;
  type: string;
  price: number;
  preview: string;
  author: string;
  downloads: number;
  likes: number;
  isFree: boolean;
  tags: string[];
}

interface DesktopThemeStoreProps {
  user: any;
  themes: Theme[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedType: string;
  onTypeChange: (t: string) => void;
  types: { value: string; label: string }[];
  fireCoins: number;
  onNavigate: (path: string) => void;
  loading: boolean;
}

export default function DesktopThemeStore({
  user,
  themes,
  searchQuery,
  onSearchChange,
  selectedType,
  onTypeChange,
  types,
  fireCoins,
  onNavigate,
  loading,
}: DesktopThemeStoreProps) {
  const router = useRouter();

  return (
    <div className="max-w-4xl mx-auto">
      {/* 搜索与筛选 */}
      <div className="flex items-center gap-4 mb-6">
        <div className="flex-1 relative">
          <SearchIcon size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#6b7280]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="搜索主题..."
            className="w-full pl-10 pr-4 py-2.5 bg-[#181b22] border border-[#2d323c] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-gray-900/10 focus:border-[#2d323c] transition-all"
          />
        </div>
        <div className="flex items-center gap-2">
          <div className="text-sm font-medium text-[#f9fafb] px-3 py-2 bg-[#181b22] rounded-xl border border-[#23272f]">
            {fireCoins} 🔥
          </div>
          {user && (
            <button
              onClick={() => onNavigate('/theme-store-v3/my-themes')}
              className="px-4 py-2.5 bg-gray-900 text-white text-sm font-medium rounded-xl hover:bg-gray-800 transition-colors"
            >
              我的主题
            </button>
          )}
        </div>
      </div>

      {/* 类型筛选 */}
      <div className="flex items-center gap-2 mb-6 overflow-x-auto scrollbar-hide">
        {types.map((type) => (
          <button
            key={type.value}
            onClick={() => onTypeChange(type.value)}
            className={`flex-shrink-0 px-3.5 py-1.5 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5 ${
              selectedType === type.value
                ? 'bg-gray-900 text-white'
                : 'bg-[#181b22] text-[#9ca3af] border border-[#2d323c] hover:bg-[#0f1117]'
            }`}
          >
            {type.label}
          </button>
        ))}
      </div>

      {/* 主题列表 */}
      {loading ? (
        <div className="grid grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="lg-card rounded-2xl overflow-hidden animate-pulse">
              <div className="h-32 bg-[#0f1117]" />
              <div className="p-4">
                <div className="h-4 bg-[#23272f] rounded w-3/4 mb-2" />
                <div className="h-3 bg-[#0f1117] rounded w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : themes.length === 0 ? (
        <div className="text-center py-20 bg-[#181b22] rounded-2xl border border-[#23272f]">
          <div className="w-16 h-16 mx-auto mb-4 bg-[#0f1117] rounded-2xl flex items-center justify-center">
            <PaletteIcon size={24} className="text-[#6b7280]" />
          </div>
          <p className="text-sm text-[#9ca3af]">暂无主题</p>
        </div>
      ) : (
        <div className="grid grid-cols-3 gap-4">
          {themes.map((theme) => (
            <button
              key={theme.id}
              onClick={() => onNavigate(`/theme-store-v3/${theme.id}`)}
              className="lg-card rounded-2xl overflow-hidden text-left hover:shadow-md hover:border-[#2d323c] transition-all group"
            >
              {/* 预览图 */}
              <div className="h-32 bg-[#0f1117] relative overflow-hidden">
                {theme.preview ? (
                  <img src={theme.preview} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100">
                    <PaletteIcon size={24} className="text-[#6b7280]" />
                  </div>
                )}
                <div className="absolute top-2 right-2">
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                    theme.isFree
                      ? 'bg-green-500/10 text-green-400'
                      : 'bg-orange-500/10 text-orange-400'
                  }`}>
                    {theme.isFree ? '免费' : `${theme.price} 🔥`}
                  </span>
                </div>
              </div>

              <div className="p-4">
                <h3 className="text-sm font-semibold text-[#f9fafb] line-clamp-1 mb-1">{theme.name}</h3>
                <p className="text-xs text-[#6b7280] line-clamp-2 mb-3">{theme.description}</p>
                <div className="flex items-center justify-between text-xs text-[#6b7280]">
                  <span>{theme.author}</span>
                  <div className="flex items-center gap-2">
                    <span className="flex items-center gap-0.5">
                      <DownloadIcon size={10} />
                      {theme.downloads}
                    </span>
                    <span className="flex items-center gap-0.5">
                      <HeartIcon size={10} />
                      {theme.likes}
                    </span>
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
