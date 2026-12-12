/**
 * 主题商店3.0 - 参数定义系统
 * 100+ 可调参数 | 80+ 特效 | 23+ 动画
 */

// ============================================================================
// 参数类型
// ============================================================================

export type ParamType = 
  | 'color' | 'color-alpha' | 'gradient' | 'image'
  | 'slider' | 'number' | 'select' | 'toggle' | 'text'
  | 'font-family' | 'font-weight' | 'border-style' | 'shadow'
  | 'animation' | 'effect' | 'spacing' | 'border-radius';

export interface ParamDefinition {
  id: string;
  label: string;
  type: ParamType;
  group: ParamGroup;
  subGroup?: string;
  defaultValue: unknown;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  options?: { value: string | number; label: string }[];
  cssVar: string;              // 对应的 CSS 变量名
  appliesTo: string[];         // 应用到的组件类型
  description?: string;
  requiresImage?: boolean;     // 该参数是否支持自定义图片
}

export type ParamGroup = 
  | 'colors' | 'background' | 'typography' | 'spacing' 
  | 'borders' | 'shadows' | 'effects' | 'animations'
  | 'buttons' | 'cards' | 'inputs' | 'navigation'
  | 'modals' | 'lists' | 'badges' | 'avatars';

// ============================================================================
// 主题类型（编辑器按类型展示不同参数）
// ============================================================================

export type ThemeType = 
  | 'global' | 'button' | 'card' | 'input' | 'navigation' 
  | 'background' | 'modal' | 'badge' | 'avatar' | 'animation' | 'special';

export interface ThemeTypeInfo {
  id: ThemeType;
  label: string;
  icon: string;
  description: string;
}

export const THEME_TYPES: ThemeTypeInfo[] = [
  { id: 'global', label: '全局主题', icon: '🎭', description: '整体配色、字体、间距等基础参数' },
  { id: 'background', label: '论坛背景', icon: '🖼️', description: '论坛页面背景图片与遮罩' },
  { id: 'button', label: '按钮皮肤', icon: '🔘', description: '各类按钮的颜色、圆角、特效' },
  { id: 'card', label: '卡片皮肤', icon: '🃏', description: '卡片背景、边框、阴影、特效' },
  { id: 'input', label: '输入框皮肤', icon: '📐', description: '输入框、下拉框样式' },
  { id: 'navigation', label: '导航皮肤', icon: '🧭', description: '导航栏、侧边栏样式' },
  { id: 'modal', label: '弹窗皮肤', icon: '💬', description: '弹窗、对话框样式' },
  { id: 'badge', label: '徽章皮肤', icon: '🏷️', description: '徽章、标签样式' },
  { id: 'avatar', label: '头像皮肤', icon: '👤', description: '头像框、特效' },
  { id: 'animation', label: '入场动画', icon: '🎬', description: '组件入场动画效果' },
  { id: 'special', label: '特效主题', icon: '✨', description: '霓虹、渐变、故障等视觉特效' },
];

// ============================================================================
// 100+ 参数定义
// ============================================================================

export const THEME_PARAMS: ParamDefinition[] = [
  // ==================== 颜色系统 (18个) ====================
  { id: 'color-primary', label: '主色调', type: 'color', group: 'colors', defaultValue: '#3B82F6', cssVar: '--color-primary', appliesTo: ['button', 'link', 'badge', 'tab-active'] },
  { id: 'color-primary-hover', label: '主色调悬停', type: 'color', group: 'colors', defaultValue: '#2563EB', cssVar: '--color-primary-hover', appliesTo: ['button', 'link'] },
  { id: 'color-primary-light', label: '主色调浅色', type: 'color', group: 'colors', defaultValue: '#DBEAFE', cssVar: '--color-primary-light', appliesTo: ['badge', 'tag', 'highlight'] },
  { id: 'color-secondary', label: '辅助色', type: 'color', group: 'colors', defaultValue: '#6B7280', cssVar: '--color-secondary', appliesTo: ['button-secondary', 'text-muted'] },
  { id: 'color-accent', label: '强调色', type: 'color', group: 'colors', defaultValue: '#F59E0B', cssVar: '--color-accent', appliesTo: ['badge-hot', 'notification', 'star'] },
  { id: 'color-success', label: '成功色', type: 'color', group: 'colors', defaultValue: '#10B981', cssVar: '--color-success', appliesTo: ['status', 'badge'] },
  { id: 'color-warning', label: '警告色', type: 'color', group: 'colors', defaultValue: '#F59E0B', cssVar: '--color-warning', appliesTo: ['status', 'badge'] },
  { id: 'color-error', label: '错误色', type: 'color', group: 'colors', defaultValue: '#EF4444', cssVar: '--color-error', appliesTo: ['status', 'badge', 'error'] },
  { id: 'color-info', label: '信息色', type: 'color', group: 'colors', defaultValue: '#3B82F6', cssVar: '--color-info', appliesTo: ['status', 'badge'] },
  { id: 'color-text-primary', label: '主文字色', type: 'color', group: 'colors', defaultValue: '#111827', cssVar: '--color-text-primary', appliesTo: ['text', 'heading'] },
  { id: 'color-text-secondary', label: '次要文字色', type: 'color', group: 'colors', defaultValue: '#6B7280', cssVar: '--color-text-secondary', appliesTo: ['text', 'caption'] },
  { id: 'color-text-tertiary', label: '辅助文字色', type: 'color', group: 'colors', defaultValue: '#9CA3AF', cssVar: '--color-text-tertiary', appliesTo: ['text', 'placeholder'] },
  { id: 'color-text-inverse', label: '反色文字', type: 'color', group: 'colors', defaultValue: '#FFFFFF', cssVar: '--color-text-inverse', appliesTo: ['button-text', 'badge-text'] },
  { id: 'color-border', label: '边框色', type: 'color', group: 'colors', defaultValue: '#E5E7EB', cssVar: '--color-border', appliesTo: ['border', 'divider'] },
  { id: 'color-border-light', label: '浅边框色', type: 'color', group: 'colors', defaultValue: '#F3F4F6', cssVar: '--color-border-light', appliesTo: ['border', 'divider'] },
  { id: 'color-overlay', label: '遮罩色', type: 'color-alpha', group: 'colors', defaultValue: 'rgba(0,0,0,0.5)', cssVar: '--color-overlay', appliesTo: ['modal', 'drawer'] },
  { id: 'color-skeleton', label: '骨架屏色', type: 'color', group: 'colors', defaultValue: '#E5E7EB', cssVar: '--color-skeleton', appliesTo: ['skeleton'] },
  { id: 'color-skeleton-shine', label: '骨架屏闪光', type: 'color', group: 'colors', defaultValue: '#F3F4F6', cssVar: '--color-skeleton-shine', appliesTo: ['skeleton'] },

  // ==================== 背景系统 (10个) ====================
  { id: 'bg-page', label: '页面背景', type: 'color', group: 'background', defaultValue: '#F9FAFB', cssVar: '--bg-page', appliesTo: ['page'] },
  { id: 'bg-card', label: '卡片背景', type: 'color', group: 'background', defaultValue: '#FFFFFF', cssVar: '--bg-card', appliesTo: ['card', 'panel'] },
  { id: 'bg-card-hover', label: '卡片悬停背景', type: 'color', group: 'background', defaultValue: '#F9FAFB', cssVar: '--bg-card-hover', appliesTo: ['card'] },
  { id: 'bg-input', label: '输入框背景', type: 'color', group: 'background', defaultValue: '#FFFFFF', cssVar: '--bg-input', appliesTo: ['input', 'textarea'] },
  { id: 'bg-navbar', label: '导航栏背景', type: 'color', group: 'background', defaultValue: '#FFFFFF', cssVar: '--bg-navbar', appliesTo: ['navbar', 'header'] },
  { id: 'bg-sidebar', label: '侧边栏背景', type: 'color', group: 'background', defaultValue: '#FFFFFF', cssVar: '--bg-sidebar', appliesTo: ['sidebar'] },
  { id: 'bg-modal', label: '弹窗背景', type: 'color', group: 'background', defaultValue: '#FFFFFF', cssVar: '--bg-modal', appliesTo: ['modal', 'dialog'] },
  { id: 'bg-tooltip', label: '提示框背景', type: 'color', group: 'background', defaultValue: '#1F2937', cssVar: '--bg-tooltip', appliesTo: ['tooltip'] },
  { id: 'bg-gradient-start', label: '渐变起始色', type: 'color', group: 'background', defaultValue: '#3B82F6', cssVar: '--bg-gradient-start', appliesTo: ['hero', 'banner'] },
  { id: 'bg-gradient-end', label: '渐变结束色', type: 'color', group: 'background', defaultValue: '#8B5CF6', cssVar: '--bg-gradient-end', appliesTo: ['hero', 'banner'] },

  // ==================== 字体系统 (8个) ====================
  { id: 'font-family', label: '主字体', type: 'font-family', group: 'typography', defaultValue: 'system-ui', cssVar: '--font-family', appliesTo: ['text'] },
  { id: 'font-family-heading', label: '标题字体', type: 'font-family', group: 'typography', defaultValue: 'system-ui', cssVar: '--font-family-heading', appliesTo: ['heading'] },
  { id: 'font-family-code', label: '代码字体', type: 'font-family', group: 'typography', defaultValue: 'monospace', cssVar: '--font-family-code', appliesTo: ['code'] },
  { id: 'font-size-base', label: '基础字号', type: 'slider', group: 'typography', defaultValue: 14, min: 12, max: 20, step: 1, unit: 'px', cssVar: '--font-size-base', appliesTo: ['text'] },
  { id: 'font-size-scale', label: '字号缩放比', type: 'select', group: 'typography', defaultValue: 1.25, options: [{ value: 1.2, label: '紧凑(1.2)' }, { value: 1.25, label: '标准(1.25)' }, { value: 1.33, label: '舒适(1.333)' }, { value: 1.5, label: '宽松(1.5)' }], cssVar: '--font-size-scale', appliesTo: ['text'] },
  { id: 'font-weight-normal', label: '常规字重', type: 'font-weight', group: 'typography', defaultValue: 400, cssVar: '--font-weight-normal', appliesTo: ['text'] },
  { id: 'font-weight-medium', label: '中等字重', type: 'font-weight', group: 'typography', defaultValue: 500, cssVar: '--font-weight-medium', appliesTo: ['text'] },
  { id: 'font-weight-bold', label: '粗体字重', type: 'font-weight', group: 'typography', defaultValue: 700, cssVar: '--font-weight-bold', appliesTo: ['heading'] },

  // ==================== 间距系统 (6个) ====================
  { id: 'spacing-unit', label: '基础间距', type: 'slider', group: 'spacing', defaultValue: 4, min: 2, max: 8, step: 1, unit: 'px', cssVar: '--spacing-unit', appliesTo: ['layout'] },
  { id: 'spacing-scale', label: '间距缩放', type: 'select', group: 'spacing', defaultValue: 'default', options: [{ value: 'compact', label: '紧凑(0.75x)' }, { value: 'default', label: '默认(1x)' }, { value: 'relaxed', label: '宽松(1.5x)' }], cssVar: '--spacing-scale', appliesTo: ['layout'] },
  { id: 'padding-sm', label: '小内距', type: 'slider', group: 'spacing', defaultValue: 8, min: 4, max: 16, step: 2, unit: 'px', cssVar: '--padding-sm', appliesTo: ['button', 'badge', 'tag'] },
  { id: 'padding-md', label: '中内距', type: 'slider', group: 'spacing', defaultValue: 16, min: 8, max: 32, step: 2, unit: 'px', cssVar: '--padding-md', appliesTo: ['card', 'input', 'modal'] },
  { id: 'padding-lg', label: '大内距', type: 'slider', group: 'spacing', defaultValue: 24, min: 12, max: 48, step: 4, unit: 'px', cssVar: '--padding-lg', appliesTo: ['section', 'page'] },
  { id: 'gap', label: '元素间距', type: 'slider', group: 'spacing', defaultValue: 12, min: 4, max: 24, step: 2, unit: 'px', cssVar: '--gap', appliesTo: ['list', 'grid'] },

  // ==================== 圆角系统 (6个) ====================
  { id: 'radius-none', label: '无圆角', type: 'border-radius', group: 'borders', defaultValue: 0, min: 0, max: 0, unit: 'px', cssVar: '--radius-none', appliesTo: ['square'] },
  { id: 'radius-sm', label: '小圆角', type: 'border-radius', group: 'borders', defaultValue: 4, min: 0, max: 16, step: 2, unit: 'px', cssVar: '--radius-sm', appliesTo: ['button', 'input', 'badge'] },
  { id: 'radius-md', label: '中圆角', type: 'border-radius', group: 'borders', defaultValue: 8, min: 0, max: 24, step: 2, unit: 'px', cssVar: '--radius-md', appliesTo: ['card', 'panel'] },
  { id: 'radius-lg', label: '大圆角', type: 'border-radius', group: 'borders', defaultValue: 16, min: 0, max: 48, step: 2, unit: 'px', cssVar: '--radius-lg', appliesTo: ['modal', 'hero'] },
  { id: 'radius-xl', label: '超大圆角', type: 'border-radius', group: 'borders', defaultValue: 24, min: 0, max: 64, step: 4, unit: 'px', cssVar: '--radius-xl', appliesTo: ['container'] },
  { id: 'radius-full', label: '全圆角', type: 'border-radius', group: 'borders', defaultValue: 9999, cssVar: '--radius-full', appliesTo: ['avatar', 'pill'] },

  // ==================== 边框系统 (5个) ====================
  { id: 'border-width', label: '边框宽度', type: 'slider', group: 'borders', defaultValue: 1, min: 0, max: 4, step: 1, unit: 'px', cssVar: '--border-width', appliesTo: ['card', 'input', 'divider'] },
  { id: 'border-style', label: '边框样式', type: 'border-style', group: 'borders', defaultValue: 'solid', options: [{ value: 'solid', label: '实线' }, { value: 'dashed', label: '虚线' }, { value: 'dotted', label: '点线' }, { value: 'double', label: '双线' }, { value: 'none', label: '无' }], cssVar: '--border-style', appliesTo: ['card', 'input'] },
  { id: 'border-color-focus', label: '聚焦边框色', type: 'color', group: 'borders', defaultValue: '#3B82F6', cssVar: '--border-color-focus', appliesTo: ['input', 'textarea'] },
  { id: 'border-color-error', label: '错误边框色', type: 'color', group: 'borders', defaultValue: '#EF4444', cssVar: '--border-color-error', appliesTo: ['input'] },
  { id: 'divider-style', label: '分割线样式', type: 'select', group: 'borders', defaultValue: 'solid', options: [{ value: 'solid', label: '实线' }, { value: 'dashed', label: '虚线' }, { value: 'dotted', label: '点线' }, { value: 'none', label: '无' }], cssVar: '--divider-style', appliesTo: ['divider'] },

  // ==================== 阴影系统 (5个) ====================
  { id: 'shadow-sm', label: '微阴影', type: 'shadow', group: 'shadows', defaultValue: '0 1px 2px rgba(0,0,0,0.05)', cssVar: '--shadow-sm', appliesTo: ['badge', 'tag'] },
  { id: 'shadow-md', label: '中阴影', type: 'shadow', group: 'shadows', defaultValue: '0 4px 6px rgba(0,0,0,0.07)', cssVar: '--shadow-md', appliesTo: ['card', 'dropdown'] },
  { id: 'shadow-lg', label: '大阴影', type: 'shadow', group: 'shadows', defaultValue: '0 10px 15px rgba(0,0,0,0.1)', cssVar: '--shadow-lg', appliesTo: ['modal', 'popover'] },
  { id: 'shadow-xl', label: '超大阴影', type: 'shadow', group: 'shadows', defaultValue: '0 20px 25px rgba(0,0,0,0.1)', cssVar: '--shadow-xl', appliesTo: ['dialog', 'overlay'] },
  { id: 'shadow-inner', label: '内阴影', type: 'shadow', group: 'shadows', defaultValue: 'inset 0 2px 4px rgba(0,0,0,0.05)', cssVar: '--shadow-inner', appliesTo: ['input'] },

  // ==================== 按钮系统 (10个) ====================
  { id: 'btn-primary-bg', label: '主按钮背景', type: 'color', group: 'buttons', subGroup: 'primary', defaultValue: '#3B82F6', cssVar: '--btn-primary-bg', appliesTo: ['button-primary'] },
  { id: 'btn-primary-text', label: '主按钮文字', type: 'color', group: 'buttons', subGroup: 'primary', defaultValue: '#FFFFFF', cssVar: '--btn-primary-text', appliesTo: ['button-primary'] },
  { id: 'btn-primary-hover-bg', label: '主按钮悬停', type: 'color', group: 'buttons', subGroup: 'primary', defaultValue: '#2563EB', cssVar: '--btn-primary-hover-bg', appliesTo: ['button-primary'] },
  { id: 'btn-primary-radius', label: '主按钮圆角', type: 'border-radius', group: 'buttons', subGroup: 'primary', defaultValue: 8, min: 0, max: 48, step: 2, unit: 'px', cssVar: '--btn-primary-radius', appliesTo: ['button-primary'] },
  { id: 'btn-secondary-bg', label: '次按钮背景', type: 'color', group: 'buttons', subGroup: 'secondary', defaultValue: '#F3F4F6', cssVar: '--btn-secondary-bg', appliesTo: ['button-secondary'] },
  { id: 'btn-secondary-text', label: '次按钮文字', type: 'color', group: 'buttons', subGroup: 'secondary', defaultValue: '#374151', cssVar: '--btn-secondary-text', appliesTo: ['button-secondary'] },
  { id: 'btn-danger-bg', label: '危险按钮背景', type: 'color', group: 'buttons', subGroup: 'danger', defaultValue: '#EF4444', cssVar: '--btn-danger-bg', appliesTo: ['button-danger'] },
  { id: 'btn-height', label: '按钮高度', type: 'slider', group: 'buttons', defaultValue: 40, min: 28, max: 56, step: 4, unit: 'px', cssVar: '--btn-height', appliesTo: ['button'] },
  { id: 'btn-padding-x', label: '按钮水平内距', type: 'slider', group: 'buttons', defaultValue: 16, min: 8, max: 32, step: 4, unit: 'px', cssVar: '--btn-padding-x', appliesTo: ['button'] },
  { id: 'btn-font-weight', label: '按钮字重', type: 'font-weight', group: 'buttons', defaultValue: 600, cssVar: '--btn-font-weight', appliesTo: ['button'] },

  // ==================== 卡片系统 (8个) ====================
  { id: 'card-bg', label: '卡片背景', type: 'color', group: 'cards', defaultValue: '#FFFFFF', cssVar: '--card-bg', appliesTo: ['card'] },
  { id: 'card-border-color', label: '卡片边框色', type: 'color', group: 'cards', defaultValue: '#E5E7EB', cssVar: '--card-border-color', appliesTo: ['card'] },
  { id: 'card-radius', label: '卡片圆角', type: 'border-radius', group: 'cards', defaultValue: 12, min: 0, max: 48, step: 2, unit: 'px', cssVar: '--card-radius', appliesTo: ['card'] },
  { id: 'card-shadow', label: '卡片阴影', type: 'shadow', group: 'cards', defaultValue: '0 1px 3px rgba(0,0,0,0.1)', cssVar: '--card-shadow', appliesTo: ['card'] },
  { id: 'card-padding', label: '卡片内距', type: 'slider', group: 'cards', defaultValue: 16, min: 8, max: 32, step: 4, unit: 'px', cssVar: '--card-padding', appliesTo: ['card'] },
  { id: 'card-hover-effect', label: '悬停效果', type: 'effect', group: 'cards', defaultValue: 'lift', options: EFFECT_OPTIONS('card-hover'), cssVar: '--card-hover-effect', appliesTo: ['card'] },
  { id: 'card-border-width', label: '卡片边框宽度', type: 'slider', group: 'cards', defaultValue: 1, min: 0, max: 4, step: 1, unit: 'px', cssVar: '--card-border-width', appliesTo: ['card'] },
  { id: 'card-bg-image', label: '卡片背景图', type: 'image', group: 'cards', defaultValue: '', cssVar: '--card-bg-image', appliesTo: ['card'], requiresImage: true },

  // ==================== 输入框系统 (6个) ====================
  { id: 'input-bg', label: '输入框背景', type: 'color', group: 'inputs', defaultValue: '#FFFFFF', cssVar: '--input-bg', appliesTo: ['input'] },
  { id: 'input-border-color', label: '输入框边框色', type: 'color', group: 'inputs', defaultValue: '#D1D5DB', cssVar: '--input-border-color', appliesTo: ['input'] },
  { id: 'input-radius', label: '输入框圆角', type: 'border-radius', group: 'inputs', defaultValue: 8, min: 0, max: 24, step: 2, unit: 'px', cssVar: '--input-radius', appliesTo: ['input'] },
  { id: 'input-height', label: '输入框高度', type: 'slider', group: 'inputs', defaultValue: 40, min: 28, max: 56, step: 4, unit: 'px', cssVar: '--input-height', appliesTo: ['input'] },
  { id: 'input-placeholder-color', label: '占位文字色', type: 'color', group: 'inputs', defaultValue: '#9CA3AF', cssVar: '--input-placeholder-color', appliesTo: ['input'] },
  { id: 'input-focus-ring', label: '聚焦环样式', type: 'effect', group: 'inputs', defaultValue: 'ring', options: [{ value: 'none', label: '无' }, { value: 'ring', label: '光环' }, { value: 'glow', label: '发光' }, { value: 'border', label: '边框变色' }], cssVar: '--input-focus-ring', appliesTo: ['input'] },

  // ==================== 导航栏系统 (6个) ====================
  { id: 'nav-bg', label: '导航背景', type: 'color', group: 'navigation', defaultValue: '#FFFFFF', cssVar: '--nav-bg', appliesTo: ['navbar'] },
  { id: 'nav-border-color', label: '导航边框色', type: 'color', group: 'navigation', defaultValue: '#E5E7EB', cssVar: '--nav-border-color', appliesTo: ['navbar'] },
  { id: 'nav-height', label: '导航高度', type: 'slider', group: 'navigation', defaultValue: 48, min: 36, max: 72, step: 4, unit: 'px', cssVar: '--nav-height', appliesTo: ['navbar'] },
  { id: 'nav-active-color', label: '激活项颜色', type: 'color', group: 'navigation', defaultValue: '#3B82F6', cssVar: '--nav-active-color', appliesTo: ['navbar'] },
  { id: 'nav-item-effect', label: '导航项效果', type: 'effect', group: 'navigation', defaultValue: 'underline', options: [{ value: 'none', label: '无' }, { value: 'underline', label: '下划线' }, { value: 'bg-highlight', label: '背景高亮' }, { value: 'scale', label: '缩放' }, { value: 'glow', label: '发光' }], cssVar: '--nav-item-effect', appliesTo: ['navbar'] },
  { id: 'nav-blur', label: '毛玻璃效果', type: 'toggle', group: 'navigation', defaultValue: true, cssVar: '--nav-blur', appliesTo: ['navbar'] },

  // ==================== 弹窗系统 (4个) ====================
  { id: 'modal-bg', label: '弹窗背景', type: 'color', group: 'modals', defaultValue: '#FFFFFF', cssVar: '--modal-bg', appliesTo: ['modal'] },
  { id: 'modal-radius', label: '弹窗圆角', type: 'border-radius', group: 'modals', defaultValue: 16, min: 0, max: 48, step: 4, unit: 'px', cssVar: '--modal-radius', appliesTo: ['modal'] },
  { id: 'modal-shadow', label: '弹窗阴影', type: 'shadow', group: 'modals', defaultValue: '0 20px 25px rgba(0,0,0,0.15)', cssVar: '--modal-shadow', appliesTo: ['modal'] },
  { id: 'modal-enter-anim', label: '弹窗入场动画', type: 'animation', group: 'modals', defaultValue: 'fade-scale', options: ANIMATION_OPTIONS('modal-enter'), cssVar: '--modal-enter-anim', appliesTo: ['modal'] },

  // ==================== 列表系统 (3个) ====================
  { id: 'list-item-bg', label: '列表项背景', type: 'color', group: 'lists', defaultValue: '#FFFFFF', cssVar: '--list-item-bg', appliesTo: ['list'] },
  { id: 'list-item-hover-bg', label: '列表项悬停背景', type: 'color', group: 'lists', defaultValue: '#F9FAFB', cssVar: '--list-item-hover-bg', appliesTo: ['list'] },
  { id: 'list-divider', label: '列表分割线', type: 'select', group: 'lists', defaultValue: 'border', options: [{ value: 'none', label: '无' }, { value: 'border', label: '边框线' }, { value: 'shadow', label: '阴影分割' }, { value: 'spacing', label: '间距分割' }], cssVar: '--list-divider', appliesTo: ['list'] },

  // ==================== 徽章系统 (4个) ====================
  { id: 'badge-radius', label: '徽章圆角', type: 'border-radius', group: 'badges', defaultValue: 9999, min: 0, max: 9999, step: 4, unit: 'px', cssVar: '--badge-radius', appliesTo: ['badge'] },
  { id: 'badge-padding', label: '徽章内距', type: 'slider', group: 'badges', defaultValue: 4, min: 2, max: 12, step: 2, unit: 'px', cssVar: '--badge-padding', appliesTo: ['badge'] },
  { id: 'badge-font-size', label: '徽章字号', type: 'slider', group: 'badges', defaultValue: 11, min: 9, max: 16, step: 1, unit: 'px', cssVar: '--badge-font-size', appliesTo: ['badge'] },
  { id: 'badge-effect', label: '徽章特效', type: 'effect', group: 'badges', defaultValue: 'none', options: EFFECT_OPTIONS('badge'), cssVar: '--badge-effect', appliesTo: ['badge'] },

  // ==================== 头像系统 (4个) ====================
  { id: 'avatar-radius', label: '头像圆角', type: 'border-radius', group: 'avatars', defaultValue: 9999, min: 0, max: 9999, step: 4, unit: 'px', cssVar: '--avatar-radius', appliesTo: ['avatar'] },
  { id: 'avatar-border-width', label: '头像边框宽度', type: 'slider', group: 'avatars', defaultValue: 2, min: 0, max: 6, step: 1, unit: 'px', cssVar: '--avatar-border-width', appliesTo: ['avatar'] },
  { id: 'avatar-border-color', label: '头像边框色', type: 'color', group: 'avatars', defaultValue: '#E5E7EB', cssVar: '--avatar-border-color', appliesTo: ['avatar'] },
  { id: 'avatar-effect', label: '头像特效', type: 'effect', group: 'avatars', defaultValue: 'none', options: EFFECT_OPTIONS('avatar'), cssVar: '--avatar-effect', appliesTo: ['avatar'] },

  // ==================== 论坛背景系统 (8个 - 支持自定义图片) ====================
  { id: 'forum-bg-image', label: '论坛背景图', type: 'image', group: 'background', defaultValue: '', cssVar: '--forum-bg-image', appliesTo: ['background'], requiresImage: true, description: '支持上传自定义图片' },
  { id: 'forum-bg-color', label: '背景底色', type: 'color', group: 'background', defaultValue: '#F9FAFB', cssVar: '--forum-bg-color', appliesTo: ['background'] },
  { id: 'forum-bg-mode', label: '背景模式', type: 'select', group: 'background', defaultValue: 'cover', options: [{ value: 'cover', label: '铺满' }, { value: 'contain', label: '包含' }, { value: 'repeat', label: '平铺' }, { value: 'center', label: '居中' }, { value: 'fixed', label: '固定' }], cssVar: '--forum-bg-mode', appliesTo: ['background'] },
  { id: 'forum-bg-opacity', label: '背景透明度', type: 'slider', group: 'background', defaultValue: 100, min: 0, max: 100, step: 5, unit: '%', cssVar: '--forum-bg-opacity', appliesTo: ['background'] },
  { id: 'forum-bg-blur', label: '背景模糊', type: 'slider', group: 'background', defaultValue: 0, min: 0, max: 20, step: 1, unit: 'px', cssVar: '--forum-bg-blur', appliesTo: ['background'] },
  { id: 'forum-bg-overlay-color', label: '遮罩颜色', type: 'color-alpha', group: 'background', defaultValue: 'rgba(0,0,0,0)', cssVar: '--forum-bg-overlay-color', appliesTo: ['background'] },
  { id: 'forum-bg-overlay-opacity', label: '遮罩透明度', type: 'slider', group: 'background', defaultValue: 0, min: 0, max: 80, step: 5, unit: '%', cssVar: '--forum-bg-overlay-opacity', appliesTo: ['background'] },
  { id: 'forum-bg-darken', label: '暗化程度', type: 'slider', group: 'background', defaultValue: 0, min: 0, max: 60, step: 5, unit: '%', cssVar: '--forum-bg-darken', appliesTo: ['background'] },

  // ==================== 渐变系统 (6个) ====================
  { id: 'gradient-type', label: '渐变类型', type: 'select', group: 'background', defaultValue: 'linear', options: [{ value: 'none', label: '无渐变' }, { value: 'linear', label: '线性渐变' }, { value: 'radial', label: '径向渐变' }, { value: 'conic', label: '锥形渐变' }], cssVar: '--gradient-type', appliesTo: ['background', 'button-primary', 'card'] },
  { id: 'gradient-angle', label: '渐变角度', type: 'slider', group: 'background', defaultValue: 135, min: 0, max: 360, step: 15, unit: 'deg', cssVar: '--gradient-angle', appliesTo: ['background', 'button-primary', 'card'] },
  { id: 'gradient-color-1', label: '渐变色1', type: 'color', group: 'background', defaultValue: '#3B82F6', cssVar: '--gradient-color-1', appliesTo: ['background', 'button-primary', 'card'] },
  { id: 'gradient-color-2', label: '渐变色2', type: 'color', group: 'background', defaultValue: '#8B5CF6', cssVar: '--gradient-color-2', appliesTo: ['background', 'button-primary', 'card'] },
  { id: 'gradient-color-3', label: '渐变色3', type: 'color', group: 'background', defaultValue: '', cssVar: '--gradient-color-3', appliesTo: ['background'] },
  { id: 'gradient-position', label: '渐变位置', type: 'select', group: 'background', defaultValue: 'center', options: [{ value: 'top', label: '顶部' }, { value: 'center', label: '居中' }, { value: 'bottom', label: '底部' }], cssVar: '--gradient-position', appliesTo: ['background'] },
];

// ============================================================================
// 80+ 特效定义
// ============================================================================

function EFFECT_OPTIONS(category: string): { value: string; label: string }[] {
  return [
    { value: 'none', label: '无特效' },
    { value: 'glow', label: '发光' },
    { value: 'pulse', label: '脉冲' },
    { value: 'shake', label: '抖动' },
    { value: 'float', label: '悬浮' },
    { value: 'lift', label: '上浮' },
    { value: 'scale', label: '缩放' },
    { value: 'rotate', label: '旋转' },
    { value: 'bounce', label: '弹跳' },
    { value: 'flip', label: '翻转' },
    { value: 'slide', label: '滑动' },
    { value: 'fade', label: '淡入淡出' },
    { value: 'blur', label: '模糊' },
    { value: 'shimmer', label: '闪光' },
    { value: 'rainbow', label: '彩虹' },
    { value: 'neon', label: '霓虹' },
    { value: 'shadow-pulse', label: '阴影脉冲' },
    { value: 'border-dance', label: '边框舞蹈' },
    { value: 'gradient-shift', label: '渐变流动' },
    { value: 'ripple', label: '涟漪' },
  ];
}

export interface EffectDefinition {
  id: string;
  label: string;
  category: string;
  css: string;
  keyframes?: string;
  description: string;
}

export const THEME_EFFECTS: EffectDefinition[] = [
  // 发光特效系列 (8)
  { id: 'glow-blue', label: '蓝色发光', category: 'glow', css: 'box-shadow: 0 0 10px rgba(59,130,246,0.5), 0 0 20px rgba(59,130,246,0.3)', description: '蓝色柔和发光' },
  { id: 'glow-purple', label: '紫色发光', category: 'glow', css: 'box-shadow: 0 0 10px rgba(139,92,246,0.5), 0 0 20px rgba(139,92,246,0.3)', description: '紫色神秘发光' },
  { id: 'glow-green', label: '绿色发光', category: 'glow', css: 'box-shadow: 0 0 10px rgba(16,185,129,0.5), 0 0 20px rgba(16,185,129,0.3)', description: '绿色清新发光' },
  { id: 'glow-red', label: '红色发光', category: 'glow', css: 'box-shadow: 0 0 10px rgba(239,68,68,0.5), 0 0 20px rgba(239,68,68,0.3)', description: '红色热烈发光' },
  { id: 'glow-gold', label: '金色发光', category: 'glow', css: 'box-shadow: 0 0 10px rgba(245,158,11,0.5), 0 0 20px rgba(245,158,11,0.3)', description: '金色尊贵发光' },
  { id: 'glow-white', label: '白色发光', category: 'glow', css: 'box-shadow: 0 0 10px rgba(255,255,255,0.5), 0 0 20px rgba(255,255,255,0.3)', description: '白色纯净发光' },
  { id: 'glow-rainbow', label: '彩虹发光', category: 'glow', css: 'animation: glowRainbow 3s ease infinite', keyframes: '@keyframes glowRainbow { 0% { box-shadow: 0 0 10px rgba(255,0,0,0.5); } 33% { box-shadow: 0 0 10px rgba(0,255,0,0.5); } 66% { box-shadow: 0 0 10px rgba(0,0,255,0.5); } 100% { box-shadow: 0 0 10px rgba(255,0,0,0.5); } }', description: '彩虹流动发光' },
  { id: 'glow-neon', label: '霓虹发光', category: 'glow', css: 'box-shadow: 0 0 5px rgba(255,0,255,0.8), 0 0 10px rgba(0,255,255,0.6), 0 0 20px rgba(255,0,255,0.4), 0 0 40px rgba(0,255,255,0.2)', description: '霓虹灯光效果' },

  // 脉冲特效系列 (6)
  { id: 'pulse-soft', label: '柔和脉冲', category: 'pulse', css: 'animation: pulseSoft 2s ease infinite', keyframes: '@keyframes pulseSoft { 0%, 100% { opacity: 1; } 50% { opacity: 0.7; } }', description: '柔和呼吸脉冲' },
  { id: 'pulse-scale', label: '缩放脉冲', category: 'pulse', css: 'animation: pulseScale 2s ease infinite', keyframes: '@keyframes pulseScale { 0%, 100% { transform: scale(1); } 50% { transform: scale(1.05); } }', description: '轻微缩放脉冲' },
  { id: 'pulse-shadow', label: '阴影脉冲', category: 'pulse', css: 'animation: pulseShadow 2s ease infinite', keyframes: '@keyframes pulseShadow { 0%, 100% { box-shadow: 0 0 0 0 rgba(59,130,246,0.4); } 50% { box-shadow: 0 0 0 10px rgba(59,130,246,0); } }', description: '阴影扩散脉冲' },
  { id: 'pulse-border', label: '边框脉冲', category: 'pulse', css: 'animation: pulseBorder 2s ease infinite', keyframes: '@keyframes pulseBorder { 0%, 100% { border-color: rgba(59,130,246,0.3); } 50% { border-color: rgba(59,130,246,1); } }', description: '边框颜色脉冲' },
  { id: 'pulse-color', label: '颜色脉冲', category: 'pulse', css: 'animation: pulseColor 3s ease infinite', keyframes: '@keyframes pulseColor { 0%, 100% { background-color: var(--color-primary); } 50% { background-color: var(--color-primary-hover); } }', description: '背景色脉冲' },
  { id: 'pulse-ring', label: '环形脉冲', category: 'pulse', css: 'animation: pulseRing 1.5s ease infinite', keyframes: '@keyframes pulseRing { 0% { box-shadow: 0 0 0 0 rgba(59,130,246,0.4); } 70% { box-shadow: 0 0 0 12px rgba(59,130,246,0); } 100% { box-shadow: 0 0 0 0 rgba(59,130,246,0); } }', description: '环形扩散脉冲' },

  // 悬浮/上浮特效系列 (6)
  { id: 'float-gentle', label: '轻柔悬浮', category: 'float', css: 'animation: floatGentle 3s ease-in-out infinite', keyframes: '@keyframes floatGentle { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-5px); } }', description: '轻柔上下悬浮' },
  { id: 'float-wave', label: '波浪悬浮', category: 'float', css: 'animation: floatWave 4s ease-in-out infinite', keyframes: '@keyframes floatWave { 0%, 100% { transform: translateY(0) rotate(0deg); } 25% { transform: translateY(-3px) rotate(1deg); } 75% { transform: translateY(3px) rotate(-1deg); } }', description: '波浪式悬浮' },
  { id: 'lift-hover', label: '悬停上浮', category: 'float', css: 'transition: transform 0.3s ease, box-shadow 0.3s ease; :hover { transform: translateY(-4px); box-shadow: 0 12px 24px rgba(0,0,0,0.15); }', description: '鼠标悬停上浮' },
  { id: 'lift-shadow', label: '上浮+阴影', category: 'float', css: 'transition: all 0.3s ease; :hover { transform: translateY(-6px); box-shadow: 0 16px 32px rgba(0,0,0,0.12); }', description: '上浮并加深阴影' },
  { id: 'float-3d', label: '3D悬浮', category: 'float', css: 'transition: transform 0.3s ease; transform-style: preserve-3d; :hover { transform: perspective(1000px) rotateX(2deg) rotateY(-2deg) translateY(-4px); }', description: '3D透视悬浮' },
  { id: 'float-elastic', label: '弹性悬浮', category: 'float', css: 'transition: transform 0.5s cubic-bezier(0.68, -0.55, 0.265, 1.55); :hover { transform: translateY(-8px); }', description: '弹性回弹悬浮' },

  // 缩放/旋转特效系列 (6)
  { id: 'scale-up', label: '放大', category: 'scale', css: 'transition: transform 0.2s ease; :hover { transform: scale(1.05); }', description: '悬停放大' },
  { id: 'scale-down', label: '缩小', category: 'scale', css: 'transition: transform 0.2s ease; :active { transform: scale(0.95); }', description: '点击缩小' },
  { id: 'scale-bounce', label: '弹跳缩放', category: 'scale', css: 'transition: transform 0.3s cubic-bezier(0.68, -0.55, 0.265, 1.55); :hover { transform: scale(1.1); }', description: '弹性缩放' },
  { id: 'rotate-hover', label: '悬停旋转', category: 'rotate', css: 'transition: transform 0.3s ease; :hover { transform: rotate(5deg); }', description: '悬停轻微旋转' },
  { id: 'rotate-spin', label: '持续旋转', category: 'rotate', css: 'animation: rotateSpin 8s linear infinite', keyframes: '@keyframes rotateSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }', description: '持续匀速旋转' },
  { id: 'rotate-y', label: 'Y轴旋转', category: 'rotate', css: 'transition: transform 0.6s ease; transform-style: preserve-3d; :hover { transform: rotateY(180deg); }', description: 'Y轴翻转' },

  // 霓虹/赛博特效系列 (8)
  { id: 'neon-border', label: '霓虹边框', category: 'neon', css: 'border: 2px solid #0ff; box-shadow: 0 0 5px #0ff, 0 0 10px #0ff, inset 0 0 5px #0ff', description: '霓虹边框发光' },
  { id: 'neon-text', label: '霓虹文字', category: 'neon', css: 'text-shadow: 0 0 7px #0ff, 0 0 10px #0ff, 0 0 21px #0ff, 0 0 42px #0fa', description: '霓虹文字发光' },
  { id: 'neon-flicker', label: '霓虹闪烁', category: 'neon', css: 'animation: neonFlicker 1.5s ease infinite', keyframes: '@keyframes neonFlicker { 0%, 19%, 21%, 23%, 25%, 54%, 56%, 100% { text-shadow: 0 0 4px #fff, 0 0 11px #fff, 0 0 19px #fff, 0 0 40px #0fa, 0 0 80px #0fa; } 20%, 24%, 55% { text-shadow: none; } }', description: '霓虹灯闪烁效果' },
  { id: 'cyber-grid', label: '赛博网格', category: 'neon', css: 'background-image: linear-gradient(rgba(0,255,255,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(0,255,255,0.1) 1px, transparent 1px); background-size: 20px 20px', description: '赛博朋克网格背景' },
  { id: 'cyber-scanline', label: '扫描线', category: 'neon', css: 'position: relative; :after { content: ""; position: absolute; inset: 0; background: repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(0,0,0,0.03) 2px, rgba(0,0,0,0.03) 4px); pointer-events: none; }', description: 'CRT扫描线效果' },
  { id: 'hologram', label: '全息效果', category: 'neon', css: 'animation: hologram 3s ease infinite; background: linear-gradient(135deg, rgba(0,255,255,0.1), rgba(255,0,255,0.1), rgba(0,255,255,0.1))', keyframes: '@keyframes hologram { 0%, 100% { opacity: 1; } 50% { opacity: 0.8; filter: hue-rotate(30deg); } }', description: '全息投影效果' },
  { id: 'glitch', label: '故障效果', category: 'neon', css: 'animation: glitch 2s ease infinite', keyframes: '@keyframes glitch { 0%, 90%, 100% { transform: none; } 92% { transform: skew(0.5deg); } 94% { transform: skew(-0.5deg); } 96% { transform: skew(1deg); } 98% { transform: skew(-0.5deg); } }', description: '数字故障效果' },
  { id: 'matrix', label: '矩阵效果', category: 'neon', css: 'color: #0f0; text-shadow: 0 0 5px #0f0', description: '黑客帝国矩阵绿' },

  // 渐变/彩虹特效系列 (8)
  { id: 'gradient-flow', label: '渐变流动', category: 'gradient', css: 'background: linear-gradient(270deg, #3B82F6, #8B5CF6, #EC4899, #F59E0B, #3B82F6); background-size: 400% 400%; animation: gradientFlow 8s ease infinite', keyframes: '@keyframes gradientFlow { 0% { background-position: 0% 50%; } 50% { background-position: 100% 50%; } 100% { background-position: 0% 50%; } }', description: '流动渐变背景' },
  { id: 'gradient-aurora', label: '极光渐变', category: 'gradient', css: 'background: linear-gradient(135deg, #667eea 0%, #764ba2 25%, #f093fb 50%, #4facfe 75%, #667eea 100%); background-size: 300% 300%; animation: auroraShift 6s ease infinite', keyframes: '@keyframes auroraShift { 0% { background-position: 0% 0%; } 50% { background-position: 100% 100%; } 100% { background-position: 0% 0%; } }', description: '极光流动渐变' },
  { id: 'rainbow-border', label: '彩虹边框', category: 'gradient', css: 'border: 2px solid transparent; background-clip: padding-box; position: relative; :before { content: ""; position: absolute; inset: -2px; background: linear-gradient(90deg, #ff0000, #ff7700, #ffff00, #00ff00, #0000ff, #8b00ff, #ff0000); border-radius: inherit; z-index: -1; }', description: '彩虹渐变边框' },
  { id: 'gradient-text', label: '渐变文字', category: 'gradient', css: 'background: linear-gradient(90deg, #3B82F6, #8B5CF6); -webkit-background-clip: text; -webkit-text-fill-color: transparent; background-clip: text', description: '渐变色文字' },
  { id: 'gradient-border-rotate', label: '旋转渐变边框', category: 'gradient', css: 'border: 2px solid transparent; background: linear-gradient(var(--bg-card), var(--bg-card)) padding-box, linear-gradient(var(--gradient-angle, 0deg), #3B82F6, #8B5CF6, #EC4899) border-box; animation: gradientRotate 3s linear infinite', keyframes: '@keyframes gradientRotate { to { --gradient-angle: 360deg; } }', description: '旋转渐变边框' },
  { id: 'gradient-mesh', label: '网格渐变', category: 'gradient', css: 'background: radial-gradient(at 40% 20%, #667eea 0px, transparent 50%), radial-gradient(at 80% 0%, #f093fb 0px, transparent 50%), radial-gradient(at 0% 50%, #4facfe 0px, transparent 50%); background-color: var(--bg-page)', description: '多色网格渐变' },
  { id: 'gradient-sunset', label: '日落渐变', category: 'gradient', css: 'background: linear-gradient(135deg, #f5af19 0%, #f12711 50%, #c471ed 100%)', description: '日落暖色渐变' },
  { id: 'gradient-ocean', label: '海洋渐变', category: 'gradient', css: 'background: linear-gradient(135deg, #00c6ff 0%, #0072ff 50%, #7b2ff7 100%)', description: '海洋深蓝渐变' },

  // 玻璃/毛玻璃特效系列 (6)
  { id: 'glass-frost', label: '毛玻璃', category: 'glass', css: 'background: rgba(255,255,255,0.7); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); border: 1px solid rgba(255,255,255,0.3)', description: '磨砂玻璃效果' },
  { id: 'glass-clear', label: '透明玻璃', category: 'glass', css: 'background: rgba(255,255,255,0.15); backdrop-filter: blur(20px); -webkit-backdrop-filter: blur(20px); border: 1px solid rgba(255,255,255,0.2)', description: '透明玻璃效果' },
  { id: 'glass-dark', label: '深色毛玻璃', category: 'glass', css: 'background: rgba(0,0,0,0.5); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); border: 1px solid rgba(255,255,255,0.1)', description: '深色磨砂玻璃' },
  { id: 'glass-color', label: '彩色毛玻璃', category: 'glass', css: 'background: rgba(59,130,246,0.15); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px); border: 1px solid rgba(59,130,246,0.2)', description: '带色彩的毛玻璃' },
  { id: 'glass-noise', label: '噪点玻璃', category: 'glass', css: 'background: rgba(255,255,255,0.6); backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); position: relative; :after { content: ""; position: absolute; inset: 0; background-image: url("data:image/svg+xml,%3Csvg viewBox=\'0 0 200 200\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cfilter id=\'noise\'%3E%3CfeTurbulence type=\'fractalNoise\' baseFrequency=\'0.65\' numOctaves=\'3\' stitchTiles=\'stitch\'/%3E%3C/filter%3E%3Crect width=\'100%25\' height=\'100%25\' filter=\'url(%23noise)\' opacity=\'0.05\'/%3E%3C/svg%3E"); pointer-events: none; border-radius: inherit; }', description: '带噪点的玻璃效果' },
  { id: 'glass-acrylic', label: '亚克力', category: 'glass', css: 'background: rgba(255,255,255,0.75); backdrop-filter: blur(20px) saturate(180%); -webkit-backdrop-filter: blur(20px) saturate(180%); border: 1px solid rgba(255,255,255,0.4)', description: 'Windows风格亚克力' },

  // 阴影特效系列 (6)
  { id: 'shadow-layered', label: '分层阴影', category: 'shadow', css: 'box-shadow: 0 1px 2px rgba(0,0,0,0.07), 0 4px 8px rgba(0,0,0,0.07), 0 16px 32px rgba(0,0,0,0.07)', description: '多层渐变阴影' },
  { id: 'shadow-colored', label: '彩色阴影', category: 'shadow', css: 'box-shadow: 0 4px 14px rgba(59,130,246,0.3)', description: '主题色阴影' },
  { id: 'shadow-long', label: '长阴影', category: 'shadow', css: 'box-shadow: 0 30px 60px -12px rgba(0,0,0,0.25)', description: '长投射阴影' },
  { id: 'shadow-inset', label: '内凹阴影', category: 'shadow', css: 'box-shadow: inset 0 2px 4px rgba(0,0,0,0.06), inset 0 -1px 2px rgba(0,0,0,0.03)', description: '内凹阴影效果' },
  { id: 'shadow-outline', label: '轮廓阴影', category: 'shadow', css: 'box-shadow: 0 0 0 3px rgba(59,130,246,0.3)', description: '轮廓光环阴影' },
  { id: 'shadow-neon', label: '霓虹阴影', category: 'shadow', css: 'box-shadow: 0 0 5px rgba(0,255,255,0.5), 0 0 20px rgba(0,255,255,0.2), 0 5px 15px rgba(0,0,0,0.1)', description: '霓虹灯光阴影' },

  // 涟漪/波动特效系列 (6)
  { id: 'ripple', label: '涟漪', category: 'ripple', css: 'position: relative; overflow: hidden; :after { content: ""; position: absolute; inset: 0; background: radial-gradient(circle, rgba(255,255,255,0.3) 0%, transparent 70%); transform: scale(0); opacity: 0; transition: transform 0.5s, opacity 0.5s; } :active:after { transform: scale(4); opacity: 1; transition: 0s; }', description: '点击涟漪效果' },
  { id: 'wave', label: '波动', category: 'ripple', css: 'animation: wave 2s ease-in-out infinite', keyframes: '@keyframes wave { 0%, 100% { transform: translateY(0); } 25% { transform: translateY(-2px); } 75% { transform: translateY(2px); } }', description: '波浪波动效果' },
  { id: 'ripple-border', label: '涟漪边框', category: 'ripple', css: 'animation: rippleBorder 2s linear infinite', keyframes: '@keyframes rippleBorder { 0% { box-shadow: 0 0 0 0 rgba(59,130,246,0.4); } 100% { box-shadow: 0 0 0 8px rgba(59,130,246,0); } }', description: '边框涟漪扩散' },
  { id: 'breathing', label: '呼吸灯', category: 'ripple', css: 'animation: breathing 3s ease-in-out infinite', keyframes: '@keyframes breathing { 0%, 100% { box-shadow: 0 0 4px rgba(59,130,246,0.3); } 50% { box-shadow: 0 0 16px rgba(59,130,246,0.6); } }', description: '呼吸灯效果' },
  { id: 'heartbeat', label: '心跳', category: 'ripple', css: 'animation: heartbeat 1.5s ease infinite', keyframes: '@keyframes heartbeat { 0%, 100% { transform: scale(1); } 14% { transform: scale(1.1); } 28% { transform: scale(1); } 42% { transform: scale(1.1); } 70% { transform: scale(1); } }', description: '心跳效果' },
  { id: 'vibrate', label: '震动', category: 'ripple', css: 'animation: vibrate 0.3s linear infinite', keyframes: '@keyframes vibrate { 0% { transform: translate(0); } 25% { transform: translate(1px, -1px); } 50% { transform: translate(-1px, 1px); } 75% { transform: translate(1px, 1px); } 100% { transform: translate(-1px, -1px); } }', description: '微震动效果' },

  // 闪光/粒子特效系列 (6)
  { id: 'shimmer', label: '闪光', category: 'shimmer', css: 'position: relative; overflow: hidden; :after { content: ""; position: absolute; top: 0; left: -100%; width: 100%; height: 100%; background: linear-gradient(90deg, transparent, rgba(255,255,255,0.3), transparent); animation: shimmer 2s infinite; }', keyframes: '@keyframes shimmer { to { left: 100%; } }', description: '横向闪光效果' },
  { id: 'sparkle', label: '星光', category: 'shimmer', css: 'animation: sparkle 1.5s ease infinite', keyframes: '@keyframes sparkle { 0%, 100% { opacity: 1; filter: brightness(1); } 50% { opacity: 0.8; filter: brightness(1.3); } }', description: '星光闪烁效果' },
  { id: 'twinkle', label: '闪烁', category: 'shimmer', css: 'animation: twinkle 2s ease-in-out infinite', keyframes: '@keyframes twinkle { 0%, 100% { opacity: 1; } 50% { opacity: 0.3; } }', description: '星星闪烁效果' },
  { id: 'spotlight', label: '聚光灯', category: 'shimmer', css: 'position: relative; overflow: hidden; :before { content: ""; position: absolute; top: -50%; left: -50%; width: 200%; height: 200%; background: radial-gradient(circle, rgba(255,255,255,0.15) 0%, transparent 50%); animation: spotlight 4s ease infinite; }', keyframes: '@keyframes spotlight { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }', description: '旋转聚光灯效果' },
  { id: 'laser', label: '激光', category: 'shimmer', css: 'position: relative; overflow: hidden; :after { content: ""; position: absolute; top: 0; left: -100%; width: 50%; height: 2px; background: linear-gradient(90deg, transparent, #0ff, transparent); animation: laserSweep 3s ease infinite; }', keyframes: '@keyframes laserSweep { 0% { left: -50%; top: 0; } 50% { left: 100%; top: 50%; } 100% { left: -50%; top: 100%; } }', description: '激光扫描效果' },
  { id: 'diamond-shine', label: '钻石闪光', category: 'shimmer', css: 'animation: diamondShine 3s ease infinite', keyframes: '@keyframes diamondShine { 0%, 100% { filter: brightness(1) saturate(1); } 50% { filter: brightness(1.2) saturate(1.2); } }', description: '钻石光泽效果' },

  // 边框特效系列 (8)
  { id: 'border-dash-dance', label: '虚线舞蹈', category: 'border', css: 'border: 2px dashed; animation: dashDance 1s linear infinite', keyframes: '@keyframes dashDance { to { stroke-dashoffset: -20; } }', description: '虚线流动效果' },
  { id: 'border-gradient', label: '渐变边框', category: 'border', css: 'border: 2px solid transparent; background: linear-gradient(var(--bg-card), var(--bg-card)) padding-box, linear-gradient(135deg, #3B82F6, #8B5CF6) border-box', description: '渐变色边框' },
  { id: 'border-glow', label: '发光边框', category: 'border', css: 'border: 2px solid rgba(59,130,246,0.5); box-shadow: 0 0 8px rgba(59,130,246,0.3), inset 0 0 8px rgba(59,130,246,0.1)', description: '发光边框效果' },
  { id: 'border-double', label: '双边框', category: 'border', css: 'border: 3px double #3B82F6', description: '经典双边框' },
  { id: 'border-dotted', label: '点阵边框', category: 'border', css: 'border: 2px dotted #3B82F6', description: '点阵式边框' },
  { id: 'border-animated', label: '动画边框', category: 'border', css: 'border: 2px solid transparent; border-image: linear-gradient(var(--gradient-angle, 0deg), #3B82F6, #EC4899) 1; animation: borderRotate 3s linear infinite', keyframes: '@keyframes borderRotate { to { --gradient-angle: 360deg; } }', description: '旋转渐变边框' },
  { id: 'border-neon', label: '霓虹边框', category: 'border', css: 'border: 1px solid #0ff; box-shadow: 0 0 5px #0ff inset, 0 0 5px #0ff', description: '霓虹灯边框' },
  { id: 'border-gold', label: '金色边框', category: 'border', css: 'border: 2px solid #D4AF37; box-shadow: 0 0 8px rgba(212,175,55,0.3)', description: '金色奢华边框' },

  // 背景特效系列 (6)
  { id: 'bg-stars', label: '星空背景', category: 'background', css: 'background-color: #0a0a2e; background-image: radial-gradient(2px 2px at 20px 30px, #eee, rgba(0,0,0,0)), radial-gradient(2px 2px at 40px 70px, #fff, rgba(0,0,0,0)), radial-gradient(1px 1px at 90px 40px, #fff, rgba(0,0,0,0)); background-size: 200px 200px', description: '星空背景效果' },
  { id: 'bg-noise', label: '噪点背景', category: 'background', css: 'position: relative; :after { content: ""; position: absolute; inset: 0; opacity: 0.03; background-image: url("data:image/svg+xml,%3Csvg viewBox=\'0 0 256 256\' xmlns=\'http://www.w3.org/2000/svg\'%3E%3Cfilter id=\'noise\'%3E%3CfeTurbulence type=\'fractalNoise\' baseFrequency=\'0.65\' numOctaves=\'3\'/%3E%3C/filter%3E%3Crect width=\'100%25\' height=\'100%25\' filter=\'url(%23noise)\'/%3E%3C/svg%3E"); pointer-events: none; }', description: '噪点纹理背景' },
  { id: 'bg-pattern-dots', label: '圆点背景', category: 'background', css: 'background-image: radial-gradient(circle, rgba(0,0,0,0.05) 1px, transparent 1px); background-size: 16px 16px', description: '圆点网格背景' },
  { id: 'bg-pattern-grid', label: '网格背景', category: 'background', css: 'background-image: linear-gradient(rgba(0,0,0,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(0,0,0,0.03) 1px, transparent 1px); background-size: 24px 24px', description: '线条网格背景' },
  { id: 'bg-pattern-diagonal', label: '斜线背景', category: 'background', css: 'background-image: repeating-linear-gradient(45deg, transparent, transparent 10px, rgba(0,0,0,0.02) 10px, rgba(0,0,0,0.02) 20px)', description: '斜线纹理背景' },
  { id: 'bg-aurora', label: '极光背景', category: 'background', css: 'background: linear-gradient(135deg, #667eea 0%, #764ba2 50%, #f093fb 100%); background-size: 200% 200%; animation: auroraMove 6s ease infinite', keyframes: '@keyframes auroraMove { 0%, 100% { background-position: 0% 50%; } 50% { background-position: 100% 50%; } }', description: '极光流动背景' },
];

// ============================================================================
// 23+ 动画定义
// ============================================================================

function ANIMATION_OPTIONS(category: string): { value: string; label: string }[] {
  return [
    { value: 'none', label: '无动画' },
    { value: 'fade', label: '淡入' },
    { value: 'fade-up', label: '上滑淡入' },
    { value: 'fade-down', label: '下滑淡入' },
    { value: 'fade-scale', label: '缩放淡入' },
    { value: 'slide-left', label: '左滑入' },
    { value: 'slide-right', label: '右滑入' },
    { value: 'slide-up', label: '上滑入' },
    { value: 'slide-down', label: '下滑入' },
    { value: 'zoom-in', label: '放大' },
    { value: 'zoom-out', label: '缩小' },
    { value: 'bounce', label: '弹跳' },
    { value: 'flip-x', label: 'X轴翻转' },
    { value: 'flip-y', label: 'Y轴翻转' },
    { value: 'rotate', label: '旋转' },
    { value: 'swing', label: '摇摆' },
    { value: 'shake', label: '抖动' },
    { value: 'pulse', label: '脉冲' },
    { value: 'elastic', label: '弹性' },
    { value: 'drop', label: '落下' },
    { value: 'blur-in', label: '模糊进入' },
    { value: 'typewriter', label: '打字机' },
    { value: 'glitch-in', label: '故障进入' },
  ];
}

export interface AnimationDefinition {
  id: string;
  label: string;
  category: string;
  duration: string;
  easing: string;
  css: string;
  keyframes: string;
  description: string;
}

export const THEME_ANIMATIONS: AnimationDefinition[] = [
  // 淡入系列 (4)
  { id: 'fade', label: '淡入', category: 'enter', duration: '300ms', easing: 'ease-out', css: 'animation: fadeIn 300ms ease-out', keyframes: '@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }', description: '简单淡入' },
  { id: 'fade-up', label: '上滑淡入', category: 'enter', duration: '400ms', easing: 'ease-out', css: 'animation: fadeUp 400ms ease-out', keyframes: '@keyframes fadeUp { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }', description: '从下方滑入并淡入' },
  { id: 'fade-down', label: '下滑淡入', category: 'enter', duration: '400ms', easing: 'ease-out', css: 'animation: fadeDown 400ms ease-out', keyframes: '@keyframes fadeDown { from { opacity: 0; transform: translateY(-20px); } to { opacity: 1; transform: translateY(0); } }', description: '从上方滑入并淡入' },
  { id: 'fade-scale', label: '缩放淡入', category: 'enter', duration: '300ms', easing: 'ease-out', css: 'animation: fadeScale 300ms ease-out', keyframes: '@keyframes fadeScale { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }', description: '缩放加淡入' },

  // 滑入系列 (4)
  { id: 'slide-left', label: '左滑入', category: 'enter', duration: '300ms', easing: 'ease-out', css: 'animation: slideLeft 300ms ease-out', keyframes: '@keyframes slideLeft { from { transform: translateX(100%); } to { transform: translateX(0); } }', description: '从右侧滑入' },
  { id: 'slide-right', label: '右滑入', category: 'enter', duration: '300ms', easing: 'ease-out', css: 'animation: slideRight 300ms ease-out', keyframes: '@keyframes slideRight { from { transform: translateX(-100%); } to { transform: translateX(0); } }', description: '从左侧滑入' },
  { id: 'slide-up', label: '上滑入', category: 'enter', duration: '300ms', easing: 'ease-out', css: 'animation: slideUp 300ms ease-out', keyframes: '@keyframes slideUp { from { transform: translateY(100%); } to { transform: translateY(0); } }', description: '从下方滑入' },
  { id: 'slide-down', label: '下滑入', category: 'enter', duration: '300ms', easing: 'ease-out', css: 'animation: slideDown 300ms ease-out', keyframes: '@keyframes slideDown { from { transform: translateY(-100%); } to { transform: translateY(0); } }', description: '从上方滑入' },

  // 缩放系列 (2)
  { id: 'zoom-in', label: '放大进入', category: 'enter', duration: '300ms', easing: 'ease-out', css: 'animation: zoomIn 300ms ease-out', keyframes: '@keyframes zoomIn { from { transform: scale(0); opacity: 0; } to { transform: scale(1); opacity: 1; } }', description: '从中心放大' },
  { id: 'zoom-out', label: '缩小进入', category: 'enter', duration: '300ms', easing: 'ease-out', css: 'animation: zoomOut 300ms ease-out', keyframes: '@keyframes zoomOut { from { transform: scale(1.5); opacity: 0; } to { transform: scale(1); opacity: 1; } }', description: '从大缩小到正常' },

  // 弹跳系列 (2)
  { id: 'bounce', label: '弹跳进入', category: 'enter', duration: '600ms', easing: 'cubic-bezier(0.68, -0.55, 0.265, 1.55)', css: 'animation: bounceIn 600ms cubic-bezier(0.68, -0.55, 0.265, 1.55)', keyframes: '@keyframes bounceIn { 0% { opacity: 0; transform: scale(0.3); } 50% { transform: scale(1.05); } 70% { transform: scale(0.9); } 100% { transform: scale(1); opacity: 1; } }', description: '弹跳式进入' },
  { id: 'elastic', label: '弹性进入', category: 'enter', duration: '800ms', easing: 'ease-out', css: 'animation: elasticIn 800ms ease-out', keyframes: '@keyframes elasticIn { 0% { transform: scale(0); } 55% { transform: scale(1.08); } 70% { transform: scale(0.96); } 85% { transform: scale(1.02); } 100% { transform: scale(1); } }', description: '弹性回弹进入' },

  // 翻转系列 (2)
  { id: 'flip-x', label: 'X轴翻转', category: 'enter', duration: '500ms', easing: 'ease-out', css: 'animation: flipX 500ms ease-out', keyframes: '@keyframes flipX { from { transform: perspective(400px) rotateX(90deg); opacity: 0; } to { transform: perspective(400px) rotateX(0deg); opacity: 1; } }', description: 'X轴翻转进入' },
  { id: 'flip-y', label: 'Y轴翻转', category: 'enter', duration: '500ms', easing: 'ease-out', css: 'animation: flipY 500ms ease-out', keyframes: '@keyframes flipY { from { transform: perspective(400px) rotateY(90deg); opacity: 0; } to { transform: perspective(400px) rotateY(0deg); opacity: 1; } }', description: 'Y轴翻转进入' },

  // 旋转系列 (2)
  { id: 'rotate', label: '旋转进入', category: 'enter', duration: '500ms', easing: 'ease-out', css: 'animation: rotateIn 500ms ease-out', keyframes: '@keyframes rotateIn { from { transform: rotate(-180deg) scale(0); opacity: 0; } to { transform: rotate(0) scale(1); opacity: 1; } }', description: '旋转放大进入' },
  { id: 'swing', label: '摇摆进入', category: 'enter', duration: '500ms', easing: 'ease-out', css: 'animation: swingIn 500ms ease-out', keyframes: '@keyframes swingIn { 20% { transform: rotate3d(0, 0, 1, 15deg); } 40% { transform: rotate3d(0, 0, 1, -10deg); } 60% { transform: rotate3d(0, 0, 1, 5deg); } 80% { transform: rotate3d(0, 0, 1, -5deg); } 100% { transform: rotate3d(0, 0, 1, 0deg); } }', description: '摇摆式进入' },

  // 抖动系列 (2)
  { id: 'shake', label: '抖动进入', category: 'enter', duration: '500ms', easing: 'ease-out', css: 'animation: shakeIn 500ms ease-out', keyframes: '@keyframes shakeIn { 0%, 100% { transform: translateX(0); } 10%, 30%, 50%, 70%, 90% { transform: translateX(-5px); } 20%, 40%, 60%, 80% { transform: translateX(5px); } }', description: '抖动式进入' },
  { id: 'pulse', label: '脉冲进入', category: 'enter', duration: '300ms', easing: 'ease-out', css: 'animation: pulseIn 300ms ease-out', keyframes: '@keyframes pulseIn { from { transform: scale3d(0.8, 0.8, 0.8); opacity: 0; } 50% { transform: scale3d(1.05, 1.05, 1.05); } to { transform: scale3d(1, 1, 1); opacity: 1; } }', description: '脉冲式进入' },

  // 落下 (1)
  { id: 'drop', label: '落下进入', category: 'enter', duration: '500ms', easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)', css: 'animation: dropIn 500ms cubic-bezier(0.34, 1.56, 0.64, 1)', keyframes: '@keyframes dropIn { from { transform: translateY(-300px) scaleY(0.6); opacity: 0; } 60% { transform: translateY(0) scaleY(1.05); } 80% { transform: scaleY(0.95); } 100% { transform: scaleY(1); opacity: 1; } }', description: '从上方落下弹跳' },

  // 模糊 (1)
  { id: 'blur-in', label: '模糊进入', category: 'enter', duration: '400ms', easing: 'ease-out', css: 'animation: blurIn 400ms ease-out', keyframes: '@keyframes blurIn { from { filter: blur(10px); opacity: 0; } to { filter: blur(0); opacity: 1; } }', description: '从模糊到清晰' },

  // 打字机 (1)
  { id: 'typewriter', label: '打字机效果', category: 'enter', duration: '1000ms', easing: 'steps(20)', css: 'animation: typewriter 1s steps(20); overflow: hidden; white-space: nowrap; border-right: 2px solid', keyframes: '@keyframes typewriter { from { width: 0; } to { width: 100%; } }', description: '打字机逐字显示' },

  // 故障进入 (1)
  { id: 'glitch-in', label: '故障进入', category: 'enter', duration: '500ms', easing: 'ease-out', css: 'animation: glitchIn 500ms ease-out', keyframes: '@keyframes glitchIn { 0% { transform: translate(0); } 20% { transform: translate(-3px, 3px); } 40% { transform: translate(-3px, -3px); } 60% { transform: translate(3px, 3px); } 80% { transform: translate(3px, -3px); } 100% { transform: translate(0); } }', description: '故障抖动式进入' },
];

// ============================================================================
// 参数组标签映射
// ============================================================================

export const PARAM_GROUP_LABELS: Record<ParamGroup, string> = {
  colors: '颜色系统',
  background: '背景系统',
  typography: '字体排版',
  spacing: '间距系统',
  borders: '边框/圆角',
  shadows: '阴影系统',
  effects: '特效系统',
  animations: '动画系统',
  buttons: '按钮样式',
  cards: '卡片样式',
  inputs: '输入框样式',
  navigation: '导航栏样式',
  modals: '弹窗样式',
  lists: '列表样式',
  badges: '徽章样式',
  avatars: '头像样式',
};

// ============================================================================
// 预设主题模板
// ============================================================================

export interface ThemePreset {
  id: string;
  name: string;
  description: string;
  rarity: Rarity;
  params: Record<string, unknown>;
  effects: string[];
  animations: string[];
}

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'preset-minimal',
    name: '极简白',
    description: '清爽干净的极简白色主题',
    rarity: 'common',
    params: {
      'color-primary': '#3B82F6', 'bg-page': '#F9FAFB', 'bg-card': '#FFFFFF',
      'radius-md': 12, 'shadow-md': '0 1px 3px rgba(0,0,0,0.1)',
    },
    effects: [],
    animations: ['fade'],
  },
  {
    id: 'preset-dark',
    name: '暗夜模式',
    description: '深色护眼主题',
    rarity: 'common',
    params: {
      'color-primary': '#60A5FA', 'color-text-primary': '#F9FAFB', 'color-text-secondary': '#9CA3AF',
      'bg-page': '#111827', 'bg-card': '#1F2937', 'bg-navbar': '#1F2937',
      'color-border': '#374151', 'shadow-md': '0 1px 3px rgba(0,0,0,0.3)',
    },
    effects: [],
    animations: ['fade'],
  },
  {
    id: 'preset-cyber',
    name: '赛博朋克',
    description: '霓虹灯光+暗色底+故障效果',
    rarity: 'epic',
    params: {
      'color-primary': '#00FFFF', 'color-accent': '#FF00FF',
      'bg-page': '#0A0A2E', 'bg-card': '#12122E', 'bg-navbar': '#0A0A2E',
      'color-text-primary': '#00FFFF', 'color-border': '#00FFFF33',
    },
    effects: ['neon-border', 'cyber-grid', 'glitch'],
    animations: ['glitch-in'],
  },
  {
    id: 'preset-sakura',
    name: '樱花物语',
    description: '粉色樱花主题',
    rarity: 'rare',
    params: {
      'color-primary': '#EC4899', 'color-primary-light': '#FCE7F3',
      'bg-page': '#FFF1F2', 'bg-card': '#FFFFFF',
      'radius-md': 16, 'radius-lg': 24,
    },
    effects: ['float-gentle'],
    animations: ['fade-up'],
  },
  {
    id: 'preset-aurora',
    name: '极光之舞',
    description: '流动极光渐变效果',
    rarity: 'legendary',
    params: {
      'color-primary': '#8B5CF6', 'bg-page': '#0F172A',
      'bg-gradient-start': '#667EEA', 'bg-gradient-end': '#764BA2',
    },
    effects: ['gradient-aurora', 'glow-purple', 'shimmer'],
    animations: ['fade-scale'],
  },
  {
    id: 'preset-retro',
    name: '复古怀旧',
    description: '复古暖色调主题',
    rarity: 'rare',
    params: {
      'color-primary': '#D97706', 'color-accent': '#92400E',
      'bg-page': '#FFFBEB', 'bg-card': '#FEF3C7',
      'color-border': '#D9770633', 'font-family': 'Georgia, serif',
    },
    effects: ['bg-noise', 'shadow-layered'],
    animations: ['fade'],
  },
];

// ============================================================================
// 工具函数
// ============================================================================

/** 获取参数组下的所有参数 */
export function getParamsByGroup(group: ParamGroup): ParamDefinition[] {
  return THEME_PARAMS.filter(p => p.group === group);
}

/** 获取特效分类 */
export function getEffectsByCategory(category: string): EffectDefinition[] {
  return THEME_EFFECTS.filter(e => e.category === category);
}

/** 获取所有特效分类 */
export function getEffectCategories(): string[] {
  return [...new Set(THEME_EFFECTS.map(e => e.category))];
}

/** 生成CSS变量 */
export function generateCSSVars(params: Record<string, unknown>): string {
  const lines: string[] = [];
  for (const param of THEME_PARAMS) {
    const value = params[param.id];
    if (value !== undefined && value !== null && value !== '') {
      if (param.unit && typeof value === 'number') {
        lines.push(`  ${param.cssVar}: ${value}${param.unit};`);
      } else {
        lines.push(`  ${param.cssVar}: ${value};`);
      }
    }
  }
  return `:root {\n${lines.join('\n')}\n}`;
}

/** 生成特效CSS */
export function generateEffectCSS(effectIds: string[]): { css: string; keyframes: string } {
  const effects = THEME_EFFECTS.filter(e => effectIds.includes(e.id));
  const cssList: string[] = [];
  const keyframeList: string[] = [];

  for (const effect of effects) {
    cssList.push(effect.css);
    if (effect.keyframes) {
      keyframeList.push(effect.keyframes);
    }
  }

  return { css: cssList.join('; '), keyframes: keyframeList.join('\n') };
}

/** 生成动画CSS */
export function generateAnimationCSS(animationId: string): { css: string; keyframes: string } {
  const anim = THEME_ANIMATIONS.find(a => a.id === animationId);
  if (!anim) return { css: '', keyframes: '' };
  return { css: anim.css, keyframes: anim.keyframes };
}

/** 根据主题类型获取对应参数 */
export function getParamsByType(type: ThemeType): ParamDefinition[] {
  if (type === 'global') {
    // 全局主题：颜色 + 字体 + 间距 + 边框 + 阴影
    return THEME_PARAMS.filter(p => 
      ['colors', 'typography', 'spacing', 'borders', 'shadows'].includes(p.group)
    );
  }
  if (type === 'background') {
    // 背景主题：背景组参数 + 渐变参数
    return THEME_PARAMS.filter(p => 
      p.group === 'background' || p.appliesTo.includes('background')
    );
  }
  // 其他类型：只显示 appliesTo 包含该类型的参数
  return THEME_PARAMS.filter(p => p.appliesTo.includes(type));
}

/** 根据主题类型获取对应特效 */
export function getEffectsByType(type: ThemeType): EffectDefinition[] {
  if (type === 'global' || type === 'background') return THEME_EFFECTS;
  const effectMap: Record<string, string[]> = {
    button: ['glow', 'pulse', 'scale', 'shimmer', 'neon', 'border', 'ripple'],
    card: ['glow', 'float', 'scale', 'glass', 'shadow', 'shimmer', 'border', 'background'],
    input: ['glow', 'border', 'shadow'],
    navigation: ['glass', 'shimmer', 'background', 'neon'],
    modal: ['glass', 'shadow', 'background'],
    badge: ['glow', 'pulse', 'shimmer', 'neon', 'gradient'],
    avatar: ['glow', 'pulse', 'rotate', 'border', 'shimmer'],
    special: THEME_EFFECTS.map(e => e.category),
    animation: [],
  };
  const allowedCategories = effectMap[type] || [];
  if (allowedCategories.length === 0) return [];
  return THEME_EFFECTS.filter(e => allowedCategories.includes(e.category));
}
