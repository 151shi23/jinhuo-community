/**
 * 主题配置 - 全局主题
 * 包含：背景主题、配色方案、字体主题、布局主题
 */

import { BackgroundTheme, ColorSchemeTheme } from '../theme-system/types';

// ============================================================================
// 1. 背景主题
// ============================================================================

export const BACKGROUND_THEMES: Record<string, BackgroundTheme> = {
  // 普通主题（纯色）- 5🔥币
  'bg-common-1': {
    id: 'bg-common-1',
    name: '纯白简约',
    description: '简约纯白，清爽舒适',
    rarity: 'common',
    category: 'style',
    type: 'global',
    subType: 'background',
    version: '1.0.0',
    price: 5,
    priceTier: 'normal',
    creatorId: 0,
    creatorName: '官方',
    creatorLevel: 'top',
    isOfficial: true,
    tags: ['简约', '白色', '舒适'],
    createdAt: '2024-01-01T00:00:00Z',
    reviewStatus: 'approved',
    downloads: 12500,
    purchases: 8900,
    rating: 4.5,
    ratingCount: 320,
    previewImages: ['/preview/bg-common-1.png'],
    metadata: {
      target: 'body',
      style: 'solid',
      colors: ['#FFFFFF'],
      css: 'background-color: #FFFFFF'
    }
  },
  'bg-common-2': {
    id: 'bg-common-2',
    name: '天空蓝',
    description: '天空蓝，清新自然',
    rarity: 'common',
    category: 'style',
    type: 'global',
    subType: 'background',
    version: '1.0.0',
    price: 5,
    priceTier: 'normal',
    creatorId: 0,
    creatorName: '官方',
    creatorLevel: 'top',
    isOfficial: true,
    tags: ['清新', '蓝色', '自然'],
    createdAt: '2024-01-01T00:00:00Z',
    reviewStatus: 'approved',
    downloads: 9800,
    purchases: 7200,
    rating: 4.6,
    ratingCount: 280,
    previewImages: ['/preview/bg-common-2.png'],
    metadata: {
      target: 'body',
      style: 'solid',
      colors: ['#87CEEB'],
      css: 'background-color: #87CEEB'
    }
  },
  'bg-common-3': {
    id: 'bg-common-3',
    name: '薄荷绿',
    description: '薄荷绿，清凉舒适',
    rarity: 'common',
    category: 'style',
    type: 'global',
    subType: 'background',
    version: '1.0.0',
    price: 5,
    priceTier: 'normal',
    creatorId: 0,
    creatorName: '官方',
    creatorLevel: 'top',
    isOfficial: true,
    tags: ['清凉', '绿色', '舒适'],
    createdAt: '2024-01-01T00:00:00Z',
    reviewStatus: 'approved',
    downloads: 8900,
    purchases: 6500,
    rating: 4.4,
    ratingCount: 250,
    previewImages: ['/preview/bg-common-3.png'],
    metadata: {
      target: 'body',
      style: 'solid',
      colors: ['#98FB98'],
      css: 'background-color: #98FB98'
    }
  },

  // 罕见主题（好看的单颜色）- 8🔥币
  'bg-rare-1': {
    id: 'bg-rare-1',
    name: '樱花粉',
    description: '樱花粉，浪漫甜美',
    rarity: 'rare',
    category: 'style',
    type: 'global',
    subType: 'background',
    version: '1.0.0',
    price: 8,
    priceTier: 'normal',
    creatorId: 0,
    creatorName: '官方',
    creatorLevel: 'top',
    isOfficial: true,
    tags: ['浪漫', '粉色', '甜美'],
    createdAt: '2024-01-01T00:00:00Z',
    reviewStatus: 'approved',
    downloads: 15600,
    purchases: 11200,
    rating: 4.8,
    ratingCount: 420,
    previewImages: ['/preview/bg-rare-1.png'],
    metadata: {
      target: 'body',
      style: 'solid',
      colors: ['#FFB6C1'],
      css: 'background-color: #FFB6C1'
    }
  },

  // 史诗主题（渐变色）- 12🔥币
  'bg-epic-1': {
    id: 'bg-epic-1',
    name: '日落黄昏',
    description: '日落黄昏，温暖浪漫',
    rarity: 'epic',
    category: 'style',
    type: 'global',
    subType: 'background',
    version: '1.0.0',
    price: 12,
    priceTier: 'premium',
    creatorId: 0,
    creatorName: '官方',
    creatorLevel: 'top',
    isOfficial: true,
    tags: ['温暖', '浪漫', '渐变'],
    createdAt: '2024-01-01T00:00:00Z',
    reviewStatus: 'approved',
    downloads: 22100,
    purchases: 16800,
    rating: 4.9,
    ratingCount: 580,
    previewImages: ['/preview/bg-epic-1.png'],
    metadata: {
      target: 'body',
      style: 'gradient',
      colors: ['#FF6B6B', '#FFE66D'],
      css: 'background: linear-gradient(135deg, #FF6B6B 0%, #FFE66D 100%)'
    }
  },

  // 传说主题（循环渐变）- 18🔥币
  'bg-legendary-1': {
    id: 'bg-legendary-1',
    name: '彩虹流转',
    description: '彩虹流转，绚丽多彩',
    rarity: 'legendary',
    category: 'style',
    type: 'global',
    subType: 'background',
    version: '1.0.0',
    price: 18,
    priceTier: 'legendary',
    creatorId: 0,
    creatorName: '官方',
    creatorLevel: 'top',
    isOfficial: true,
    tags: ['绚丽', '多彩', '动态'],
    createdAt: '2024-01-01T00:00:00Z',
    reviewStatus: 'approved',
    downloads: 35600,
    purchases: 28900,
    rating: 4.95,
    ratingCount: 890,
    previewImages: ['/preview/bg-legendary-1.png'],
    metadata: {
      target: 'body',
      style: 'animated',
      colors: ['#FF6B6B', '#FFE66D', '#4ECDC4', '#45B7D1', '#96CEB4'],
      css: 'background: linear-gradient(90deg, #FF6B6B, #FFE66D, #4ECDC4, #45B7D1, #96CEB4, #FF6B6B); background-size: 300% 300%; animation: rainbowFlow 8s ease infinite',
      keyframes: '@keyframes rainbowFlow { 0% { background-position: 0% 50%; } 50% { background-position: 100% 50%; } 100% { background-position: 0% 50%; } }'
    }
  },

  // 新春专属主题
  'bg-newyear': {
    id: 'bg-newyear',
    name: '新春佳节',
    description: '新春佳节，年味十足（活动专属）',
    rarity: 'legendary',
    category: 'festival',
    type: 'global',
    subType: 'background',
    version: '1.0.0',
    price: 0,
    priceTier: 'free',
    creatorId: 0,
    creatorName: '官方',
    creatorLevel: 'top',
    isOfficial: true,
    tags: ['春节', '新年', '年味', '红色'],
    createdAt: '2024-01-01T00:00:00Z',
    reviewStatus: 'approved',
    downloads: 58000,
    purchases: 0,
    rating: 5.0,
    ratingCount: 1250,
    previewImages: ['/preview/bg-newyear.png'],
    metadata: {
      target: 'body',
      style: 'animated',
      colors: ['#D32F2F', '#FFC107', '#FF5722', '#FF9800', '#F44336'],
      css: 'background: linear-gradient(135deg, #D32F2F 0%, #FF5722 25%, #FFC107 50%, #FF9800 75%, #F44336 100%); background-size: 400% 400%; animation: newyearFlow 10s ease infinite',
      keyframes: '@keyframes newyearFlow { 0% { background-position: 0% 50%; } 25% { background-position: 100% 50%; } 50% { background-position: 50% 100%; } 75% { background-position: 0% 50%; } 100% { background-position: 0% 50%; } }'
    }
  }
};

// ============================================================================
// 2. 配色方案
// ============================================================================

export const COLOR_SCHEME_THEMES: Record<string, ColorSchemeTheme> = {
  'color-scheme-default': {
    id: 'color-scheme-default',
    name: '默认配色',
    description: '系统默认配色方案',
    rarity: 'common',
    category: 'style',
    type: 'global',
    subType: 'color-scheme',
    version: '1.0.0',
    price: 0,
    priceTier: 'free',
    creatorId: 0,
    creatorName: '官方',
    creatorLevel: 'top',
    isOfficial: true,
    tags: ['默认', '经典'],
    createdAt: '2024-01-01T00:00:00Z',
    reviewStatus: 'approved',
    downloads: 85000,
    purchases: 0,
    rating: 4.7,
    ratingCount: 3200,
    previewImages: ['/preview/color-scheme-default.png'],
    metadata: {
      colors: {
        primary: '#3B82F6',
        secondary: '#8B5CF6',
        accent: '#F59E0B',
        text: '#111827',
        textSecondary: '#6B7280',
        background: '#FFFFFF',
        surface: '#F9FAFB',
        border: '#E5E7EB',
        error: '#EF4444',
        warning: '#F59E0B',
        success: '#10B981'
      }
    }
  },
  'color-scheme-dark': {
    id: 'color-scheme-dark',
    name: '暗色模式',
    description: '护眼暗色配色方案',
    rarity: 'common',
    category: 'style',
    type: 'global',
    subType: 'color-scheme',
    version: '1.0.0',
    price: 0,
    priceTier: 'free',
    creatorId: 0,
    creatorName: '官方',
    creatorLevel: 'top',
    isOfficial: true,
    tags: ['暗色', '护眼'],
    createdAt: '2024-01-01T00:00:00Z',
    reviewStatus: 'approved',
    downloads: 78000,
    purchases: 0,
    rating: 4.8,
    ratingCount: 2890,
    previewImages: ['/preview/color-scheme-dark.png'],
    metadata: {
      colors: {
        primary: '#60A5FA',
        secondary: '#A78BFA',
        accent: '#FBBF24',
        text: '#F9FAFB',
        textSecondary: '#9CA3AF',
        background: '#111827',
        surface: '#1F2937',
        border: '#374151',
        error: '#F87171',
        warning: '#FBBF24',
        success: '#34D399'
      }
    }
  },
  'color-scheme-warm': {
    id: 'color-scheme-warm',
    name: '温暖色调',
    description: '温暖舒适的配色方案',
    rarity: 'rare',
    category: 'style',
    type: 'global',
    subType: 'color-scheme',
    version: '1.0.0',
    price: 8,
    priceTier: 'normal',
    creatorId: 0,
    creatorName: '官方',
    creatorLevel: 'top',
    isOfficial: true,
    tags: ['温暖', '舒适'],
    createdAt: '2024-01-01T00:00:00Z',
    reviewStatus: 'approved',
    downloads: 18900,
    purchases: 14200,
    rating: 4.6,
    ratingCount: 520,
    previewImages: ['/preview/color-scheme-warm.png'],
    metadata: {
      colors: {
        primary: '#F97316',
        secondary: '#EC4899',
        accent: '#FBBF24',
        text: '#292524',
        textSecondary: '#78716C',
        background: '#FFF7ED',
        surface: '#FFEDD5',
        border: '#FED7AA',
        error: '#EF4444',
        warning: '#F59E0B',
        success: '#22C55E'
      }
    }
  }
};

// 导出所有背景主题
export const ALL_BACKGROUND_THEMES = Object.values(BACKGROUND_THEMES);
export const ALL_COLOR_SCHEME_THEMES = Object.values(COLOR_SCHEME_THEMES);
