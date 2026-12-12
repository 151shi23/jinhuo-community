'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  StarIcon,
  DownloadIcon,
  ShoppingCartIcon,
  MessageIcon,
  ChevronLeftIcon,
  EyeIcon,
  ShareIcon,
  HeartIcon,
} from '@/components/icons';

interface ThemeDetail {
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
  creatorId: number;
  creatorName: string;
  creatorLevel: string;
  isOfficial: boolean;
  reviewStatus: string;
  previewUrls: string[];
  target?: string;
  downloads: number;
  purchases: number;
  rating: number;
  ratingCount: number;
  createdAt: string;
  isOwned: boolean;
  isEquipped: boolean;
  isTrial?: boolean;
  trialEndsAt?: string;
  canTrial: boolean;
}

interface Review {
  id: number;
  themeId: number;
  userId: number;
  userName: string;
  rating: number;
  comment: string;
  helpfulCount: number;
  createdAt: string;
}

interface DesktopThemeDetailProps {
  user: any;
  theme: ThemeDetail;
  reviews: Review[];
  fireCoins: number;
  purchasing: boolean;
  equipping: boolean;
  trialing: boolean;
  onPurchase: () => void;
  onEquip: () => void;
  onUnequip: () => void;
  onTrial: () => void;
  isFavorited: boolean;
  onToggleFavorite: () => void;
  onNavigate: (path: string) => void;
}

const RARITY_CONFIG: Record<string, { name: string; color: string; bg: string }> = {
  common: { name: '普通', color: '#9CA3AF', bg: '#F3F4F6' },
  rare: { name: '稀有', color: '#3B82F6', bg: '#DBEAFE' },
  epic: { name: '史诗', color: '#8B5CF6', bg: '#EDE9FE' },
  legendary: { name: '传世', color: '#F59E0B', bg: '#FEF3C7' },
};

export default function DesktopThemeDetail({
  user,
  theme,
  reviews,
  fireCoins,
  purchasing,
  equipping,
  trialing,
  onPurchase,
  onEquip,
  onUnequip,
  onTrial,
  isFavorited,
  onToggleFavorite,
  onNavigate,
}: DesktopThemeDetailProps) {
  const router = useRouter();
  const [currentImageIndex, setCurrentImageIndex] = useState(0);

  const rarityConfig = RARITY_CONFIG[theme.rarity] || RARITY_CONFIG.common;
  const isExpiredTrial = theme.isTrial && theme.trialEndsAt && new Date(theme.trialEndsAt) < new Date();

  return (
    <div className="max-w-5xl mx-auto">
      <div className="grid grid-cols-5 gap-8">
        {/* 左侧：预览图 + 评价 */}
        <div className="col-span-3 space-y-6">
          {/* 预览图 */}
          <div className="relative bg-[#23272f] rounded-2xl overflow-hidden aspect-[16/10]">
            {theme.previewUrls && theme.previewUrls.length > 0 ? (
              <>
                <img
                  src={theme.previewUrls[currentImageIndex]}
                  alt={`${theme.name} 预览`}
                  className="w-full h-full object-cover"
                />
                {theme.previewUrls.length > 1 && (
                  <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2">
                    {theme.previewUrls.map((_, index) => (
                      <button
                        key={index}
                        onClick={() => setCurrentImageIndex(index)}
                        className={`w-2.5 h-2.5 rounded-full transition-colors ${
                          index === currentImageIndex ? 'bg-[#181b22]' : 'bg-[#181b22]/50'
                        }`}
                      />
                    ))}
                  </div>
                )}
              </>
            ) : (
              <div className="w-full h-full flex items-center justify-center text-[#6b7280]">
                <EyeIcon size={48} />
              </div>
            )}

            {/* 状态标签 */}
            <div className="absolute top-4 left-4 flex gap-2">
              {theme.isOfficial && (
                <span className="px-3 py-1 bg-gray-900 text-white text-xs font-medium rounded-full">官方</span>
              )}
              {theme.isTrial && !isExpiredTrial && (
                <span className="px-3 py-1 bg-orange-500 text-white text-xs font-medium rounded-full">试用中</span>
              )}
              {theme.isEquipped && (
                <span className="px-3 py-1 bg-green-500 text-white text-xs font-medium rounded-full">已装备</span>
              )}
            </div>

            {/* 收藏按钮 */}
            <button
              onClick={onToggleFavorite}
              className="absolute top-4 right-4 p-2.5 bg-[#181b22]/90 backdrop-blur-sm rounded-full hover:bg-[#181b22] transition-colors"
            >
              <HeartIcon size={16} className={isFavorited ? 'text-red-500 fill-red-500' : 'text-[#6b7280]'} />
            </button>
          </div>

          {/* 评价区 */}
          <div className="lg-card rounded-2xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-[#f9fafb]">用户评价 ({theme.ratingCount})</h3>
              <button className="text-xs text-blue-400 hover:text-blue-300 font-medium">写评价</button>
            </div>
            {reviews.length === 0 ? (
              <div className="text-center py-8">
                <MessageIcon size={24} className="mx-auto mb-2 text-[#6b7280]" />
                <p className="text-sm text-[#6b7280]">暂无评价，成为第一个评价者</p>
              </div>
            ) : (
              <div className="space-y-4">
                {reviews.slice(0, 5).map((review) => (
                  <div key={review.id} className="pb-4 border-b border-[#23272f] last:border-0">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-medium text-[#f9fafb]">{review.userName}</span>
                      <div className="flex items-center gap-0.5">
                        {[...Array(5)].map((_, i) => (
                          <StarIcon
                            key={i}
                            size={12}
                            className={i < review.rating ? 'text-yellow-400 fill-yellow-400' : 'text-gray-200'}
                          />
                        ))}
                      </div>
                    </div>
                    {review.comment && (
                      <p className="text-sm text-[#9ca3af]">{review.comment}</p>
                    )}
                  </div>
                ))}
                {reviews.length > 5 && (
                  <button className="w-full py-2 text-sm text-blue-400 hover:text-blue-300 font-medium">
                    查看全部 {reviews.length} 条评价
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* 右侧：信息 + 操作 */}
        <div className="col-span-2 space-y-4">
          {/* 名称和评分 */}
          <div>
            <h1 className="text-xl font-bold text-[#f9fafb] mb-2">{theme.name}</h1>
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-1">
                <StarIcon size={14} className="text-yellow-400 fill-yellow-400" />
                <span className="text-sm font-medium text-[#f9fafb]">
                  {theme.rating > 0 ? theme.rating.toFixed(1) : '-'}
                </span>
              </div>
              <span className="text-xs text-[#6b7280]">({theme.ratingCount} 评价)</span>
              <span
                className="px-2 py-0.5 rounded text-xs font-medium"
                style={{ backgroundColor: rarityConfig.bg, color: rarityConfig.color }}
              >
                {rarityConfig.name}
              </span>
            </div>
          </div>

          {/* 标签 */}
          {theme.tags && theme.tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {theme.tags.map((tag, index) => (
                <span key={index} className="px-2.5 py-1 bg-[#23272f] text-[#9ca3af] text-xs rounded-lg">
                  {tag}
                </span>
              ))}
            </div>
          )}

          {/* 价格 */}
          <div className="lg-card rounded-2xl p-5">
            <div className="flex items-end justify-between">
              <div>
                <div className="text-2xl font-bold" style={{ color: theme.price > 0 ? '#EF4444' : '#10B981' }}>
                  {theme.price > 0 ? `${theme.price} 🔥币` : '免费'}
                </div>
                <div className="text-xs text-[#6b7280] mt-1">
                  {user ? `余额: ${fireCoins} 🔥币` : '登录后购买'}
                </div>
              </div>
              <div className="text-xs text-[#6b7280] text-right">
                <div>{theme.downloads} 下载</div>
                <div>{theme.purchases} 购买</div>
              </div>
            </div>
          </div>

          {/* 操作按钮 */}
          <div className="space-y-2">
            {isExpiredTrial ? (
              <div className="bg-orange-500/10 border border-orange-500/20 rounded-xl p-4 text-center">
                <p className="text-sm text-orange-400 mb-2">试用已过期</p>
                <button
                  onClick={onPurchase}
                  disabled={purchasing || !user || fireCoins < theme.price}
                  className="w-full py-2.5 bg-orange-500 text-white rounded-lg text-sm font-medium hover:bg-orange-600 transition-colors disabled:opacity-50"
                >
                  {purchasing ? '购买中...' : `购买 ${theme.price}🔥币`}
                </button>
              </div>
            ) : theme.isEquipped ? (
              <button
                onClick={onUnequip}
                disabled={equipping}
                className="w-full py-3 bg-[#23272f] text-[#e5e7eb] rounded-xl text-sm font-medium hover:bg-[#2d323c] transition-colors disabled:opacity-50"
              >
                {equipping ? '卸下中...' : '卸下主题'}
              </button>
            ) : theme.isOwned ? (
              <button
                onClick={onEquip}
                disabled={equipping}
                className="w-full py-3 bg-gray-900 text-white rounded-xl text-sm font-medium hover:bg-gray-800 transition-colors disabled:opacity-50"
              >
                {equipping ? '装备中...' : '装备主题'}
              </button>
            ) : (
              <>
                {theme.canTrial && (
                  <button
                    onClick={onTrial}
                    disabled={trialing || !user}
                    className="w-full py-3 bg-blue-500 text-white rounded-xl text-sm font-medium hover:bg-blue-600 transition-colors disabled:opacity-50"
                  >
                    {trialing ? '试用中...' : '免费试用 5 分钟'}
                  </button>
                )}
                <button
                  onClick={onPurchase}
                  disabled={purchasing || !user || fireCoins < theme.price}
                  className="w-full py-3 bg-orange-500 text-white rounded-xl text-sm font-medium hover:bg-orange-600 transition-colors disabled:opacity-50"
                >
                  {purchasing ? '购买中...' : `购买 ${theme.price}🔥币`}
                </button>
              </>
            )}
          </div>

          {/* 描述 */}
          <div className="lg-card rounded-2xl p-5">
            <h3 className="text-sm font-semibold text-[#f9fafb] mb-2">主题介绍</h3>
            <p className="text-sm text-[#9ca3af] leading-relaxed">{theme.description}</p>
          </div>

          {/* 创作者信息 */}
          <div className="lg-card rounded-2xl p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-[#23272f] rounded-full flex items-center justify-center">
                  <span className="text-sm font-semibold text-[#9ca3af]">
                    {theme.creatorName?.charAt(0) || '?'}
                  </span>
                </div>
                <div>
                  <div className="text-sm font-medium text-[#f9fafb]">{theme.creatorName || '未知创作者'}</div>
                  <div className="text-xs text-[#6b7280]">
                    {theme.isOfficial ? '官方创作者' : `Lv.${theme.creatorLevel || 1}`}
                  </div>
                </div>
              </div>
              <button
                onClick={() => theme.creatorId && onNavigate(`/users/${theme.creatorId}`)}
                className="text-xs text-blue-400 hover:text-blue-300 font-medium"
              >
                查看主页
              </button>
            </div>
          </div>

          {/* 统计 */}
          <div className="grid grid-cols-3 gap-2">
            <div className="lg-soft rounded-xl p-3 text-center">
              <DownloadIcon size={14} className="mx-auto mb-1 text-[#6b7280]" />
              <div className="text-sm font-bold text-[#f9fafb]">{theme.downloads}</div>
              <div className="text-[10px] text-[#6b7280]">下载</div>
            </div>
            <div className="lg-soft rounded-xl p-3 text-center">
              <ShoppingCartIcon size={14} className="mx-auto mb-1 text-[#6b7280]" />
              <div className="text-sm font-bold text-[#f9fafb]">{theme.purchases}</div>
              <div className="text-[10px] text-[#6b7280]">购买</div>
            </div>
            <div className="lg-soft rounded-xl p-3 text-center">
              <MessageIcon size={14} className="mx-auto mb-1 text-[#6b7280]" />
              <div className="text-sm font-bold text-[#f9fafb]">{theme.ratingCount}</div>
              <div className="text-[10px] text-[#6b7280]">评价</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
