'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { Suspense } from 'react';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import { useIsDesktop } from '@/hooks/use-device';
import { ChevronLeftIcon, CheckIcon, CopyIcon, CoinIcon } from '@/components/icons';
import {
  THEME_PARAMS,
  THEME_EFFECTS,
  THEME_ANIMATIONS,
  THEME_PRESETS,
  THEME_TYPES,
  PARAM_GROUP_LABELS,
  getParamsByType,
  getEffectsByType,
  type ThemeType,
  type ParamDefinition,
} from '@/lib/theme-system/theme-params';
import { generatePreviewCSS, type AppliedTheme } from '@/lib/theme-system/theme-engine';

// ============================================================================
// 稀有度配置
// ============================================================================
const RARITY_CONFIG = {
  common:    { label: '普通', gradient: 'from-gray-400 to-gray-500', ring: 'ring-gray-300', text: 'text-[#9ca3af]', bg: 'bg-[#23272f]' },
  rare:      { label: '稀有', gradient: 'from-blue-400 to-blue-600', ring: 'ring-blue-400', text: 'text-blue-400', bg: 'bg-blue-500/10' },
  epic:      { label: '史诗', gradient: 'from-purple-500 to-purple-700', ring: 'ring-purple-400', text: 'text-purple-400', bg: 'bg-purple-500/10' },
  legendary: { label: '传说', gradient: 'from-amber-400 to-orange-600', ring: 'ring-amber-400', text: 'text-amber-400', bg: 'bg-amber-500/10' },
};

// ============================================================================
// 颜色选择器
// ============================================================================
function ColorPicker({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="flex items-center gap-2">
      <div className="relative">
        <input
          type="color"
          value={value?.startsWith('#') ? value : '#000000'}
          onChange={(e) => onChange(e.target.value)}
          className="w-8 h-8 rounded-lg cursor-pointer border-0 p-0 bg-transparent"
        />
      </div>
      <input
        type="text"
        value={value || ''}
        onChange={(e) => onChange(e.target.value)}
        className="flex-1 px-2 py-1.5 text-xs bg-gray-800 border border-gray-700 rounded-lg font-mono text-gray-200"
        placeholder="#000000"
      />
    </div>
  );
}

// ============================================================================
// 实时预览 - 直接应用CSS变量
// ============================================================================
function LivePreview({ params, effects, animations, customImages, themeType }: {
  params: Record<string, unknown>;
  effects: string[];
  animations: string[];
  customImages: Record<string, string>;
  themeType: ThemeType;
}) {
  const cssVars: Record<string, string> = {};
  for (const param of THEME_PARAMS) {
    const val = params[param.id];
    if (val !== undefined && val !== null && val !== '') {
      if (param.unit && typeof val === 'number') {
        cssVars[param.cssVar] = `${val}${param.unit}`;
      } else {
        cssVars[param.cssVar] = String(val);
      }
    }
  }
  // 处理自定义图片
  if (customImages) {
    for (const [key, url] of Object.entries(customImages)) {
      const param = THEME_PARAMS.find(p => p.id === key);
      if (param && url) cssVars[param.cssVar] = `url(${url})`;
    }
  }

  const c = (varName: string, fallback: string) => cssVars[varName] || fallback;

  // 背景主题预览
  if (themeType === 'background') {
    return (
      <div
        className="w-full h-64 rounded-2xl overflow-hidden relative border border-gray-700"
        style={{
          backgroundColor: c('--forum-bg-color', '#1a1a2e'),
          backgroundImage: customImages['forum-bg-image'] ? `url(${customImages['forum-bg-image']})` : undefined,
          backgroundSize: c('--forum-bg-mode', 'cover') === 'repeat' ? 'auto' : c('--forum-bg-mode', 'cover'),
          backgroundRepeat: c('--forum-bg-mode', 'cover') === 'repeat' ? 'repeat' : 'no-repeat',
          backgroundPosition: 'center',
          filter: `blur(${c('--forum-bg-blur', '0px')})`,
        }}
      >
        {/* 遮罩层 */}
        <div
          className="absolute inset-0"
          style={{
            backgroundColor: `rgba(0,0,0,${parseInt(c('--forum-bg-overlay-opacity', '0')) / 100 || 0})`,
          }}
        />
        {/* 模拟内容 */}
        <div className="relative z-10 p-4 space-y-3">
          <div className="w-3/4 h-4 bg-[#181b22]/20 rounded" />
          <div className="w-1/2 h-3 bg-[#181b22]/10 rounded" />
          <div className="flex gap-2 mt-4">
            <div className="px-3 py-1.5 rounded-lg text-xs font-medium text-white" style={{ background: c('--color-primary', '#3B82F6') }}>主按钮</div>
            <div className="px-3 py-1.5 rounded-lg text-xs font-medium" style={{ background: c('--btn-secondary-bg', '#f3f4f6'), color: c('--btn-secondary-text', '#374151') }}>次按钮</div>
          </div>
        </div>
      </div>
    );
  }

  // 通用预览
  return (
    <div
      className="w-full p-4 rounded-2xl border border-gray-700 space-y-4"
      style={{ backgroundColor: c('--bg-page', '#f9fafb') }}
    >
      {/* 导航栏 */}
      {(themeType === 'global' || themeType === 'navigation') && (
        <div
          className="flex items-center gap-2 px-3 py-2 rounded-xl -mx-1 -mt-1 mb-3"
          style={{
            backgroundColor: c('--nav-bg', '#fff'),
            borderBottom: `1px solid ${c('--nav-border-color', '#e5e7eb')}`,
          }}
        >
          <div
            className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold"
            style={{
              background: c('--color-primary-light', '#dbeafe'),
              color: c('--color-primary', '#3b82f6'),
              borderRadius: `${c('--avatar-radius', '9999px')}`,
            }}
          >U</div>
          <span className="text-sm font-semibold" style={{ color: c('--color-text-primary', '#111827') }}>导航栏</span>
        </div>
      )}

      {/* 按钮 */}
      {(themeType === 'global' || themeType === 'button') && (
        <div className="flex flex-wrap gap-2">
          <button
            className="px-4 py-2 text-sm font-semibold"
            style={{
              background: c('--btn-primary-bg', c('--color-primary', '#3B82F6')),
              color: c('--btn-primary-text', '#fff'),
              borderRadius: `${c('--btn-primary-radius', c('--radius-sm', '4px'))}`,
              height: c('--btn-height', '40px'),
            }}
          >主按钮</button>
          <button
            className="px-4 py-2 text-sm font-medium"
            style={{
              background: c('--btn-secondary-bg', '#f3f4f6'),
              color: c('--btn-secondary-text', '#374151'),
              borderRadius: `${c('--radius-sm', '4px')}`,
            }}
          >次按钮</button>
          <button
            className="px-4 py-2 text-sm font-medium"
            style={{
              background: c('--btn-danger-bg', '#EF4444'),
              color: '#fff',
              borderRadius: `${c('--radius-sm', '4px')}`,
            }}
          >危险</button>
        </div>
      )}

      {/* 卡片 */}
      {(themeType === 'global' || themeType === 'card') && (
        <div
          className="p-3 rounded-xl"
          style={{
            background: c('--card-bg', c('--bg-card', '#fff')),
            border: `${c('--card-border-width', '1')}px solid ${c('--card-border-color', '#e5e7eb')}`,
            borderRadius: `${c('--card-radius', c('--radius-md', '8px'))}`,
            boxShadow: c('--card-shadow', c('--shadow-sm', '0 1px 2px rgba(0,0,0,0.05)')),
            ...(customImages['card-bg-image'] ? { backgroundImage: `url(${customImages['card-bg-image']})`, backgroundSize: 'cover' } : {}),
          }}
        >
          <div className="text-sm font-semibold mb-1" style={{ color: c('--color-text-primary', '#111827') }}>卡片标题</div>
          <div className="text-xs mb-2" style={{ color: c('--color-text-secondary', '#6b7280') }}>卡片内容预览</div>
          <div className="flex gap-1.5">
            <span
              className="px-2 py-0.5 text-[10px] font-semibold"
              style={{
                background: c('--color-primary-light', '#dbeafe'),
                color: c('--color-primary', '#3b82f6'),
                borderRadius: `${c('--badge-radius', '9999px')}`,
                fontSize: c('--badge-font-size', '11px'),
              }}
            >标签</span>
            <span
              className="px-2 py-0.5 text-[10px] font-semibold"
              style={{
                background: `${c('--color-success', '#10B981')}22`,
                color: c('--color-success', '#10B981'),
                borderRadius: `${c('--badge-radius', '9999px')}`,
              }}
            >成功</span>
          </div>
        </div>
      )}

      {/* 输入框 */}
      {(themeType === 'global' || themeType === 'input') && (
        <input
          className="w-full px-3 text-sm outline-none"
          style={{
            background: c('--input-bg', '#fff'),
            border: `1px solid ${c('--input-border-color', '#d1d5db')}`,
            borderRadius: `${c('--input-radius', c('--radius-sm', '4px'))}`,
            height: c('--input-height', '40px'),
            color: c('--color-text-primary', '#111827'),
          }}
          placeholder="输入框预览..."
          readOnly
        />
      )}

      {/* 头像+徽章 */}
      {(themeType === 'global' || themeType === 'avatar' || themeType === 'badge') && (
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 flex items-center justify-center text-sm font-bold"
            style={{
              background: c('--color-primary-light', '#dbeafe'),
              color: c('--color-primary', '#3b82f6'),
              borderRadius: `${c('--avatar-radius', '9999px')}`,
              border: `${c('--avatar-border-width', '2')}px solid ${c('--avatar-border-color', '#e5e7eb')}`,
            }}
          >U</div>
          <div
            className="px-2.5 py-0.5 text-[10px] font-bold"
            style={{
              background: `linear-gradient(135deg, ${c('--gradient-color-1', '#3B82F6')}, ${c('--gradient-color-2', '#8B5CF6')})`,
              color: '#fff',
              borderRadius: `${c('--badge-radius', '9999px')}`,
            }}
          >SVIP</div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 兑换码生成弹窗
// ============================================================================
function RedeemCodeModal({ themeId, themeName, onClose }: { themeId: number; themeName: string; onClose: () => void }) {
  const [count, setCount] = useState(5);
  const [expiryDays, setExpiryDays] = useState(30);
  const [generating, setGenerating] = useState(false);
  const [codes, setCodes] = useState<string[]>([]);
  const [copied, setCopied] = useState(false);

  const generateCodes = async () => {
    setGenerating(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/admin/themes/redeem-codes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ themeId, count, expiryDays }),
      });
      const data = await res.json();
      if (data.success) {
        setCodes(data.codes || []);
      } else {
        alert(data.error || '生成失败');
      }
    } catch {
      alert('生成失败');
    } finally {
      setGenerating(false);
    }
  };

  const copyAll = () => {
    navigator.clipboard.writeText(codes.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-gray-900 border border-gray-700 rounded-2xl w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-lg font-bold text-white mb-1">发布成功!</h3>
        <p className="text-sm text-[#6b7280] mb-5">主题「{themeName}」已发布，可生成兑换码分发</p>

        {codes.length === 0 ? (
          <>
            <div className="grid grid-cols-2 gap-3 mb-5">
              <div>
                <label className="block text-xs text-[#6b7280] mb-1">生成数量</label>
                <input
                  type="number"
                  value={count}
                  onChange={(e) => setCount(Math.max(1, Math.min(100, parseInt(e.target.value) || 1)))}
                  className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white"
                  min={1} max={100}
                />
              </div>
              <div>
                <label className="block text-xs text-[#6b7280] mb-1">有效期(天)</label>
                <select
                  value={expiryDays}
                  onChange={(e) => setExpiryDays(parseInt(e.target.value))}
                  className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-white"
                >
                  <option value={7}>7天</option>
                  <option value={30}>30天</option>
                  <option value={90}>90天</option>
                  <option value={365}>365天</option>
                </select>
              </div>
            </div>
            <div className="flex gap-3">
              <button onClick={onClose} className="flex-1 py-2.5 bg-gray-800 text-[#6b7280] text-sm font-medium rounded-xl hover:bg-gray-700">跳过</button>
              <button onClick={generateCodes} disabled={generating} className="flex-1 py-2.5 bg-gradient-to-r from-amber-500 to-orange-600 text-white text-sm font-semibold rounded-xl disabled:opacity-50">
                {generating ? '生成中...' : '生成兑换码'}
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="bg-gray-800 rounded-xl p-3 max-h-60 overflow-y-auto space-y-1.5 mb-4">
              {codes.map((code, i) => (
                <div key={i} className="flex items-center justify-between px-2 py-1.5 bg-gray-750 rounded-lg">
                  <span className="text-xs font-mono text-amber-400">{code}</span>
                  <button
                    onClick={() => { navigator.clipboard.writeText(code); }}
                    className="text-[#9ca3af] hover:text-white"
                  >
                    <CopyIcon size={12} />
                  </button>
                </div>
              ))}
            </div>
            <div className="flex gap-3">
              <button onClick={onClose} className="flex-1 py-2.5 bg-gray-800 text-[#6b7280] text-sm font-medium rounded-xl">关闭</button>
              <button onClick={copyAll} className="flex-1 py-2.5 bg-gradient-to-r from-amber-500 to-orange-600 text-white text-sm font-semibold rounded-xl">
                {copied ? '已复制!' : '批量复制'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 主编辑器
// ============================================================================
function ThemeEditorContent() {
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const [user, setUser] = useState<any>(null);
  const [activeType, setActiveType] = useState<ThemeType>('global');
  const [params, setParams] = useState<Record<string, unknown>>({});
  const [effects, setEffects] = useState<string[]>([]);
  const [animations, setAnimations] = useState<string[]>([]);
  const [customImages, setCustomImages] = useState<Record<string, string>>({});
  const [themeName, setThemeName] = useState('');
  const [themeDesc, setThemeDesc] = useState('');
  const [rarity, setRarity] = useState<string>('common');
  const [category, setCategory] = useState<string>('official');
  const [price, setPrice] = useState<number>(0);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [showRedeemModal, setShowRedeemModal] = useState(false);
  const [publishedThemeId, setPublishedThemeId] = useState<number>(0);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) { router.push('/login'); return; }
    const userData = JSON.parse(userStr);
    setUser(userData);
    if (userData.role !== 'admin') { alert('仅管理员可访问'); router.push('/home'); }
  }, [router]);

  // 初始化默认参数
  useEffect(() => {
    const defaults: Record<string, unknown> = {};
    THEME_PARAMS.forEach(p => { defaults[p.id] = p.defaultValue; });
    setParams(defaults);
  }, []);

  const updateParam = useCallback((id: string, value: unknown) => {
    setParams(prev => ({ ...prev, [id]: value }));
  }, []);

  const toggleEffect = useCallback((effectId: string) => {
    setEffects(prev => prev.includes(effectId) ? prev.filter(e => e !== effectId) : [...prev, effectId]);
  }, []);

  const toggleAnimation = useCallback((animId: string) => {
    setAnimations(prev => prev.includes(animId) ? prev.filter(a => a !== animId) : [...prev, animId]);
  }, []);

  const applyPreset = useCallback((presetId: string) => {
    const preset = THEME_PRESETS.find(p => p.id === presetId);
    if (!preset) return;
    const defaults: Record<string, unknown> = {};
    THEME_PARAMS.forEach(p => { defaults[p.id] = p.defaultValue; });
    setParams({ ...defaults, ...preset.params });
    setEffects(preset.effects);
    setAnimations(preset.animations);
    setThemeName(preset.name);
    setThemeDesc(preset.description);
    setRarity(preset.rarity);
  }, []);

  const handleReset = () => {
    const defaults: Record<string, unknown> = {};
    THEME_PARAMS.forEach(p => { defaults[p.id] = p.defaultValue; });
    setParams(defaults);
    setEffects([]);
    setAnimations([]);
    setCustomImages({});
    setThemeName('');
    setThemeDesc('');
    setRarity('common');
    setPrice(0);
  };

  const handlePublish = async () => {
    if (!themeName.trim()) { alert('请输入主题名称'); return; }
    setPublishing(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/admin/themes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({
          name: themeName,
          description: themeDesc,
          type: activeType,
          rarity,
          category,
          params,
          effects,
          animations,
          customImages,
          price,
          tags: [activeType, rarity],
        }),
      });
      const data = await res.json();
      if (data.success) {
        setPublishedThemeId(data.themeId);
        setShowRedeemModal(true);
      } else {
        alert(data.error || '发布失败');
      }
    } catch {
      alert('发布失败');
    } finally {
      setPublishing(false);
    }
  };

  // 获取当前类型的参数和特效
  const currentParams = getParamsByType(activeType);
  const currentEffects = getEffectsByType(activeType);
  const rarityCfg = RARITY_CONFIG[rarity as keyof typeof RARITY_CONFIG];

  // 按subGroup分组参数
  const groupedParams: Record<string, ParamDefinition[]> = {};
  for (const p of currentParams) {
    const key = p.subGroup || p.group;
    if (!groupedParams[key]) groupedParams[key] = [];
    groupedParams[key].push(p);
  }

  const editorUI = (
    <div className="space-y-4 pb-32">
      {/* ===== 预览区 ===== */}
      <div className="bg-gray-900 rounded-2xl p-4 border border-gray-700">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <span className={`px-2 py-0.5 text-[10px] font-bold rounded-full bg-gradient-to-r ${rarityCfg.gradient} text-white`}>{rarityCfg.label}</span>
            <span className="text-sm font-semibold text-white">{themeName || '未命名主题'}</span>
          </div>
          <div className="flex items-center gap-1">
            <CoinIcon size={14} className="text-amber-400" />
            <span className="text-sm font-bold text-amber-400">{price}</span>
          </div>
        </div>
        <LivePreview
          params={params}
          effects={effects}
          animations={animations}
          customImages={customImages}
          themeType={activeType}
        />
      </div>

      {/* ===== 基本信息 ===== */}
      <div className="bg-gray-900 rounded-2xl p-4 border border-gray-700">
        <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
          <span className="w-1 h-4 bg-amber-500 rounded-full" />
          基本信息
        </h3>
        <div className="space-y-3">
          <input
            type="text"
            value={themeName}
            onChange={(e) => setThemeName(e.target.value)}
            className="w-full px-3 py-2.5 bg-gray-800 border border-gray-700 rounded-xl text-sm text-white placeholder-gray-500 focus:border-amber-500/50 focus:outline-none"
            placeholder="主题名称"
          />
          <textarea
            value={themeDesc}
            onChange={(e) => setThemeDesc(e.target.value)}
            className="w-full px-3 py-2.5 bg-gray-800 border border-gray-700 rounded-xl text-sm text-white placeholder-gray-500 resize-none focus:border-amber-500/50 focus:outline-none"
            rows={2}
            placeholder="主题描述"
          />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#6b7280] mb-1">稀有度</label>
              <div className="flex gap-1">
                {Object.entries(RARITY_CONFIG).map(([key, cfg]) => (
                  <button
                    key={key}
                    onClick={() => setRarity(key)}
                    className={`flex-1 py-1.5 text-[10px] font-bold rounded-lg bg-gradient-to-r ${cfg.gradient} transition-all ${
                      rarity === key ? 'ring-2 ring-white scale-105' : 'opacity-50'
                    } text-white`}
                  >
                    {cfg.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs text-[#6b7280] mb-1">定价(🔥币)</label>
              <input
                type="number"
                value={price}
                onChange={(e) => setPrice(Math.max(0, parseInt(e.target.value) || 0))}
                className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-amber-400 font-bold focus:outline-none"
                min={0}
              />
            </div>
          </div>
        </div>
      </div>

      {/* ===== 装备类型切换 ===== */}
      <div className="bg-gray-900 rounded-2xl p-4 border border-gray-700">
        <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
          <span className="w-1 h-4 bg-blue-500 rounded-full" />
          装备类型
        </h3>
        <div className="grid grid-cols-4 gap-1.5">
          {THEME_TYPES.map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveType(t.id)}
              className={`p-2 rounded-xl text-center transition-all ${
                activeType === t.id
                  ? 'bg-gradient-to-br from-blue-500/30 to-purple-500/30 border border-blue-500/50 ring-1 ring-blue-500/30'
                  : 'bg-gray-800 border border-gray-700 hover:border-gray-600'
              }`}
            >
              <div className="text-lg">{t.icon}</div>
              <div className={`text-[10px] mt-0.5 ${activeType === t.id ? 'text-blue-300 font-medium' : 'text-[#9ca3af]'}`}>{t.label}</div>
            </button>
          ))}
        </div>
      </div>

      {/* ===== 快速预设 ===== */}
      <div className="bg-gray-900 rounded-2xl p-4 border border-gray-700">
        <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
          <span className="w-1 h-4 bg-purple-500 rounded-full" />
          快速预设
        </h3>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {THEME_PRESETS.map((preset) => (
            <button
              key={preset.id}
              onClick={() => applyPreset(preset.id)}
              className="flex-shrink-0 px-3 py-2 bg-gray-800 border border-gray-700 rounded-xl text-xs hover:border-purple-500/50 transition-colors"
            >
              <div className="font-medium text-white">{preset.name}</div>
              <div className={`text-[10px] mt-0.5 ${RARITY_CONFIG[preset.rarity as keyof typeof RARITY_CONFIG]?.text || 'text-[#9ca3af]'}`}>
                {RARITY_CONFIG[preset.rarity as keyof typeof RARITY_CONFIG]?.label || preset.rarity}
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* ===== 参数调节区 ===== */}
      {currentParams.length > 0 && (
        <div className="bg-gray-900 rounded-2xl p-4 border border-gray-700">
          <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
            <span className="w-1 h-4 bg-green-500 rounded-full" />
            {THEME_TYPES.find(t => t.id === activeType)?.icon} {THEME_TYPES.find(t => t.id === activeType)?.label}参数
            <span className="text-xs text-[#9ca3af] font-normal">({currentParams.length}项)</span>
          </h3>

          <div className="space-y-4">
            {Object.entries(groupedParams).map(([groupKey, groupParamList]) => (
              <div key={groupKey}>
                {Object.keys(groupedParams).length > 1 && (
                  <div className="text-[10px] text-[#9ca3af] uppercase tracking-wider mb-2 font-semibold">
                    {PARAM_GROUP_LABELS[groupKey as keyof typeof PARAM_GROUP_LABELS] || groupKey}
                  </div>
                )}
                <div className="space-y-3">
                  {groupParamList.map((param) => (
                    <div key={param.id}>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-medium text-[#6b7280]">{param.label}</label>
                        {param.type === 'slider' && (
                          <span className="text-[10px] font-mono text-[#9ca3af]">
                            {params[param.id] as number}{param.unit || ''}
                          </span>
                        )}
                      </div>

                      {(param.type === 'color' || param.type === 'color-alpha') && (
                        <ColorPicker value={(params[param.id] as string) || ''} onChange={(v) => updateParam(param.id, v)} />
                      )}

                      {(param.type === 'slider' || param.type === 'border-radius' || param.type === 'spacing') && (
                        <input
                          type="range"
                          min={param.min || 0}
                          max={param.max || 100}
                          step={param.step || 1}
                          value={(params[param.id] as number) || 0}
                          onChange={(e) => updateParam(param.id, parseFloat(e.target.value))}
                          className="w-full h-1.5 bg-gray-700 rounded-lg appearance-none cursor-pointer accent-amber-500"
                        />
                      )}

                      {param.type === 'select' && param.options && (
                        <select
                          value={String(params[param.id] || param.defaultValue)}
                          onChange={(e) => updateParam(param.id, e.target.value)}
                          className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-gray-200 focus:outline-none"
                        >
                          {param.options.map((opt) => (
                            <option key={String(opt.value)} value={String(opt.value)}>{opt.label}</option>
                          ))}
                        </select>
                      )}

                      {param.type === 'toggle' && (
                        <button
                          onClick={() => updateParam(param.id, !params[param.id])}
                          className={`relative w-10 h-5 rounded-full transition-colors ${params[param.id] ? 'bg-amber-500' : 'bg-gray-700'}`}
                        >
                          <div className={`absolute top-0.5 w-4 h-4 bg-[#181b22] rounded-full shadow transition-transform ${params[param.id] ? 'translate-x-5' : 'translate-x-0.5'}`} />
                        </button>
                      )}

                      {param.type === 'font-family' && (
                        <select
                          value={String(params[param.id] || param.defaultValue)}
                          onChange={(e) => updateParam(param.id, e.target.value)}
                          className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-gray-200 focus:outline-none"
                        >
                          <option value="system-ui">系统默认</option>
                          <option value="'Inter', sans-serif">Inter</option>
                          <option value="'Noto Sans SC', sans-serif">思源黑体</option>
                          <option value="Georgia, serif">Georgia 衬线</option>
                        </select>
                      )}

                      {param.type === 'font-weight' && (
                        <select
                          value={String(params[param.id] || param.defaultValue)}
                          onChange={(e) => updateParam(param.id, parseInt(e.target.value))}
                          className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-gray-200 focus:outline-none"
                        >
                          {[300, 400, 500, 600, 700, 800, 900].map(w => (
                            <option key={w} value={w}>{w}</option>
                          ))}
                        </select>
                      )}

                      {param.type === 'shadow' && (
                        <input
                          type="text"
                          value={String(params[param.id] || param.defaultValue)}
                          onChange={(e) => updateParam(param.id, e.target.value)}
                          className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-xs font-mono text-gray-200 focus:outline-none"
                        />
                      )}

                      {param.type === 'border-style' && param.options && (
                        <select
                          value={String(params[param.id] || param.defaultValue)}
                          onChange={(e) => updateParam(param.id, e.target.value)}
                          className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-gray-200 focus:outline-none"
                        >
                          {param.options.map((opt) => (
                            <option key={String(opt.value)} value={String(opt.value)}>{opt.label}</option>
                          ))}
                        </select>
                      )}

                      {param.type === 'image' && (
                        <div className="space-y-2">
                          <input
                            type="text"
                            value={customImages[param.id] || ''}
                            onChange={(e) => setCustomImages(prev => ({ ...prev, [param.id]: e.target.value }))}
                            className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-xs text-gray-200 focus:outline-none"
                            placeholder="输入图片URL或上传"
                          />
                          {customImages[param.id] && (
                            <div className="h-20 bg-gray-800 rounded-lg overflow-hidden">
                              <img src={customImages[param.id]} alt="" className="w-full h-full object-cover" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                            </div>
                          )}
                        </div>
                      )}

                      {(param.type === 'effect' || param.type === 'animation') && param.options && (
                        <select
                          value={String(params[param.id] || 'none')}
                          onChange={(e) => updateParam(param.id, e.target.value)}
                          className="w-full px-3 py-2 bg-gray-800 border border-gray-700 rounded-lg text-sm text-gray-200 focus:outline-none"
                        >
                          {param.options.map((opt) => (
                            <option key={String(opt.value)} value={String(opt.value)}>{opt.label}</option>
                          ))}
                        </select>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ===== 特效选择 ===== */}
      {currentEffects.length > 0 && activeType !== 'animation' && (
        <div className="bg-gray-900 rounded-2xl p-4 border border-gray-700">
          <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
            <span className="w-1 h-4 bg-pink-500 rounded-full" />
            ✨ 特效选择
            <span className="text-xs text-[#9ca3af] font-normal">({currentEffects.length}个可选)</span>
          </h3>
          <div className="space-y-3">
            {[...new Set(currentEffects.map(e => e.category))].map((cat) => (
              <div key={cat}>
                <div className="text-[10px] text-[#9ca3af] uppercase tracking-wider mb-1.5 font-semibold">{cat}</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {currentEffects.filter(e => e.category === cat).map((effect) => (
                    <button
                      key={effect.id}
                      onClick={() => toggleEffect(effect.id)}
                      className={`p-2 rounded-lg text-xs text-left border transition-all ${
                        effects.includes(effect.id)
                          ? 'border-amber-500/50 bg-amber-500/10 text-amber-300'
                          : 'border-gray-700 bg-gray-800 text-[#6b7280] hover:border-gray-600'
                      }`}
                    >
                      <div className="font-medium">{effect.label}</div>
                      <div className="text-[10px] opacity-60 mt-0.5 truncate">{effect.description}</div>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ===== 动画选择 ===== */}
      {(activeType === 'animation' || activeType === 'global' || activeType === 'modal') && (
        <div className="bg-gray-900 rounded-2xl p-4 border border-gray-700">
          <h3 className="text-sm font-bold text-white mb-3 flex items-center gap-2">
            <span className="w-1 h-4 bg-cyan-500 rounded-full" />
            🎬 入场动画
            <span className="text-xs text-[#9ca3af] font-normal">({THEME_ANIMATIONS.length}种)</span>
          </h3>
          <div className="grid grid-cols-3 gap-1.5">
            {THEME_ANIMATIONS.map((anim) => (
              <button
                key={anim.id}
                onClick={() => toggleAnimation(anim.id)}
                className={`p-2 rounded-lg text-xs text-center border transition-all ${
                  animations.includes(anim.id)
                    ? 'border-cyan-500/50 bg-cyan-500/10 text-cyan-300'
                    : 'border-gray-700 bg-gray-800 text-[#6b7280] hover:border-gray-600'
                }`}
              >
                {anim.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ===== 底部操作栏 ===== */}
      <div className="fixed bottom-16 lg:bottom-0 left-0 right-0 bg-gray-900/95 backdrop-blur-sm border-t border-gray-700 px-4 py-3 flex items-center gap-3 z-40">
        <button
          onClick={handleReset}
          className="px-4 py-2.5 bg-gray-800 text-[#6b7280] text-sm font-medium rounded-xl hover:bg-gray-700 transition-colors"
        >
          重置
        </button>
        <div className="flex-1" />
        <div className="flex items-center gap-2 text-xs text-[#6b7280]">
          <CoinIcon size={14} className="text-amber-400" />
          <span className="font-bold text-amber-400 text-sm">{price}</span>
          <span>🔥币</span>
          <span className={`px-1.5 py-0.5 text-[10px] font-bold rounded bg-gradient-to-r ${rarityCfg.gradient} text-white`}>{rarityCfg.label}</span>
        </div>
        <button
          onClick={handlePublish}
          disabled={publishing || !themeName.trim()}
          className="px-6 py-2.5 bg-gradient-to-r from-amber-500 to-orange-600 text-white text-sm font-bold rounded-xl disabled:opacity-50 shadow-lg shadow-amber-500/20"
        >
          {publishing ? '发布中...' : '🚀 定价发布'}
        </button>
      </div>

      {/* 兑换码弹窗 */}
      {showRedeemModal && (
        <RedeemCodeModal
          themeId={publishedThemeId}
          themeName={themeName}
          onClose={() => setShowRedeemModal(false)}
        />
      )}
    </div>
  );

  return (
    <ResponsiveLayout user={user} title="主题工坊" showRightPanel={false}>
      {isDesktop ? (
        <div className="max-w-2xl mx-auto p-6">{editorUI}</div>
      ) : (
        <div className="min-h-screen bg-black">
          <header className="sticky top-0 z-40 lg-topbar">
            <div className="px-4 h-12 flex items-center justify-between">
              <button onClick={() => router.back()} className="text-[#6b7280]"><ChevronLeftIcon size={20} /></button>
              <h1 className="text-base font-bold text-white">🎨 主题工坊</h1>
              <div className="w-5" />
            </div>
          </header>
          <div className="p-4">{editorUI}</div>
          <BottomNavigation />
        </div>
      )}
    </ResponsiveLayout>
  );
}

export default function ThemeEditorPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-gray-700 border-t-amber-500 rounded-full animate-spin" />
      </div>
    }>
      <ThemeEditorContent />
    </Suspense>
  );
}
