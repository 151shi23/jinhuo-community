'use client';

/**
 * AI 页面布局修改系统
 * - 支持 data-layout-element 属性标记可修改元素
 * - 临时修改：sessionStorage，刷新后恢复
 * - 永久修改：localStorage + 服务器存储
 * - 禁止修改：广告、导航栏、认证相关、安全提示
 */

export interface LayoutModification {
  elementId: string;
  action: 'hide' | 'show';
  scope: 'temporary' | 'permanent';
}

// 可修改的元素列表（白名单）
const MODIFIABLE_ELEMENTS = [
  'home_banner',        // 首页横幅
  'home_shortcuts',     // 快捷入口
  'home_ranking',       // MC排行榜
  'home_posts',         // 帖子列表
  'sidebar_ai_card',    // 侧边栏AI卡片
  'sidebar_stats',      // 侧边栏统计
  'post_detail_sidebar',// 帖子详情侧栏
  'comments_section',   // 评论区
];

// 禁止修改的元素（黑名单 - 商业/安全/诈骗相关）
const FORBIDDEN_PATTERNS = [
  'ad', 'ads', 'advertisement', 'sponsored',
  'nav', 'navigation', 'navbar', 'header',
  'auth', 'login', 'register', 'security',
  'payment', 'pay', 'purchase', 'premium',
  'vip', 'member_badge',
];

const PERMANENT_KEY = 'ember_layout_permanent';
const TEMP_KEY = 'ember_layout_temporary';

// 检查元素是否可修改
export function canModifyElement(elementId: string): { allowed: boolean; reason?: string } {
  const lower = elementId.toLowerCase();
  for (const pattern of FORBIDDEN_PATTERNS) {
    if (lower.includes(pattern)) {
      return { allowed: false, reason: `禁止修改涉及${pattern}的元素（商业/安全保护）` };
    }
  }
  if (MODIFIABLE_ELEMENTS.includes(elementId)) {
    return { allowed: true };
  }
  return { allowed: false, reason: `元素 ${elementId} 不在可修改列表中` };
}

// 获取已存储的修改
function getStoredMods(key: string): LayoutModification[] {
  if (typeof window === 'undefined') return [];
  try {
    const stored = localStorage.getItem(key);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

function setStoredMods(key: string, mods: LayoutModification[]) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(mods));
  } catch {}
}

export function getPermanentMods(): LayoutModification[] {
  return getStoredMods(PERMANENT_KEY);
}

export function getTempMods(): LayoutModification[] {
  return getStoredMods(TEMP_KEY);
}

// 应用单个修改到元素
function applyModToElement(el: HTMLElement, action: 'hide' | 'show') {
  if (action === 'hide') {
    el.dataset.aiHidden = 'true';
    el.style.setProperty('display', 'none', 'important');
    el.setAttribute('aria-hidden', 'true');
  } else {
    el.dataset.aiHidden = 'false';
    el.style.removeProperty('display');
    el.removeAttribute('aria-hidden');
  }
}

// 应用所有修改
export function applyAllModifications() {
  if (typeof window === 'undefined') return;

  // 先应用永久修改
  const permanent = getPermanentMods();
  for (const mod of permanent) {
    const el = document.querySelector(`[data-layout-element="${mod.elementId}"]`) as HTMLElement | null;
    if (el) applyModToElement(el, mod.action);
  }

  // 再应用临时修改（会覆盖永久）
  const temp = getTempMods();
  for (const mod of temp) {
    const el = document.querySelector(`[data-layout-element="${mod.elementId}"]`) as HTMLElement | null;
    if (el) applyModToElement(el, mod.action);
  }
}

// 添加修改（待用户确认后调用）
export function addModification(mod: LayoutModification) {
  if (mod.scope === 'permanent') {
    const mods = getPermanentMods().filter(m => m.elementId !== mod.elementId);
    mods.push(mod);
    setStoredMods(PERMANENT_KEY, mods);
  } else {
    const mods = getTempMods().filter(m => m.elementId !== mod.elementId);
    mods.push(mod);
    setStoredMods(TEMP_KEY, mods);
  }
  applyAllModifications();
}

// 移除某个元素的修改
export function removeModification(elementId: string) {
  const perm = getPermanentMods().filter(m => m.elementId !== elementId);
  const temp = getTempMods().filter(m => m.elementId !== elementId);
  setStoredMods(PERMANENT_KEY, perm);
  setStoredMods(TEMP_KEY, temp);

  // 恢复元素显示
  const el = document.querySelector(`[data-layout-element="${elementId}"]`) as HTMLElement | null;
  if (el) {
    el.dataset.aiHidden = 'false';
    el.style.removeProperty('display');
    el.removeAttribute('aria-hidden');
  }
}

// 清除所有临时修改（刷新页面时自动调用）
export function clearTemporaryMods() {
  if (typeof window === 'undefined') return;
  const tempMods = getTempMods();
  for (const mod of tempMods) {
    const el = document.querySelector(`[data-layout-element="${mod.elementId}"]`) as HTMLElement | null;
    if (el) {
      el.style.removeProperty('display');
      el.dataset.aiHidden = 'false';
    }
  }
  localStorage.removeItem(TEMP_KEY);
  // 重新应用永久修改
  applyAllModifications();
}

// 获取所有永久修改（用于设置页面展示）
export function getAllPermanentMods(): Array<LayoutModification & { label: string }> {
  const perm = getPermanentMods();
  return perm.map(m => ({
    ...m,
    label: ELEMENT_LABELS[m.elementId] || m.elementId,
  }));
}

// 元素中文名称映射
export const ELEMENT_LABELS: Record<string, string> = {
  home_banner: '首页横幅',
  home_shortcuts: '快捷入口',
  home_ranking: 'MC排行榜',
  home_posts: '帖子列表',
  sidebar_ai_card: '侧边栏AI助手卡片',
  sidebar_stats: '侧边栏统计',
  post_detail_sidebar: '帖子详情侧边栏',
  comments_section: '评论区',
};

// 清除所有永久修改
export function clearAllPermanentMods() {
  const perm = getPermanentMods();
  for (const mod of perm) {
    const el = document.querySelector(`[data-layout-element="${mod.elementId}"]`) as HTMLElement | null;
    if (el) {
      el.style.removeProperty('display');
      el.dataset.aiHidden = 'false';
    }
  }
  localStorage.removeItem(PERMANENT_KEY);
  // 通知服务器清除
  fetch('/api/ai/memory?action=clear_layout', { method: 'DELETE' }).catch(() => {});
}
