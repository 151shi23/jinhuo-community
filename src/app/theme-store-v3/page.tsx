'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter } from 'next/navigation';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import { useIsDesktop } from '@/hooks/use-device';
import { ChevronLeftIcon, SearchIcon, CoinIcon } from '@/components/icons';
import { THEME_EFFECTS, THEME_ANIMATIONS, THEME_TYPES } from '@/lib/theme-system/theme-params';
import { applyThemeToDOM, type AppliedTheme } from '@/lib/theme-system/theme-engine';

type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

const RARITY_CONFIG: Record<Rarity, { label: string; color: string; bg: string; border: string; glow: string }> = {
  common: { label: '普通', color: 'text-[#9ca3af]', bg: 'bg-[#23272f]', border: 'border-[#2d323c]', glow: '' },
  rare: { label: '稀有', color: 'text-blue-400', bg: 'bg-blue-500/10', border: 'border-blue-500/25', glow: 'shadow-blue-200' },
  epic: { label: '史诗', color: 'text-purple-400', bg: 'bg-purple-500/10', border: 'border-purple-500/25', glow: 'shadow-purple-200' },
  legendary: { label: '传说', color: 'text-amber-400', bg: 'bg-amber-500/10', border: 'border-amber-300', glow: 'shadow-amber-200' },
};

function ThemeCard({ theme, onApply, onPurchase, owned, purchasing }: { 
  theme: any; 
  onApply: (t: any) => void; 
  onPurchase: (t: any) => void;
  owned: boolean; 
  purchasing: boolean;
}) {
  const rarity = (theme.rarity || 'common') as Rarity;
  const config = RARITY_CONFIG[rarity];
  const metadata = typeof theme.metadata === 'string' ? JSON.parse(theme.metadata) : theme.metadata;
  const isBackground = theme.type === 'background';
  const typeInfo = THEME_TYPES.find(t => t.id === theme.type);

  return (
    <div
      className={`bg-[#181b22] rounded-xl border ${config.border} p-4 transition-all hover:shadow-md ${config.glow ? `shadow-sm ${config.glow}` : ''}`}
    >
      {/* 主题预览区 */}
      {isBackground ? (
        /* 背景主题 - 展示实际背景效果 */
        <div
          className="h-24 rounded-lg mb-3 relative overflow-hidden"
          style={{
            backgroundColor: metadata?.params?.['forum-bg-color'] || '#1a1a2e',
            backgroundImage: metadata?.customImages?.['forum-bg-image']
              ? `url(${metadata.customImages['forum-bg-image']})`
              : undefined,
            backgroundSize: 'cover',
            backgroundPosition: 'center',
          }}
        >
          {/* 遮罩 */}
          <div
            className="absolute inset-0"
            style={{
              backgroundColor: `rgba(0,0,0,${(parseInt(String(metadata?.params?.['forum-bg-overlay-opacity'] || '0')) || 0) / 100})`,
            }}
          />
          {/* 模拟内容 */}
          <div className="relative z-10 p-3 space-y-2">
            <div className="w-3/4 h-2.5 bg-[#181b22]/30 rounded" />
            <div className="w-1/2 h-2 bg-[#181b22]/15 rounded" />
            <div className="flex gap-1.5 mt-2">
              <div className="px-2 py-1 rounded text-[8px] font-semibold text-white" style={{ background: metadata?.params?.['color-primary'] || '#3b82f6' }}>按钮</div>
            </div>
          </div>
          {/* 稀有度标签 */}
          <span className={`absolute top-2 right-2 px-1.5 py-0.5 text-[10px] font-semibold rounded ${config.bg} ${config.color}`}>
            {config.label}
          </span>
          {/* 类型标签 */}
          <span className="absolute bottom-2 left-2 px-1.5 py-0.5 text-[10px] font-medium rounded bg-black/40 text-white">
            {typeInfo?.icon || '🖼️'} {typeInfo?.label || '背景'}
          </span>
        </div>
      ) : (
        /* 普通主题 - 色块预览 */
        <div
          className="h-20 rounded-lg mb-3 flex items-center justify-center relative overflow-hidden"
          style={{
            background: metadata?.params?.['bg-gradient-start']
              ? `linear-gradient(135deg, ${metadata.params['bg-gradient-start']}, ${metadata.params['bg-gradient-end'] || metadata.params['bg-gradient-start']})`
              : metadata?.params?.['bg-page'] || '#f9fafb',
          }}
        >
          {/* 预览小元素 */}
          <div className="flex gap-1.5 items-end">
            <div
              className="w-12 h-5 rounded"
              style={{ background: metadata?.params?.['btn-primary-bg'] || metadata?.params?.['color-primary'] || '#3b82f6' }}
            />
            <div
              className="w-12 h-5 rounded"
              style={{ background: metadata?.params?.['btn-secondary-bg'] || '#f3f4f6' }}
            />
            <div
              className="w-8 h-8 rounded-full"
              style={{
                background: metadata?.params?.['color-primary-light'] || '#dbeafe',
                border: `${metadata?.params?.['avatar-border-width'] || 2}px solid ${metadata?.params?.['avatar-border-color'] || '#e5e7eb'}`,
                borderRadius: metadata?.params?.['avatar-radius'] === 9999 ? '50%' : `${metadata?.params?.['avatar-radius'] || 9999}px`,
              }}
            />
          </div>

          {/* 稀有度标签 */}
          <span className={`absolute top-2 right-2 px-1.5 py-0.5 text-[10px] font-semibold rounded ${config.bg} ${config.color}`}>
            {config.label}
          </span>
          {/* 类型标签 */}
          {typeInfo && (
            <span className="absolute bottom-2 left-2 px-1.5 py-0.5 text-[10px] font-medium rounded bg-black/30 text-white">
              {typeInfo.icon} {typeInfo.label}
            </span>
          )}
        </div>
      )}

      <div className="flex items-start justify-between">
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-semibold text-[#f9fafb] truncate">{theme.name}</h3>
          <p className="text-xs text-[#9ca3af] mt-0.5 line-clamp-1">{theme.description || '自定义主题'}</p>
        </div>
      </div>

      {/* 特效/动画标签 */}
      <div className="flex flex-wrap gap-1 mt-2">
        {(metadata?.effects || []).slice(0, 3).map((eid: string) => {
          const eff = THEME_EFFECTS.find(e => e.id === eid);
          return eff ? (
            <span key={eid} className="px-1.5 py-0.5 text-[10px] bg-blue-500/10 text-blue-400 rounded">
              {eff.label}
            </span>
          ) : null;
        })}
        {(metadata?.animations || []).slice(0, 2).map((aid: string) => {
          const anim = THEME_ANIMATIONS.find(a => a.id === aid);
          return anim ? (
            <span key={aid} className="px-1.5 py-0.5 text-[10px] bg-green-500/10 text-green-400 rounded">
              {anim.label}
            </span>
          ) : null;
        })}
      </div>

      {/* 操作按钮 */}
      <div className="mt-3 flex gap-2">
        {owned ? (
          <button
            onClick={() => onApply(theme)}
            className="flex-1 py-2 bg-blue-500 text-white text-xs font-medium rounded-lg hover:bg-blue-600 transition-colors"
          >
            应用主题
          </button>
        ) : (
          <button
            onClick={() => onPurchase(theme)}
            disabled={purchasing}
            className="flex-1 py-2 bg-gradient-to-r from-orange-500 to-red-500 text-white text-xs font-medium rounded-lg disabled:opacity-50 transition-opacity"
          >
            {purchasing ? '购买中...' : theme.price > 0 ? `${theme.price}🔥币 购买` : '免费获取'}
          </button>
        )}
      </div>
    </div>
  );
}

function ThemeStoreContent() {
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const [user, setUser] = useState<any>(null);
  const [themes, setThemes] = useState<any[]>([]);
  const [ownedIds, setOwnedIds] = useState<number[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterRarity, setFilterRarity] = useState<string>('all');
  const [filterType, setFilterType] = useState<string>('all');
  const [applying, setApplying] = useState<number | null>(null);
  const [purchasingId, setPurchasingId] = useState<number | null>(null);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/login');
      return;
    }
    setUser(JSON.parse(userStr));
  }, [router]);

  useEffect(() => {
    loadThemes();
  }, []);

  const loadThemes = async () => {
    try {
      const userId = user?.id || JSON.parse(localStorage.getItem('user') || '{}')?.id;
      const url = userId ? `/api/theme-store?userId=${userId}` : '/api/theme-store';
      const response = await fetch(url);
      const data = await response.json();
      if (data.success) {
        setThemes(data.themes || []);
        // API 在每个theme上返回 owned 布尔值，提取为ID列表
        const owned = (data.themes || []).filter((t: any) => t.owned).map((t: any) => t.id);
        setOwnedIds(owned);
      }
    } catch (error) {
      console.error('加载主题失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleApply = async (theme: any) => {
    if (!user) return;
    setApplying(theme.id);

    try {
      const metadata = typeof theme.metadata === 'string' ? JSON.parse(theme.metadata) : theme.metadata;

      const appliedTheme: AppliedTheme = {
        id: String(theme.id),
        name: theme.name,
        params: metadata?.params || {},
        effects: metadata?.effects || [],
        animations: metadata?.animations || [],
        customImages: metadata?.customImages || {},
      };

      applyThemeToDOM(appliedTheme);

      // 通知服务器记录装备
      await fetch('/api/theme-store/equip', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${user.id}`,
        },
        body: JSON.stringify({ themeId: theme.id, type: theme.type }),
      });

      alert(`已应用主题: ${theme.name}`);
    } catch (error) {
      console.error('应用主题失败:', error);
      alert('应用主题失败');
    } finally {
      setApplying(null);
    }
  };

  const handlePurchase = async (theme: any) => {
    if (!user) return;
    const price = parseInt(String(theme.price)) || 0;
    const confirmMsg = price > 0
      ? `确定花费 ${price} 🔥币购买「${theme.name}」？`
      : `确定领取「${theme.name}」？`;
    if (!confirm(confirmMsg)) return;

    setPurchasingId(theme.id);
    try {
      const res = await fetch('/api/theme-store/purchase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, themeId: theme.id }),
      });
      const data = await res.json();
      if (data.success) {
        alert(price > 0 ? `购买成功! 剩余余额: ${data.data?.remainingBalance ?? ''}🔥币` : '领取成功!');
        setOwnedIds(prev => [...prev, theme.id]);
      } else {
        alert(data.error || '操作失败');
      }
    } catch (error) {
      console.error('购买主题失败:', error);
      alert('购买失败，请重试');
    } finally {
      setPurchasingId(null);
    }
  };

  // 过滤主题
  const filteredThemes = themes.filter((t) => {
    if (search && !t.name.toLowerCase().includes(search.toLowerCase())) return false;
    if (filterRarity !== 'all' && t.rarity !== filterRarity) return false;
    if (filterType !== 'all' && t.type !== filterType) return false;
    return true;
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#2d323c] border-t-orange-500 rounded-full animate-spin" />
      </div>
    );
  }

  const storeUI = (
    <div className="space-y-4">
      {/* 搜索栏 */}
      <div className="relative">
        <SearchIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6b7280]" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="搜索主题..."
          className="w-full pl-9 pr-4 py-2.5 bg-[#181b22] border border-[#2d323c] rounded-xl text-sm focus:outline-none focus:border-[#2d323c]"
        />
      </div>

      {/* 稀有度过滤 */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        <button
          onClick={() => setFilterRarity('all')}
          className={`px-3 py-1.5 text-xs rounded-lg whitespace-nowrap ${filterRarity === 'all' ? 'bg-gray-900 text-white' : 'bg-[#181b22] text-[#9ca3af] border border-[#2d323c]'}`}
        >
          全部
        </button>
        {Object.entries(RARITY_CONFIG).map(([key, config]) => (
          <button
            key={key}
            onClick={() => setFilterRarity(key)}
            className={`px-3 py-1.5 text-xs rounded-lg whitespace-nowrap ${filterRarity === key ? `${config.bg} ${config.color} font-semibold` : 'bg-[#181b22] text-[#9ca3af] border border-[#2d323c]'}`}
          >
            {config.label}
          </button>
        ))}
      </div>

      {/* 类型过滤 */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        <button
          onClick={() => setFilterType('all')}
          className={`px-2.5 py-1.5 text-[10px] rounded-lg whitespace-nowrap ${filterType === 'all' ? 'bg-gray-800 text-white' : 'bg-[#23272f] text-[#9ca3af]'}`}
        >
          全部类型
        </button>
        {THEME_TYPES.map((t) => (
          <button
            key={t.id}
            onClick={() => setFilterType(t.id)}
            className={`px-2.5 py-1.5 text-[10px] rounded-lg whitespace-nowrap ${filterType === t.id ? 'bg-blue-500 text-white' : 'bg-[#23272f] text-[#9ca3af]'}`}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {/* 主题列表 */}
      {filteredThemes.length === 0 ? (
        <div className="text-center py-16">
          <div className="w-16 h-16 mx-auto mb-4 bg-[#23272f] rounded-xl flex items-center justify-center">
            <CoinIcon size={24} className="text-[#6b7280]" />
          </div>
          <p className="text-sm text-[#9ca3af]">暂无主题</p>
          <p className="text-xs text-[#6b7280] mt-1">管理员可在编辑器中创建主题</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {filteredThemes.map((theme) => (
            <ThemeCard
              key={theme.id}
              theme={theme}
              onApply={handleApply}
              onPurchase={handlePurchase}
              owned={ownedIds.includes(theme.id)}
              purchasing={purchasingId === theme.id}
            />
          ))}
        </div>
      )}
    </div>
  );

  return (
    <ResponsiveLayout user={user} title="主题商店" showRightPanel={false}>
      {isDesktop ? (
        <div className="max-w-4xl mx-auto p-6">
          {storeUI}
        </div>
      ) : (
        <div className="min-h-screen bg-[#0f1117] pb-20">
          <header className="sticky top-0 z-40 lg-topbar">
            <div className="px-4 h-12 flex items-center justify-between">
              <button onClick={() => router.back()} className="text-[#9ca3af]">
                <ChevronLeftIcon size={20} />
              </button>
              <h1 className="text-base font-semibold text-[#f9fafb]">主题商店</h1>
              <div className="w-5" />
            </div>
          </header>
          <div className="p-4">
            {storeUI}
          </div>
          <BottomNavigation />
        </div>
      )}
    </ResponsiveLayout>
  );
}

export default function ThemeStorePage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#2d323c] border-t-orange-500 rounded-full animate-spin" />
      </div>
    }>
      <ThemeStoreContent />
    </Suspense>
  );
}
