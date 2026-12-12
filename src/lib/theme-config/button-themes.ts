/**
 * 主题配置 - 按钮主题
 * 包含8大类按钮样式：主要按钮、次要按钮、危险按钮、幽灵按钮、圆形按钮、方形按钮、图标按钮、组合按钮组
 */

import { ButtonStyleTheme } from '../theme-system/types';

// ============================================================================
// 1. 主要按钮
// ============================================================================

export const BUTTON_PRIMARY_THEMES: Record<string, ButtonStyleTheme> = {
  // 普通样式
  'btn-primary-default': {
    id: 'btn-primary-default',
    name: '默认主要按钮',
    description: '默认蓝色主要按钮',
    rarity: 'common',
    category: 'style',
    type: 'button',
    subType: 'primary',
    version: '1.0.0',
    price: 3,
    priceTier: 'normal',
    creatorId: 0,
    creatorName: '官方',
    creatorLevel: 'top',
    isOfficial: true,
    tags: ['默认', '蓝色', '主要'],
    createdAt: '2024-01-01T00:00:00Z',
    reviewStatus: 'approved',
    downloads: 25600,
    purchases: 18900,
    rating: 4.5,
    ratingCount: 680,
    previewImages: ['/preview/btn-primary-default.png'],
    metadata: {
      target: 'button-primary',
      config: {
        states: {
          default: 'background: #3B82F6; color: white; border-radius: 8px; padding: 8px 16px;',
          hover: 'background: #2563EB;',
          pressed: 'background: #1D4ED8; transform: scale(0.98);',
          disabled: 'background: #93C5FD; cursor: not-allowed;'
        }
      }
    }
  },
  // 罕见样式
  'btn-primary-gradient': {
    id: 'btn-primary-gradient',
    name: '渐变主要按钮',
    description: '蓝紫渐变主要按钮',
    rarity: 'rare',
    category: 'style',
    type: 'button',
    subType: 'primary',
    version: '1.0.0',
    price: 5,
    priceTier: 'normal',
    creatorId: 0,
    creatorName: '官方',
    creatorLevel: 'top',
    isOfficial: true,
    tags: ['渐变', '蓝紫', '高级'],
    createdAt: '2024-01-01T00:00:00Z',
    reviewStatus: 'approved',
    downloads: 18200,
    purchases: 13800,
    rating: 4.7,
    ratingCount: 520,
    previewImages: ['/preview/btn-primary-gradient.png'],
    metadata: {
      target: 'button-primary',
      config: {
        states: {
          default: 'background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; border-radius: 8px; padding: 8px 16px;',
          hover: 'background: linear-gradient(135deg, #5568d3 0%, #6b4293 100%); box-shadow: 0 4px 12px rgba(102, 126, 234, 0.4);',
          pressed: 'transform: scale(0.98); box-shadow: 0 2px 8px rgba(102, 126, 234, 0.3);',
          disabled: 'background: #C4B5FD; cursor: not-allowed;'
        }
      }
    }
  },
  // 史诗样式
  'btn-primary-glow': {
    id: 'btn-primary-glow',
    name: '发光主要按钮',
    description: '带有发光效果的蓝色按钮',
    rarity: 'epic',
    category: 'style',
    type: 'button',
    subType: 'primary',
    version: '1.0.0',
    price: 8,
    priceTier: 'premium',
    creatorId: 0,
    creatorName: '官方',
    creatorLevel: 'top',
    isOfficial: true,
    tags: ['发光', '炫酷', '高级'],
    createdAt: '2024-01-01T00:00:00Z',
    reviewStatus: 'approved',
    downloads: 12500,
    purchases: 9800,
    rating: 4.8,
    ratingCount: 380,
    previewImages: ['/preview/btn-primary-glow.png'],
    metadata: {
      target: 'button-primary',
      config: {
        states: {
          default: 'background: #3B82F6; color: white; border-radius: 8px; padding: 8px 16px; box-shadow: 0 0 20px rgba(59, 130, 246, 0.5);',
          hover: 'background: #2563EB; box-shadow: 0 0 30px rgba(59, 130, 246, 0.8);',
          pressed: 'background: #1D4ED8; box-shadow: 0 0 15px rgba(59, 130, 246, 0.6); transform: scale(0.98);',
          disabled: 'background: #93C5FD; box-shadow: none; cursor: not-allowed;'
        }
      }
    }
  },
  // 传说样式
  'btn-primary-rainbow': {
    id: 'btn-primary-rainbow',
    name: '彩虹流转按钮',
    description: '动态彩虹渐变按钮',
    rarity: 'legendary',
    category: 'style',
    type: 'button',
    subType: 'primary',
    version: '1.0.0',
    price: 12,
    priceTier: 'legendary',
    creatorId: 0,
    creatorName: '官方',
    creatorLevel: 'top',
    isOfficial: true,
    tags: ['彩虹', '动态', '炫酷'],
    createdAt: '2024-01-01T00:00:00Z',
    reviewStatus: 'approved',
    downloads: 8900,
    purchases: 7200,
    rating: 4.9,
    ratingCount: 280,
    previewImages: ['/preview/btn-primary-rainbow.png'],
    metadata: {
      target: 'button-primary',
      config: {
        states: {
          default: 'background: linear-gradient(90deg, #FF6B6B, #FFE66D, #4ECDC4, #45B7D1, #96CEB4, #FF6B6B); background-size: 300% 300%; animation: rainbowButton 3s ease infinite; color: white; border-radius: 8px; padding: 8px 16px;',
          hover: 'animation-duration: 1.5s; box-shadow: 0 0 20px rgba(255, 107, 107, 0.5);',
          pressed: 'transform: scale(0.98);',
          disabled: 'filter: grayscale(1); cursor: not-allowed;'
        },
        keyframes: '@keyframes rainbowButton { 0% { background-position: 0% 50%; } 50% { background-position: 100% 50%; } 100% { background-position: 0% 50%; } }'
      }
    }
  }
};

// ============================================================================
// 2. 危险按钮
// ============================================================================

export const BUTTON_DANGER_THEMES: Record<string, ButtonStyleTheme> = {
  'btn-danger-default': {
    id: 'btn-danger-default',
    name: '默认危险按钮',
    description: '红色危险操作按钮',
    rarity: 'common',
    category: 'style',
    type: 'button',
    subType: 'danger',
    version: '1.0.0',
    price: 3,
    priceTier: 'normal',
    creatorId: 0,
    creatorName: '官方',
    creatorLevel: 'top',
    isOfficial: true,
    tags: ['危险', '红色', '删除'],
    createdAt: '2024-01-01T00:00:00Z',
    reviewStatus: 'approved',
    downloads: 18900,
    purchases: 14200,
    rating: 4.6,
    ratingCount: 520,
    previewImages: ['/preview/btn-danger-default.png'],
    metadata: {
      target: 'button-danger',
      config: {
        states: {
          default: 'background: #EF4444; color: white; border-radius: 8px; padding: 8px 16px;',
          hover: 'background: #DC2626;',
          pressed: 'background: #B91C1C; transform: scale(0.98);',
          disabled: 'background: #FCA5A5; cursor: not-allowed;'
        }
      }
    }
  }
};

// ============================================================================
// 3. 图标按钮
// ============================================================================

export const BUTTON_ICON_THEMES: Record<string, ButtonStyleTheme> = {
  // 默认图标（静态SVG）
  'btn-icon-default': {
    id: 'btn-icon-default',
    name: '默认图标按钮',
    description: '简约图标按钮',
    rarity: 'common',
    category: 'style',
    type: 'button',
    subType: 'icon',
    version: '1.0.0',
    price: 3,
    priceTier: 'normal',
    creatorId: 0,
    creatorName: '官方',
    creatorLevel: 'top',
    isOfficial: true,
    tags: ['图标', '简约'],
    createdAt: '2024-01-01T00:00:00Z',
    reviewStatus: 'approved',
    downloads: 32500,
    purchases: 24800,
    rating: 4.5,
    ratingCount: 890,
    previewImages: ['/preview/btn-icon-default.png'],
    metadata: {
      target: 'button-icon',
      config: {
        states: {
          default: 'background: transparent; color: #6B7280; border-radius: 8px; padding: 8px;',
          hover: 'background: #F3F4F6; color: #111827;',
          pressed: 'background: #E5E7EB; transform: scale(0.95);',
          disabled: 'color: #9CA3AF; cursor: not-allowed;'
        }
      }
    }
  },
  // 动态GIF图标
  'btn-icon-animated': {
    id: 'btn-icon-animated',
    name: '动画图标按钮',
    description: '悬停显示GIF动画的图标按钮',
    rarity: 'rare',
    category: 'style',
    type: 'button',
    subType: 'icon',
    version: '1.0.0',
    price: 5,
    priceTier: 'normal',
    creatorId: 0,
    creatorName: '官方',
    creatorLevel: 'top',
    isOfficial: true,
    tags: ['动画', 'GIF', '炫酷'],
    createdAt: '2024-01-01T00:00:00Z',
    reviewStatus: 'approved',
    downloads: 22600,
    purchases: 18200,
    rating: 4.7,
    ratingCount: 620,
    previewImages: ['/preview/btn-icon-animated.png'],
    metadata: {
      target: 'button-icon',
      config: {
        states: {
          default: 'background: transparent; color: #6B7280; border-radius: 50%; padding: 8px;',
          hover: 'background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; transform: rotate(360deg); transition: all 0.5s ease;',
          pressed: 'transform: rotate(360deg) scale(0.95);',
          disabled: 'color: #9CA3AF; cursor: not-allowed;'
        }
      }
    }
  }
};

// ============================================================================
// 4. 主题按钮组合包
// ============================================================================

export const BUTTON_THEME_BUNDLES: Record<string, any> = {
  'btn-bundle-basic': {
    id: 'btn-bundle-basic',
    name: '基础按钮组合包',
    description: '包含主要按钮、次要按钮、危险按钮',
    rarity: 'common',
    category: 'style',
    type: 'button',
    subType: 'group',
    version: '1.0.0',
    price: 8,
    priceTier: 'normal',
    creatorId: 0,
    creatorName: '官方',
    creatorLevel: 'top',
    isOfficial: true,
    tags: ['组合', '基础', '全套'],
    createdAt: '2024-01-01T00:00:00Z',
    reviewStatus: 'approved',
    downloads: 15600,
    purchases: 12800,
    rating: 4.6,
    ratingCount: 480,
    previewImages: ['/preview/btn-bundle-basic.png'],
    metadata: {
      target: 'button-group',
      config: {
        spacing: 'gap: 8px;',
        divider: 'border-right: 1px solid #E5E7EB;',
        overallBorder: 'border: 1px solid #E5E7EB; border-radius: 8px; overflow: hidden;'
      }
    }
  }
};

// 导出所有按钮主题
export const ALL_BUTTON_THEMES = [
  ...Object.values(BUTTON_PRIMARY_THEMES),
  ...Object.values(BUTTON_DANGER_THEMES),
  ...Object.values(BUTTON_ICON_THEMES),
  ...Object.values(BUTTON_THEME_BUNDLES)
];
