'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import { Theme, THEMES, RARITY_CONFIG, FontSize, FONT_SIZES, FONT_SIZE_RARITY_CONFIG, PostSkin, POST_SKINS, POST_SKIN_RARITY_CONFIG } from '@/config/themes';
import { 
  ChevronLeftIcon, 
  CheckIcon,
  ShoppingCartIcon,
  LoadingIcon,
} from '@/components/icons';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

export default function ThemeStorePage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [fireCoins, setFireCoins] = useState<number>(0);
  const [themes, setThemes] = useState<(Theme & { owned: boolean; equipped: boolean })[]>([]);
  const [fontSizes, setFontSizes] = useState<(FontSize & { owned: boolean; equipped: boolean })[]>([]);
  const [postSkins, setPostSkins] = useState<(PostSkin & { owned: boolean; equipped: boolean })[]>([]);
  const [hasNewYearIconPermission, setHasNewYearIconPermission] = useState<boolean>(false);
  const [isNewYearIconEquipped, setIsNewYearIconEquipped] = useState<boolean>(false);
  const [splashType, setSplashType] = useState<'default' | 'newyear' | 'none'>('default');
  const [loading, setLoading] = useState(true);
  const [purchasing, setPurchasing] = useState<string | null>(null);
  const [equipping, setEquipping] = useState<string | null>(null);
  const [purchasingFont, setPurchasingFont] = useState<string | null>(null);
  const [equippingFont, setEquippingFont] = useState<string | null>(null);
  const [purchasingSkin, setPurchasingSkin] = useState<string | null>(null);
  const [equippingSkin, setEquippingSkin] = useState<string | null>(null);
  const [equippingNewYearIcon, setEquippingNewYearIcon] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'themes' | 'fonts' | 'skins'>('themes');

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      const userData = JSON.parse(userStr);
      setUser(userData);
      loadThemes(userData.id);
      loadFireCoins(userData.id);
      loadNewYearIconPermission(userData.id);
    } else {
      setLoading(false);
    }
  }, []);

  const loadNewYearIconPermission = async (userId: number) => {
    try {
      const permResponse = await fetch('/api/newyear-icon/claim', {
        headers: { 'Authorization': `Bearer ${userId}` },
      });
      const permData = await permResponse.json();
      setHasNewYearIconPermission(permData.hasPermission || false);
      const equippedStr = localStorage.getItem('newYearIconEquipped');
      setIsNewYearIconEquipped(equippedStr === 'true');
      const userSettingsStr = localStorage.getItem('user_settings');
      if (userSettingsStr) {
        const userSettings = JSON.parse(userSettingsStr);
        setSplashType(userSettings.splashType || 'default');
      }
    } catch (error) {
      console.error('加载新春图标权限失败:', error);
    }
  };

  const loadThemes = async (userId: number) => {
    try {
      const response = await fetch(`/api/theme-store?userId=${userId}`);
      const data = await response.json();
      if (data.success) {
        setThemes(data.themes || []);
        setFontSizes(data.fontSizes || []);
      }
      await loadPostSkins(userId);
    } catch (error) {
      console.error('加载主题失败:', error);
    } finally {
      setLoading(false);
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

  const handlePurchase = async (theme: Theme) => {
    if (!user) return;
    if (fireCoins < theme.price) {
      alert(`🔥币余额不足，需要 ${theme.price}🔥币，当前仅有 ${fireCoins}🔥币`);
      return;
    }
    if (!confirm(`确定要花费 ${theme.price}🔥币 购买"${theme.name}"吗？`)) return;
    setPurchasing(theme.id);
    try {
      const response = await fetch('/api/theme-store/purchase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, themeId: theme.id }),
      });
      const data = await response.json();
      if (data.success) {
        alert(data.message);
        loadFireCoins(user.id);
        loadThemes(user.id);
      } else {
        alert(data.error || '购买失败');
      }
    } catch (error) {
      alert('购买失败，请重试');
    } finally {
      setPurchasing(null);
    }
  };

  const handleEquip = async (theme: Theme) => {
    if (!user) return;
    setEquipping(theme.id);
    try {
      const response = await fetch('/api/theme-store/equip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, themeId: theme.id }),
      });
      const data = await response.json();
      if (data.success) {
        alert(data.message);
        loadThemes(user.id);
        applyTheme(theme);
      } else {
        alert(data.error || '装备失败');
      }
    } catch (error) {
      alert('装备失败，请重试');
    } finally {
      setEquipping(null);
    }
  };

  const handleUnequip = async () => {
    if (!user) return;
    if (!confirm('确定要卸下当前主题吗？')) return;
    setEquipping('unequip');
    try {
      const response = await fetch(`/api/theme-store/equip?userId=${user.id}`, { method: 'DELETE' });
      const data = await response.json();
      if (data.success) {
        alert(data.message);
        loadThemes(user.id);
        removeTheme();
      } else {
        alert(data.error || '卸下失败');
      }
    } catch (error) {
      alert('卸下失败，请重试');
    } finally {
      setEquipping(null);
    }
  };

  const removeTheme = () => {
    const existingStyle = document.getElementById('user-theme');
    if (existingStyle) existingStyle.remove();
    document.body.style.background = '';
    document.body.style.backgroundSize = '';
    document.body.style.backgroundAttachment = '';
    document.body.style.minHeight = '';
    localStorage.removeItem('equippedTheme');
  };

  const applyTheme = (theme: Theme) => {
    const existingStyle = document.getElementById('user-theme');
    if (existingStyle) existingStyle.remove();
    const style = document.createElement('style');
    style.id = 'user-theme';
    style.textContent = `
      ${theme.keyframes || ''}
      body { ${theme.css} !important; background-attachment: fixed !important; background-repeat: no-repeat !important; min-height: 100vh !important; }
      html { height: 100% !important; }
      body > div:first-child { background: transparent !important; }
      .min-h-screen { background-color: transparent !important; background: transparent !important; }
      [class*="bg-[#0f1117]"] { background-color: transparent !important; background: transparent !important; }
      body > div { position: relative; z-index: 1; }
    `;
    document.head.appendChild(style);
    if (theme.type === 'animated') {
      const backgroundMatch = theme.css.match(/background:\s*([^;]+)/);
      if (backgroundMatch) document.body.style.background = backgroundMatch[1].trim();
      const sizeMatch = theme.css.match(/background-size:\s*([^;]+)/);
      document.body.style.backgroundSize = sizeMatch ? sizeMatch[1].trim() : '400% 400%';
      document.body.style.backgroundAttachment = 'fixed';
      document.body.style.backgroundRepeat = 'no-repeat';
      document.body.style.minHeight = '100vh';
    } else if (theme.type === 'solid') {
      const colorMatch = theme.css.match(/background-color:\s*([^;]+)/);
      if (colorMatch) document.body.style.background = colorMatch[1].trim();
    } else if (theme.type === 'gradient') {
      const backgroundMatch = theme.css.match(/background:\s*([^;]+)/);
      if (backgroundMatch) document.body.style.background = backgroundMatch[1].trim();
    }
    localStorage.setItem('equippedTheme', theme.id);
  };

  const handlePurchaseFont = async (fontSize: FontSize) => {
    if (!user) return;
    if (fontSize.price === 0) { handleEquipFont(fontSize); return; }
    if (fireCoins < fontSize.price) {
      alert(`🔥币余额不足，需要 ${fontSize.price}🔥币，当前仅有 ${fireCoins}🔥币`);
      return;
    }
    if (!confirm(`确定要花费 ${fontSize.price}🔥币 购买"${fontSize.name}"吗？`)) return;
    setPurchasingFont(fontSize.id);
    try {
      const response = await fetch('/api/theme-store/purchase-font-size', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, fontId: fontSize.id }),
      });
      const data = await response.json();
      if (data.success) {
        alert(data.message);
        loadFireCoins(user.id);
        loadThemes(user.id);
      } else {
        alert(data.error || '购买失败');
      }
    } catch (error) {
      alert('购买失败，请重试');
    } finally {
      setPurchasingFont(null);
    }
  };

  const handleEquipFont = async (fontSize: FontSize) => {
    if (!user) return;
    setEquippingFont(fontSize.id);
    try {
      const response = await fetch('/api/theme-store/equip-font-size', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, fontId: fontSize.id }),
      });
      const data = await response.json();
      if (data.success) {
        alert(data.message);
        loadThemes(user.id);
        applyFontSize(fontSize);
      } else {
        alert(data.error || '装备失败');
      }
    } catch (error) {
      alert('装备失败，请重试');
    } finally {
      setEquippingFont(null);
    }
  };

  const applyFontSize = (fontSize: FontSize) => {
    const existingStyle = document.getElementById('user-font-size');
    if (existingStyle) existingStyle.remove();
    const style = document.createElement('style');
    style.id = 'user-font-size';
    style.textContent = `
      body { font-size: ${fontSize.size} !important; }
      p, span, div:not(button):not(.text-lg):not(.text-sm):not(.text-xs):not(.text-base) { font-size: ${fontSize.size} !important; }
    `;
    document.head.appendChild(style);
    localStorage.setItem('equippedFontSize', fontSize.id);
  };

  const loadPostSkins = async (userId: number) => {
    try {
      const response = await fetch(`/api/themes/post-skins/user/${userId}`);
      const data = await response.json();
      if (data.success && data.data) {
        const ownedSkinIds = new Set(data.data.ownedSkins.map((s: any) => s.id));
        const equippedSkinId = data.data.equippedSkin?.id || null;
        const skinsWithStatus = Object.values(POST_SKINS).map(skin => ({
          ...skin,
          owned: ownedSkinIds.has(skin.id),
          equipped: skin.id === equippedSkinId
        }));
        setPostSkins(skinsWithStatus);
      }
    } catch (error) {
      console.error('加载帖子皮肤失败:', error);
    }
  };

  const handlePurchasePostSkin = async (postSkin: PostSkin) => {
    if (!user) return;
    if (fireCoins < postSkin.price) {
      alert(`🔥币余额不足，需要 ${postSkin.price}🔥币，当前仅有 ${fireCoins}🔥币`);
      return;
    }
    if (!confirm(`确定要花费 ${postSkin.price}🔥币 购买"${postSkin.name}"吗？`)) return;
    setPurchasingSkin(postSkin.id);
    try {
      const response = await fetch('/api/themes/post-skins/purchase', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, postSkinId: postSkin.id }),
      });
      const data = await response.json();
      if (data.success) {
        alert(data.message);
        loadFireCoins(user.id);
        loadPostSkins(user.id);
      } else {
        alert(data.message || '购买失败');
      }
    } catch (error) {
      alert('购买失败，请重试');
    } finally {
      setPurchasingSkin(null);
    }
  };

  const handleEquipPostSkin = async (postSkin: PostSkin) => {
    if (!user) return;
    setEquippingSkin(postSkin.id);
    try {
      const response = await fetch('/api/themes/post-skins/equip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, postSkinId: postSkin.id }),
      });
      const data = await response.json();
      if (data.success) {
        alert(data.message);
        loadPostSkins(user.id);
        applyPostSkin(postSkin);
      } else {
        alert(data.message || '装备失败');
      }
    } catch (error) {
      alert('装备失败，请重试');
    } finally {
      setEquippingSkin(null);
    }
  };

  const handleUnequipPostSkin = async () => {
    if (!user) return;
    try {
      const response = await fetch(`/api/themes/post-skins/equip?userId=${user.id}`, { method: 'DELETE' });
      const data = await response.json();
      if (data.success) {
        alert(data.message);
        loadPostSkins(user.id);
        removePostSkin();
      } else {
        alert(data.message || '卸下失败');
      }
    } catch (error) {
      alert('卸下失败，请重试');
    }
  };

  const applyPostSkin = (postSkin: PostSkin) => {
    const existingStyle = document.getElementById('user-post-skin');
    if (existingStyle) existingStyle.remove();
    const style = document.createElement('style');
    style.id = 'user-post-skin';
    style.textContent = `
      ${postSkin.keyframes || ''}
      .post-detail-card { ${postSkin.css} !important; border-radius: 12px !important; transition: all 0.3s ease !important; }
      .post-item { ${postSkin.css} !important; border-radius: 12px !important; transition: all 0.3s ease !important; background: ${postSkin.colors[0]}20 !important; border-color: ${postSkin.colors[0]} !important; }
    `;
    document.head.appendChild(style);
    localStorage.setItem('equippedPostSkin', postSkin.id);
  };

  const removePostSkin = () => {
    const existingStyle = document.getElementById('user-post-skin');
    if (existingStyle) existingStyle.remove();
    localStorage.removeItem('equippedPostSkin');
  };

  const handleEquipNewYearIcon = async () => {
    if (!user) return;
    if (!hasNewYearIconPermission) {
      alert('您还没有新春图标使用权，请先在活动界面领取！');
      router.push('/newyear-icon-claim');
      return;
    }
    setEquippingNewYearIcon(true);
    try {
      localStorage.setItem('newYearIconEquipped', 'true');
      setIsNewYearIconEquipped(true);
      alert('新春图标装备成功！');
    } catch (error) {
      alert('装备失败，请重试');
    } finally {
      setEquippingNewYearIcon(false);
    }
  };

  const handleUnequipNewYearIcon = () => {
    if (!user) return;
    try {
      localStorage.removeItem('newYearIconEquipped');
      setIsNewYearIconEquipped(false);
      alert('新春图标已卸下');
    } catch (error) {
      alert('卸下失败，请重试');
    }
  };

  const handleSplashTypeChange = (type: 'default' | 'newyear' | 'none') => {
    if (type === 'newyear' && !hasNewYearIconPermission) {
      alert('新春动画需要先领取新春图标权限！');
      return;
    }
    try {
      const userSettingsStr = localStorage.getItem('user_settings') || '{}';
      const userSettings = JSON.parse(userSettingsStr);
      userSettings.splashType = type;
      userSettings.splashEnabled = type !== 'none';
      localStorage.setItem('user_settings', JSON.stringify(userSettings));
      setSplashType(type);
      alert('开场动画设置已保存，下次启动时生效');
    } catch (error) {
      alert('保存失败，请重试');
    }
  };

  const getRarityColor = (rarity: string) => RARITY_CONFIG[rarity as keyof typeof RARITY_CONFIG]?.color || '#9CA3AF';
  const getRarityName = (rarity: string) => RARITY_CONFIG[rarity as keyof typeof RARITY_CONFIG]?.name || '普通';
  const getPreviewBackground = (theme: Theme): string => {
    if (theme.type === 'solid') return theme.colors[0];
    const match = theme.css.match(/background:\s*([^;]+)/);
    return match ? match[1].trim() : theme.colors[0];
  };

  const groupedThemes = {
    common: themes.filter(t => t.rarity === 'common'),
    rare: themes.filter(t => t.rarity === 'rare'),
    epic: themes.filter(t => t.rarity === 'epic'),
    legendary: themes.filter(t => t.rarity === 'legendary'),
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#2d323c] border-t-gray-900 rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex flex-col items-center justify-center p-4">
        <p className="text-[#9ca3af] mb-4">请先登录</p>
        <button onClick={() => router.push('/home')} className="px-4 py-2 bg-gray-900 text-white rounded-lg text-sm">
          前往登录
        </button>
      </div>
    );
  }

  return (
    <ResponsiveLayout user={user} title="主题商店" showRightPanel={false}>
    <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0">
      {/* 顶部导航栏 */}
      <header className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-2xl mx-auto px-4 h-12 flex items-center justify-between">
          <button onClick={() => router.back()} className="text-[#9ca3af] hover:text-[#f9fafb]">
            <ChevronLeftIcon size={20} />
          </button>
          <h1 className="text-base font-semibold text-[#f9fafb]">主题商店</h1>
          <div className="text-sm font-semibold text-[#f9fafb]">
            {fireCoins} FC
          </div>
        </div>
      </header>

      {/* 标签切换 */}
      <div className="sticky top-12 z-30 lg-soft border-b border-[rgba(255,255,255,0.05)]">
        <div className="max-w-2xl mx-auto px-4">
          <div className="flex gap-6">
            {[
              { key: 'themes', label: '主题' },
              { key: 'fonts', label: '字体' },
              { key: 'skins', label: '皮肤' },
            ].map(tab => (
              <button
                key={tab.key}
                onClick={() => setActiveTab(tab.key as any)}
                className={`py-3 text-sm font-medium border-b-2 transition-colors ${
                  activeTab === tab.key
                    ? 'text-[#f9fafb] border-gray-900'
                    : 'text-[#6b7280] border-transparent hover:text-[#9ca3af]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-4 space-y-6">
        {/* 新春图标 & 开场动画 - 只在主题标签页显示 */}
        {activeTab === 'themes' && (
          <>
            {/* 新春图标 */}
            <div className="lg-card rounded-2xl p-4">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-semibold text-[#f9fafb]">新春图标</h2>
                {hasNewYearIconPermission ? (
                  <span className="text-xs text-green-400 font-medium">已获得</span>
                ) : (
                  <button
                    onClick={() => router.push('/newyear-icon-claim')}
                    className="text-xs text-[#9ca3af] hover:text-[#e5e7eb]"
                  >
                    前去领取
                  </button>
                )}
              </div>
              <div className="flex items-center justify-between">
                <p className="text-xs text-[#9ca3af]">装备新春图标，解锁新春开场动画</p>
                {isNewYearIconEquipped ? (
                  <button
                    onClick={handleUnequipNewYearIcon}
                    className="px-3 py-1.5 bg-[#23272f] text-[#e5e7eb] text-xs font-medium rounded-lg"
                  >
                    卸下
                  </button>
                ) : (
                  <button
                    onClick={handleEquipNewYearIcon}
                    disabled={!hasNewYearIconPermission || equippingNewYearIcon}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg ${
                      hasNewYearIconPermission
                        ? 'bg-gray-900 text-white'
                        : 'bg-[#23272f] text-[#6b7280] cursor-not-allowed'
                    }`}
                  >
                    {equippingNewYearIcon ? '装备中...' : '装备'}
                  </button>
                )}
              </div>
            </div>

            {/* 开场动画 */}
            <div className="lg-card rounded-2xl p-4">
              <h2 className="text-sm font-semibold text-[#f9fafb] mb-3">开场动画</h2>
              <div className="space-y-2">
                {[
                  { type: 'default', label: '默认动画', desc: '经典开场动画' },
                  { type: 'newyear', label: '新春动画', desc: '熊猫新春开场（需要新春图标权限）' },
                  { type: 'none', label: '不显示', desc: '直接进入界面' },
                ].map(item => (
                  <button
                    key={item.type}
                    onClick={() => handleSplashTypeChange(item.type as any)}
                    className={`w-full p-3 rounded-xl border transition-colors flex items-center justify-between ${
                      splashType === item.type
                        ? 'border-gray-900 bg-[#0f1117]'
                        : 'border-[#23272f] hover:border-[#2d323c]'
                    }`}
                  >
                    <div className="text-left">
                      <h3 className="text-sm font-medium text-[#f9fafb]">{item.label}</h3>
                      <p className="text-xs text-[#9ca3af]">{item.desc}</p>
                    </div>
                    {splashType === item.type && (
                      <div className="w-5 h-5 bg-gray-900 rounded-full flex items-center justify-center">
                        <CheckIcon size={12} className="text-white" />
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* 主题列表 */}
            {themes.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-sm text-[#9ca3af]">暂无主题数据</p>
              </div>
            ) : (
              (Object.keys(groupedThemes) as Array<keyof typeof groupedThemes>).map(rarity => {
                const rarityThemes = groupedThemes[rarity];
                if (rarityThemes.length === 0) return null;
                return (
                  <div key={rarity}>
                    <div className="flex items-center gap-2 mb-3">
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: getRarityColor(rarity) }} />
                      <span className="text-xs font-medium text-[#9ca3af] uppercase">{getRarityName(rarity)}</span>
                      <span className="text-xs text-[#6b7280]">{RARITY_CONFIG[rarity].price} FC</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {rarityThemes.map(theme => (
                        <div key={theme.id} className="lg-card rounded-2xl overflow-hidden">
                          <div className="h-20 relative" style={{ background: getPreviewBackground(theme), backgroundSize: theme.type === 'animated' ? '300% 300%' : 'cover' }}>
                            {theme.equipped && (
                              <span className="absolute top-2 right-2 bg-gray-900 text-white px-2 py-0.5 rounded-full text-[10px] font-medium">装备中</span>
                            )}
                            {theme.owned && !theme.equipped && (
                              <span className="absolute top-2 right-2 lg-pill text-[#9ca3af] px-2 py-0.5 text-[10px] font-medium">已拥有</span>
                            )}
                          </div>
                          <div className="p-3">
                            <h4 className="text-sm font-semibold text-[#f9fafb] mb-1 truncate">{theme.name}</h4>
                            <p className="text-xs text-[#9ca3af] mb-2 line-clamp-2">{theme.description}</p>
                            {theme.owned ? (
                              theme.equipped ? (
                                <button onClick={handleUnequip} disabled={equipping === 'unequip'} className="w-full py-2 bg-[#23272f] text-[#e5e7eb] text-xs font-medium rounded-lg disabled:opacity-50">
                                  {equipping === 'unequip' ? '卸下中...' : '卸下'}
                                </button>
                              ) : (
                                <button onClick={() => handleEquip(theme)} disabled={equipping === theme.id} className="w-full py-2 bg-gray-900 text-white text-xs font-medium rounded-lg disabled:opacity-50">
                                  {equipping === theme.id ? '装备中...' : '装备'}
                                </button>
                              )
                            ) : (
                              <button onClick={() => handlePurchase(theme)} disabled={purchasing === theme.id || fireCoins < theme.price} className="w-full py-2 bg-orange-500 text-white text-xs font-medium rounded-lg disabled:opacity-50 flex items-center justify-center gap-1">
                                {purchasing === theme.id ? (
                                  <>
                                    <div className="w-3 h-3 border border-white/30 border-t-white rounded-full animate-spin" />
                                    购买中...
                                  </>
                                ) : (
                                  <>
                                    <ShoppingCartIcon size={12} />
                                    {theme.price} FC
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </>
        )}

        {/* 字体大小 */}
        {activeTab === 'fonts' && (
          <>
            {fontSizes.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-sm text-[#9ca3af]">暂无字体数据</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {fontSizes.map(fontSize => (
                  <div key={fontSize.id} className="lg-card rounded-2xl p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: FONT_SIZE_RARITY_CONFIG[fontSize.rarity as keyof typeof FONT_SIZE_RARITY_CONFIG]?.color || '#9CA3AF' }} />
                      {fontSize.equipped && (
                        <span className="bg-gray-900 text-white px-2 py-0.5 rounded-full text-[10px] font-medium">装备中</span>
                      )}
                      {fontSize.owned && !fontSize.equipped && (
                        <span className="lg-pill text-[#9ca3af] px-2 py-0.5 text-[10px] font-medium">已拥有</span>
                      )}
                    </div>
                    <h4 className="text-sm font-semibold text-[#f9fafb] mb-1">{fontSize.name}</h4>
                    <p className="text-[#9ca3af] mb-2" style={{ fontSize: fontSize.size }}>示例文本</p>
                    <p className="text-xs text-[#9ca3af] mb-3 line-clamp-1">{fontSize.description}</p>
                    {fontSize.owned ? (
                      fontSize.equipped ? (
                        <button disabled className="w-full py-2 bg-[#23272f] text-[#6b7280] text-xs font-medium rounded-lg cursor-not-allowed">已装备</button>
                      ) : (
                        <button onClick={() => handleEquipFont(fontSize)} disabled={equippingFont === fontSize.id} className="w-full py-2 bg-gray-900 text-white text-xs font-medium rounded-lg disabled:opacity-50">
                          {equippingFont === fontSize.id ? '装备中...' : '装备'}
                        </button>
                      )
                    ) : (
                      <button onClick={() => handlePurchaseFont(fontSize)} disabled={purchasingFont === fontSize.id || fireCoins < fontSize.price} className="w-full py-2 bg-orange-500 text-white text-xs font-medium rounded-lg disabled:opacity-50 flex items-center justify-center gap-1">
                        {purchasingFont === fontSize.id ? (
                          <>
                            <div className="w-3 h-3 border border-white/30 border-t-white rounded-full animate-spin" />
                            购买中...
                          </>
                        ) : (
                          <>
                            <ShoppingCartIcon size={12} />
                            {fontSize.price === 0 ? '免费' : `${fontSize.price} FC`}
                          </>
                        )}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {/* 帖子皮肤 */}
        {activeTab === 'skins' && (
          <>
            {postSkins.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-sm text-[#9ca3af]">暂无皮肤数据</p>
              </div>
            ) : (
              (Object.keys(POST_SKIN_RARITY_CONFIG) as Array<keyof typeof POST_SKIN_RARITY_CONFIG>).map(rarity => {
                const raritySkins = postSkins.filter(s => s.rarity === rarity);
                if (raritySkins.length === 0) return null;
                return (
                  <div key={rarity}>
                    <div className="flex items-center gap-2 mb-3">
                      <span className="w-2 h-2 rounded-full" style={{ backgroundColor: POST_SKIN_RARITY_CONFIG[rarity].color }} />
                      <span className="text-xs font-medium text-[#9ca3af] uppercase">{POST_SKIN_RARITY_CONFIG[rarity].name}</span>
                      <span className="text-xs text-[#6b7280]">{POST_SKIN_RARITY_CONFIG[rarity].price} FC</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      {raritySkins.map(skin => (
                        <div key={skin.id} className="lg-card rounded-2xl overflow-hidden">
                          <div className="h-20 relative" style={{ background: skin.type === 'gradient' || skin.type === 'animated' ? `linear-gradient(135deg, ${skin.colors[0]}, ${skin.colors[1] || skin.colors[0]})` : skin.colors[0], backgroundSize: skin.type === 'animated' ? '300% 300%' : 'cover' }}>
                            {skin.equipped && (
                              <span className="absolute top-2 right-2 bg-gray-900 text-white px-2 py-0.5 rounded-full text-[10px] font-medium">装备中</span>
                            )}
                            {skin.owned && !skin.equipped && (
                              <span className="absolute top-2 right-2 lg-pill text-[#9ca3af] px-2 py-0.5 text-[10px] font-medium">已拥有</span>
                            )}
                          </div>
                          <div className="p-3">
                            <h4 className="text-sm font-semibold text-[#f9fafb] mb-1 truncate">{skin.name}</h4>
                            <p className="text-xs text-[#9ca3af] mb-2 line-clamp-2">{skin.description}</p>
                            {skin.owned ? (
                              skin.equipped ? (
                                <button onClick={handleUnequipPostSkin} className="w-full py-2 bg-[#23272f] text-[#e5e7eb] text-xs font-medium rounded-lg">卸下</button>
                              ) : (
                                <button onClick={() => handleEquipPostSkin(skin)} disabled={equippingSkin === skin.id} className="w-full py-2 bg-gray-900 text-white text-xs font-medium rounded-lg disabled:opacity-50">
                                  {equippingSkin === skin.id ? '装备中...' : '装备'}
                                </button>
                              )
                            ) : (
                              <button onClick={() => handlePurchasePostSkin(skin)} disabled={purchasingSkin === skin.id || fireCoins < skin.price} className="w-full py-2 bg-orange-500 text-white text-xs font-medium rounded-lg disabled:opacity-50 flex items-center justify-center gap-1">
                                {purchasingSkin === skin.id ? (
                                  <>
                                    <div className="w-3 h-3 border border-white/30 border-t-white rounded-full animate-spin" />
                                    购买中...
                                  </>
                                ) : (
                                  <>
                                    <ShoppingCartIcon size={12} />
                                    {skin.price} FC
                                  </>
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </>
        )}
      </div>

      <BottomNavigation />
    </div>
    </ResponsiveLayout>
  );
}
