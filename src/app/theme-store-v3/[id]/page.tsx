'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  ChevronLeftIcon,
  StarIcon,
  DownloadIcon,
  ShoppingCartIcon,
  CheckIcon,
  ShareIcon,
  HeartIcon,
  MessageIcon,
  EyeIcon,
  CalendarIcon,
} from '@/components/icons';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import DesktopThemeDetail from '@/components/desktop/DesktopThemeDetail';
import { useIsDesktop } from '@/hooks/use-device';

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
  metadata: {
    css?: string;
    variables?: Record<string, string>;
    svg?: string;
    gifs?: Array<{ target: string; url: string }>;
  };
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

const RARITY_CONFIG = {
  common: { name: '普通', color: '#9CA3AF', bg: '#F3F4F6' },
  rare: { name: '稀有', color: '#3B82F6', bg: '#DBEAFE' },
  epic: { name: '史诗', color: '#8B5CF6', bg: '#EDE9FE' },
  legendary: { name: '传世', color: '#F59E0B', bg: '#FEF3C7' },
};

export default function ThemeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const [themeId, setThemeId] = useState<number | null>(null);
  const [theme, setTheme] = useState<ThemeDetail | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [user, setUser] = useState<any>(null);
  const [fireCoins, setFireCoins] = useState(0);
  const [loading, setLoading] = useState(true);
  const [purchasing, setPurchasing] = useState(false);
  const [equipping, setEquipping] = useState(false);
  const [trialing, setTrialing] = useState(false);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [showPreview, setShowPreview] = useState(false);
  const [isFavorited, setIsFavorited] = useState(false);

  useEffect(() => {
    params.then(({ id }) => {
      setThemeId(parseInt(id));
    });
  }, [params]);

  useEffect(() => {
    if (themeId) {
      loadTheme();
      loadReviews();
    }
    const userStr = localStorage.getItem('user');
    if (userStr) {
      const userData = JSON.parse(userStr);
      setUser(userData);
      loadFireCoins(userData.id);
    }
  }, [themeId]);

  const loadTheme = async () => {
    if (!themeId) return;
    try {
      setLoading(true);
      const response = await fetch(`/api/theme-store/preview?themeId=${themeId}`);
      const data = await response.json();
      if (data.success) {
        // 转换类型确保正确性
        const themeData = {
          ...data.theme,
          rating: parseFloat(String(data.theme.rating || 0)),
          price: parseFloat(String(data.theme.price || 0)),
          downloads: parseInt(String(data.theme.downloads || 0)),
          purchases: parseInt(String(data.theme.purchases || 0)),
          ratingCount: parseInt(String(data.theme.ratingCount || 0)),
        };
        setTheme(themeData);
      }
    } catch (error) {
      console.error('加载主题详情失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadReviews = async () => {
    if (!themeId) return;
    try {
      const response = await fetch(`/api/theme-store/reviews?themeId=${themeId}`);
      const data = await response.json();
      if (data.success) {
        setReviews(data.reviews || []);
      }
    } catch (error) {
      console.error('加载评价失败:', error);
    }
  };

  const loadFireCoins = async (userId: number) => {
    try {
      const response = await fetch('/api/user/fire-coins', {
        headers: { 'Authorization': `Bearer ${userId}` },
      });
      const data = await response.json();
      if (data.success) setFireCoins(data.fireCoins || 0);
    } catch (error) {
      console.error('加载🔥币失败:', error);
    }
  };

  const handlePurchase = async () => {
    if (!theme || !user) return;

    if (fireCoins < theme.price) {
      alert(`🔥币余额不足，需要 ${theme.price}🔥币，当前仅有 ${fireCoins}🔥币`);
      return;
    }

    if (!confirm(`确定要花费 ${theme.price}🔥币 购买"${theme.name}"吗？`)) return;

    setPurchasing(true);
    try {
      const response = await fetch('/api/theme-store/purchase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, themeId: theme.id }),
      });
      const data = await response.json();
      if (data.success) {
        window.dispatchEvent(new CustomEvent('theme-reload'));
        loadFireCoins(user.id);
        loadTheme();
      } else {
        alert(data.error || '购买失败');
      }
    } catch (error) {
      alert('购买失败，请重试');
    } finally {
      setPurchasing(false);
    }
  };

  const handleEquip = async () => {
    if (!theme || !user) return;

    setEquipping(true);
    try {
      const response = await fetch('/api/theme-store/equip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, themeId: theme.id }),
      });
      const data = await response.json();
      if (data.success) {
        window.dispatchEvent(new CustomEvent('theme-reload'));
        loadTheme();
      } else {
        alert(data.error || '装备失败');
      }
    } catch (error) {
      alert('装备失败，请重试');
    } finally {
      setEquipping(false);
    }
  };

  const handleUnequip = async () => {
    if (!theme || !user) return;

    if (!confirm('确定要卸下当前主题吗？')) return;

    setEquipping(true);
    try {
      const response = await fetch(`/api/theme-store/equip?userId=${user.id}&themeId=${theme.id}`, {
        method: 'DELETE',
      });
      const data = await response.json();
      if (data.success) {
        window.dispatchEvent(new CustomEvent('theme-reload'));
        loadTheme();
      } else {
        alert(data.error || '卸下失败');
      }
    } catch (error) {
      alert('卸下失败，请重试');
    } finally {
      setEquipping(false);
    }
  };

  const handleTrial = async () => {
    if (!theme || !user) return;

    if (!theme.canTrial) {
      alert('该主题不支持试用');
      return;
    }

    setTrialing(true);
    try {
      const response = await fetch('/api/theme-store/purchase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, themeId: theme.id, isTrial: true }),
      });
      const data = await response.json();
      if (data.success) {
        window.dispatchEvent(new CustomEvent('theme-reload'));
        loadTheme();
      } else {
        alert(data.error || '试用失败');
      }
    } catch (error) {
      alert('试用失败，请重试');
    } finally {
      setTrialing(false);
    }
  };

  if (loading || !theme) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#2d323c] border-t-gray-900 rounded-full animate-spin" />
      </div>
    );
  }

  const rarityConfig = RARITY_CONFIG[theme.rarity as keyof typeof RARITY_CONFIG] || RARITY_CONFIG.common;
  const isExpiredTrial = theme.isTrial && theme.trialEndsAt && new Date(theme.trialEndsAt) < new Date();

  return (
    <ResponsiveLayout user={user} title="主题详情" showRightPanel={false}>
    {isDesktop && theme ? (
      <DesktopThemeDetail
        user={user}
        theme={theme}
        reviews={reviews}
        fireCoins={fireCoins}
        purchasing={purchasing}
        equipping={equipping}
        trialing={trialing}
        onPurchase={handlePurchase}
        onEquip={handleEquip}
        onUnequip={handleUnequip}
        onTrial={handleTrial}
        isFavorited={isFavorited}
        onToggleFavorite={() => setIsFavorited(!isFavorited)}
        onNavigate={(path) => router.push(path)}
      />
    ) : (
    <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0">
      {/* 顶部导航 */}
      <header className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-2xl mx-auto px-4 h-12 flex items-center justify-between">
          <button onClick={() => router.back()} className="text-[#9ca3af] hover:text-[#f9fafb]">
            <ChevronLeftIcon size={20} />
          </button>
          <h1 className="text-base font-semibold text-[#f9fafb] truncate flex-1 px-4">
            {theme.name}
          </h1>
          <button className="text-[#9ca3af] hover:text-[#f9fafb]">
            <ShareIcon size={18} />
          </button>
        </div>
      </header>

      {/* 预览图 */}
      <div className="max-w-2xl mx-auto px-4 py-4">
        <div className="relative bg-[#23272f] rounded-2xl overflow-hidden aspect-[4/3]">
          {theme.previewUrls && theme.previewUrls.length > 0 ? (
            <>
              <img
                src={theme.previewUrls[currentImageIndex]}
                alt={`${theme.name} 预览`}
                className="w-full h-full object-cover"
              />
              {theme.previewUrls.length > 1 && (
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1">
                  {theme.previewUrls.map((_, index) => (
                    <button
                      key={index}
                      onClick={() => setCurrentImageIndex(index)}
                      className={`w-2 h-2 rounded-full transition-colors ${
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
          <div className="absolute top-3 left-3 flex gap-1">
            {theme.isOfficial && (
              <span className="px-2 py-1 bg-gray-900 text-white text-xs font-medium rounded-full">
                官方
              </span>
            )}
            {theme.isTrial && (
              <span className="px-2 py-1 bg-orange-500 text-white text-xs font-medium rounded-full">
                试用
              </span>
            )}
            {theme.isEquipped && (
              <span className="px-2 py-1 bg-green-500 text-white text-xs font-medium rounded-full">
                已装备
              </span>
            )}
          </div>
        </div>
      </div>

      {/* 主题信息 */}
      <div className="max-w-2xl mx-auto px-4 py-4 space-y-4">
        {/* 标题和价格 */}
        <div>
          <div className="flex items-start justify-between gap-3 mb-2">
            <div className="flex-1">
              <h2 className="text-lg font-bold text-[#f9fafb] mb-1">{theme.name}</h2>
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1">
                  <StarIcon size={14} className="text-yellow-400 fill-yellow-400" />
                  <span className="text-sm font-medium text-[#f9fafb]">
                    {theme.rating > 0 ? theme.rating.toFixed(1) : '-'}
                  </span>
                </div>
                <span className="text-xs text-[#6b7280]">({theme.ratingCount} 评价)</span>
                <span className="px-2 py-0.5 rounded text-[10px] font-medium" style={{ backgroundColor: rarityConfig.bg, color: rarityConfig.color }}>
                  {rarityConfig.name}
                </span>
              </div>
            </div>
            <div className="text-right">
              <div className="text-2xl font-bold" style={{ color: theme.price > 0 ? '#EF4444' : '#10B981' }}>
                {theme.price > 0 ? `${theme.price}🔥币` : '免费'}
              </div>
              <div className="text-xs text-[#6b7280]">已下载 {theme.downloads} 次</div>
            </div>
          </div>

          {/* 标签 */}
          {theme.tags && theme.tags.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {theme.tags.map((tag, index) => (
                <span key={index} className="px-2 py-1 bg-[#23272f] text-[#9ca3af] text-xs rounded">
                  {tag}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* 描述 */}
        <div className="lg-card rounded-2xl p-4">
          <h3 className="text-sm font-semibold text-[#f9fafb] mb-2">主题介绍</h3>
          <p className="text-sm text-[#9ca3af] leading-relaxed">{theme.description}</p>
        </div>

        {/* 创作者信息 */}
        <div className="lg-card rounded-2xl p-4">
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
                  {theme.isOfficial ? '官方创作者' : '创作者'}
                </div>
              </div>
            </div>
            <button className="text-xs text-blue-400 hover:text-blue-300">
              查看主页
            </button>
          </div>
        </div>

        {/* 统计信息 */}
        <div className="grid grid-cols-3 gap-2">
          <div className="lg-soft rounded-2xl p-3 text-center">
            <DownloadIcon size={16} className="mx-auto mb-1 text-[#6b7280]" />
            <div className="text-lg font-bold text-[#f9fafb]">{theme.downloads}</div>
            <div className="text-xs text-[#6b7280]">下载</div>
          </div>
          <div className="lg-soft rounded-2xl p-3 text-center">
            <ShoppingCartIcon size={16} className="mx-auto mb-1 text-[#6b7280]" />
            <div className="text-lg font-bold text-[#f9fafb]">{theme.purchases}</div>
            <div className="text-xs text-[#6b7280]">购买</div>
          </div>
          <div className="lg-soft rounded-2xl p-3 text-center">
            <MessageIcon size={16} className="mx-auto mb-1 text-[#6b7280]" />
            <div className="text-lg font-bold text-[#f9fafb]">{theme.ratingCount}</div>
            <div className="text-xs text-[#6b7280]">评价</div>
          </div>
        </div>

        {/* 操作按钮 */}
        <div className="space-y-2">
          {isExpiredTrial ? (
            <div className="bg-orange-500/10 border border-orange-500/20 rounded-2xl p-4 text-center">
              <p className="text-sm text-orange-400">试用已过期</p>
            </div>
          ) : theme.isEquipped ? (
            <button
              onClick={handleUnequip}
              disabled={equipping}
              className="w-full py-3 bg-[#23272f] text-[#e5e7eb] rounded-xl text-sm font-medium hover:bg-[#2d323c] transition-colors disabled:opacity-50"
            >
              {equipping ? '卸下中...' : '卸下主题'}
            </button>
          ) : theme.isOwned ? (
            <button
              onClick={handleEquip}
              disabled={equipping}
              className="w-full py-3 bg-gray-900 text-white rounded-xl text-sm font-medium hover:bg-gray-800 transition-colors disabled:opacity-50"
            >
              {equipping ? '装备中...' : '装备主题'}
            </button>
          ) : (
            <>
              {theme.canTrial && (
                <button
                  onClick={handleTrial}
                  disabled={trialing}
                  className="w-full py-3 bg-blue-500 text-white rounded-xl text-sm font-medium hover:bg-blue-600 transition-colors disabled:opacity-50"
                >
                  {trialing ? '试用中...' : '免费试用 5 分钟'}
                </button>
              )}
              <button
                onClick={handlePurchase}
                disabled={purchasing || fireCoins < theme.price}
                className="w-full py-3 bg-orange-500 text-white rounded-xl text-sm font-medium hover:bg-orange-600 transition-colors disabled:opacity-50"
              >
                {purchasing ? '购买中...' : `购买 ${theme.price}🔥币`}
              </button>
            </>
          )}
        </div>

        {/* 评价列表 */}
        <div className="lg-card rounded-2xl p-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-[#f9fafb]">用户评价</h3>
            <button className="text-xs text-blue-400 hover:text-blue-300">
              写评价
            </button>
          </div>
          {reviews.length === 0 ? (
            <div className="text-center py-6">
              <p className="text-sm text-[#6b7280]">暂无评价</p>
            </div>
          ) : (
            <div className="space-y-3">
              {reviews.slice(0, 3).map(review => (
                <div key={review.id} className="pb-3 border-b border-[#23272f] last:border-0">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-medium text-[#f9fafb]">{review.userName}</span>
                    <div className="flex items-center gap-1">
                      {[...Array(5)].map((_, i) => (
                        <StarIcon
                          key={i}
                          size={10}
                          className={i < review.rating ? 'text-yellow-400 fill-yellow-400' : 'text-[#6b7280]'}
                        />
                      ))}
                    </div>
                  </div>
                  {review.comment && (
                    <p className="text-xs text-[#9ca3af] line-clamp-2">{review.comment}</p>
                  )}
                </div>
              ))}
              {reviews.length > 3 && (
                <button className="w-full py-2 text-xs text-blue-400 hover:text-blue-300">
                  查看全部 {reviews.length} 条评价
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
    )}
    </ResponsiveLayout>
  );
}
