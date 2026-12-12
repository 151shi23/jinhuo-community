'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ShoppingCartIcon, CheckIcon, StarIcon, HeartIcon } from '@/components/icons';

interface ThemeCardProps {
  theme: {
    id: number;
    name: string;
    description: string;
    type: string;
    subType?: string;
    rarity: string;
    category: string;
    tags: string[];
    price: number;
    priceTier: string;
    creatorName: string;
    isOfficial: boolean;
    reviewStatus: string;
    previewUrls: string[];
    downloads: number;
    purchases: number;
    rating: number;
    ratingCount: number;
    isOwned: boolean;
    isEquipped: boolean;
    isTrial?: boolean;
    isExpiredTrial?: boolean;
    trialEndsAt?: string;
  };
  onPurchase?: (themeId: number) => void;
  onEquip?: (themeId: number) => void;
  onUnequip?: (themeId: number) => void;
  onFavorite?: (themeId: number) => void;
  isPurchasing?: boolean;
  isEquipping?: boolean;
  showFavorite?: boolean;
  isFavorited?: boolean;
}

const RARITY_CONFIG = {
  common: { name: '普通', color: '#9CA3AF', borderColor: '#D1D5DB' },
  rare: { name: '稀有', color: '#3B82F6', borderColor: '#93C5FD' },
  epic: { name: '史诗', color: '#8B5CF6', borderColor: '#C4B5FD' },
  legendary: { name: '传世', color: '#F59E0B', borderColor: '#FCD34D' },
};

const PRICE_TIER_CONFIG = {
  free: { name: '免费', color: '#10B981' },
  normal: { name: '普通', color: '#3B82F6' },
  premium: { name: '优质', color: '#8B5CF6' },
  exclusive: { name: '精品', color: '#F59E0B' },
  legendary: { name: '传世', color: '#EF4444' },
};

export default function ThemeCard({
  theme,
  onPurchase,
  onEquip,
  onUnequip,
  onFavorite,
  isPurchasing = false,
  isEquipping = false,
  showFavorite = true,
  isFavorited = false,
}: ThemeCardProps) {
  const router = useRouter();
  const [imageLoaded, setImageLoaded] = useState(false);
  const [imageError, setImageError] = useState(false);

  const rarityConfig = RARITY_CONFIG[theme.rarity as keyof typeof RARITY_CONFIG] || RARITY_CONFIG.common;
  const priceTierConfig = PRICE_TIER_CONFIG[theme.priceTier as keyof typeof PRICE_TIER_CONFIG];

  const handleCardClick = () => {
    router.push(`/theme-store-v3/${theme.id}`);
  };

  const handleActionClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (theme.isEquipped) {
      onUnequip?.(theme.id);
    } else if (theme.isOwned) {
      onEquip?.(theme.id);
    } else {
      onPurchase?.(theme.id);
    }
  };

  const handleFavoriteClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onFavorite?.(theme.id);
  };

  const previewImage = theme.previewUrls?.[0] || '/default-theme-preview.png';
  const isExpiredTrial = theme.isTrial && theme.trialEndsAt && new Date(theme.trialEndsAt) < new Date();

  return (
    <div
      onClick={handleCardClick}
      className="group bg-[#181b22] rounded-2xl overflow-hidden border border-[#23272f] hover:border-[#2d323c] transition-all duration-200 hover:shadow-md cursor-pointer"
      style={{
        boxShadow: theme.rarity === 'legendary' ? '0 0 20px rgba(245, 158, 11, 0.15)' : undefined,
      }}
    >
      {/* 预览图 */}
      <div className="relative h-40 bg-[#0f1117] overflow-hidden">
        {!imageLoaded && !imageError && (
          <div className="absolute inset-0 bg-[#23272f] animate-pulse" />
        )}
        {imageError ? (
          <div className="absolute inset-0 flex items-center justify-center text-[#6b7280]">
            <svg
              className="w-12 h-12"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
              />
            </svg>
          </div>
        ) : (
          <img
            src={previewImage}
            alt={theme.name}
            className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-105 ${
              imageLoaded ? 'opacity-100' : 'opacity-0'
            }`}
            onLoad={() => setImageLoaded(true)}
            onError={() => {
              setImageError(true);
              setImageLoaded(true);
            }}
          />
        )}

        {/* 状态标签 */}
        <div className="absolute top-2 left-2 flex gap-1">
          {theme.isOfficial && (
            <span className="px-2 py-0.5 bg-gray-900 text-white text-[10px] font-medium rounded-full">
              官方
            </span>
          )}
          {theme.isTrial && (
            <span className="px-2 py-0.5 bg-orange-500 text-white text-[10px] font-medium rounded-full">
              试用
            </span>
          )}
          {theme.isEquipped && (
            <span className="px-2 py-0.5 bg-green-500 text-white text-[10px] font-medium rounded-full">
              已装备
            </span>
          )}
          {theme.isOwned && !theme.isEquipped && (
            <span className="px-2 py-0.5 bg-blue-500 text-white text-[10px] font-medium rounded-full">
              已拥有
            </span>
          )}
        </div>

        {/* 收藏按钮 */}
        {showFavorite && (
          <button
            onClick={handleFavoriteClick}
            className="absolute top-2 right-2 p-1.5 bg-[#181b22]/90 backdrop-blur-sm rounded-full hover:bg-[#181b22] transition-colors"
          >
            <HeartIcon
              size={14}
              className={isFavorited ? 'text-red-500 fill-red-500' : 'text-[#6b7280]'}
            />
          </button>
        )}

        {/* 稀有度边框 */}
        <div
          className="absolute bottom-0 left-0 right-0 h-1"
          style={{ backgroundColor: rarityConfig.color }}
        />
      </div>

      {/* 信息内容 */}
      <div className="p-3 space-y-2">
        {/* 标题和评分 */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex-1 min-w-0">
            <h3 className="text-sm font-semibold text-[#f9fafb] truncate mb-1">
              {theme.name}
            </h3>
            <div className="flex items-center gap-1">
              <StarIcon size={12} className="text-yellow-400 fill-yellow-400" />
              <span className="text-xs text-[#9ca3af]">
                {theme.rating > 0 ? parseFloat(String(theme.rating)).toFixed(1) : '-'}
              </span>
              <span className="text-xs text-[#6b7280]">
                ({theme.ratingCount})
              </span>
            </div>
          </div>
          <span
            className="px-2 py-0.5 rounded text-[10px] font-medium whitespace-nowrap"
            style={{
              backgroundColor: `${rarityConfig.color}15`,
              color: rarityConfig.color,
              border: `1px solid ${rarityConfig.borderColor}`,
            }}
          >
            {rarityConfig.name}
          </span>
        </div>

        {/* 描述 */}
        <p className="text-xs text-[#9ca3af] line-clamp-2 min-h-[32px]">
          {theme.description}
        </p>

        {/* 标签 */}
        {theme.tags && theme.tags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {theme.tags.slice(0, 3).map((tag, index) => (
              <span
                key={index}
                className="px-1.5 py-0.5 bg-[#23272f] text-[#9ca3af] text-[10px] rounded"
              >
                {tag}
              </span>
            ))}
            {theme.tags.length > 3 && (
              <span className="px-1.5 py-0.5 bg-[#23272f] text-[#9ca3af] text-[10px] rounded">
                +{theme.tags.length - 3}
              </span>
            )}
          </div>
        )}

        {/* 底部信息 */}
        <div className="flex items-center justify-between pt-2 border-t border-[#23272f]">
          <div className="flex items-center gap-2">
            <span className="text-[10px] text-[#6b7280]">by {theme.creatorName}</span>
            <span className="text-[10px] text-[#6b7280]">
              {theme.downloads} 下载
            </span>
          </div>
          <div
            className="text-sm font-bold"
            style={{ color: parseFloat(String(theme.price)) > 0 ? '#EF4444' : '#10B981' }}
          >
            {parseFloat(String(theme.price)) > 0 ? `${theme.price}🔥币` : '免费'}
          </div>
        </div>

        {/* 操作按钮 */}
        {theme.isExpiredTrial ? (
          <button
            onClick={(e) => { e.stopPropagation(); onPurchase?.(theme.id); }}
            disabled={isPurchasing}
            className="w-full mt-2 py-2 bg-orange-500 text-white rounded-lg text-xs font-medium hover:bg-orange-600 transition-colors disabled:opacity-50"
          >
            {isPurchasing ? '购买中...' : `${theme.price}🔥币 购买`}
          </button>
        ) : theme.isEquipped ? (
          <button
            onClick={handleActionClick}
            disabled={isEquipping}
            className="w-full mt-2 py-2 bg-[#23272f] text-[#e5e7eb] rounded-lg text-xs font-medium hover:bg-[#2d323c] transition-colors disabled:opacity-50"
          >
            {isEquipping ? '卸下中...' : '卸下'}
          </button>
        ) : theme.isOwned ? (
          <button
            onClick={handleActionClick}
            disabled={isEquipping}
            className="w-full mt-2 py-2 bg-gray-900 text-white rounded-lg text-xs font-medium hover:bg-gray-800 transition-colors disabled:opacity-50"
          >
            {isEquipping ? '装备中...' : '装备'}
          </button>
        ) : (
          <button
            onClick={handleActionClick}
            disabled={isPurchasing}
            className="w-full mt-2 py-2 bg-orange-500 text-white rounded-lg text-xs font-medium hover:bg-orange-600 transition-colors disabled:opacity-50"
          >
            {isPurchasing ? '购买中...' : `${theme.price}🔥币`}
          </button>
        )}
      </div>
    </div>
  );
}
