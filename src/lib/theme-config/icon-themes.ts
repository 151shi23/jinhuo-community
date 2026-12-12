/**
 * 主题配置 - 图标系统
 * 包含8大分类图标：基础图标、导航图标、功能图标、状态图标、会员图标、操作图标、表情图标、品牌图标
 */

import { IconTheme } from '../theme-system/types';

// ============================================================================
// 1. 基础图标
// ============================================================================

export const ICON_BASIC_THEMES: Record<string, IconTheme> = {
  // 返回箭头
  'icon-back': {
    id: 'icon-back',
    name: '返回箭头',
    description: '页面返回箭头图标',
    rarity: 'common',
    category: 'style',
    type: 'icon',
    subType: 'basic',
    iconId: 'back',
    version: '1.0.0',
    price: 2,
    priceTier: 'normal',
    creatorId: 0,
    creatorName: '官方',
    creatorLevel: 'top',
    isOfficial: true,
    tags: ['返回', '箭头', '导航'],
    createdAt: '2024-01-01T00:00:00Z',
    reviewStatus: 'approved',
    downloads: 56800,
    purchases: 42500,
    rating: 4.5,
    ratingCount: 1280,
    previewImages: ['/preview/icon-back.png'],
    metadata: {
      target: 'icon-back',
      svg: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M12 19l-7-7 7-7"/></svg>'
    }
  },
  // 刷新
  'icon-refresh': {
    id: 'icon-refresh',
    name: '刷新图标',
    description: '页面刷新图标',
    rarity: 'common',
    category: 'style',
    type: 'icon',
    subType: 'basic',
    iconId: 'refresh',
    version: '1.0.0',
    price: 2,
    priceTier: 'normal',
    creatorId: 0,
    creatorName: '官方',
    creatorLevel: 'top',
    isOfficial: true,
    tags: ['刷新', '更新'],
    createdAt: '2024-01-01T00:00:00Z',
    reviewStatus: 'approved',
    downloads: 48900,
    purchases: 36800,
    rating: 4.6,
    ratingCount: 1120,
    previewImages: ['/preview/icon-refresh.png'],
    metadata: {
      target: 'icon-refresh',
      svg: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/></svg>',
      gif: '/icons/refresh.gif' // 旋转动画版本
    }
  },
  // 搜索
  'icon-search': {
    id: 'icon-search',
    name: '搜索图标',
    description: '搜索框图标',
    rarity: 'common',
    category: 'style',
    type: 'icon',
    subType: 'basic',
    iconId: 'search',
    version: '1.0.0',
    price: 2,
    priceTier: 'normal',
    creatorId: 0,
    creatorName: '官方',
    creatorLevel: 'top',
    isOfficial: true,
    tags: ['搜索', '查询'],
    createdAt: '2024-01-01T00:00:00Z',
    reviewStatus: 'approved',
    downloads: 68900,
    purchases: 52500,
    rating: 4.7,
    ratingCount: 1520,
    previewImages: ['/preview/icon-search.png'],
    metadata: {
      target: 'icon-search',
      svg: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>'
    }
  },
  // 点赞
  'icon-like': {
    id: 'icon-like',
    name: '点赞图标',
    description: '点赞/喜欢图标',
    rarity: 'common',
    category: 'style',
    type: 'icon',
    subType: 'basic',
    iconId: 'like',
    version: '1.0.0',
    price: 2,
    priceTier: 'normal',
    creatorId: 0,
    creatorName: '官方',
    creatorLevel: 'top',
    isOfficial: true,
    tags: ['点赞', '喜欢'],
    createdAt: '2024-01-01T00:00:00Z',
    reviewStatus: 'approved',
    downloads: 82500,
    purchases: 68900,
    rating: 4.8,
    ratingCount: 1890,
    previewImages: ['/preview/icon-like.png'],
    metadata: {
      target: 'icon-like',
      svg: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>',
      gif: '/icons/like.gif' // 心跳动画版本
    }
  },
  // 收藏
  'icon-favorite': {
    id: 'icon-favorite',
    name: '收藏图标',
    description: '收藏/书签图标',
    rarity: 'common',
    category: 'style',
    type: 'icon',
    subType: 'basic',
    iconId: 'favorite',
    version: '1.0.0',
    price: 2,
    priceTier: 'normal',
    creatorId: 0,
    creatorName: '官方',
    creatorLevel: 'top',
    isOfficial: true,
    tags: ['收藏', '书签'],
    createdAt: '2024-01-01T00:00:00Z',
    reviewStatus: 'approved',
    downloads: 65800,
    purchases: 52500,
    rating: 4.7,
    ratingCount: 1680,
    previewImages: ['/preview/icon-favorite.png'],
    metadata: {
      target: 'icon-favorite',
      svg: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
      gif: '/icons/favorite.gif' // 星星闪烁动画
    }
  }
};

// ============================================================================
// 2. 导航图标
// ============================================================================

export const ICON_NAVIGATION_THEMES: Record<string, IconTheme> = {
  // 首页
  'icon-home': {
    id: 'icon-home',
    name: '首页图标',
    description: '底部导航首页图标',
    rarity: 'common',
    category: 'style',
    type: 'icon',
    subType: 'navigation',
    iconId: 'home',
    version: '1.0.0',
    price: 3,
    priceTier: 'normal',
    creatorId: 0,
    creatorName: '官方',
    creatorLevel: 'top',
    isOfficial: true,
    tags: ['首页', '主页'],
    createdAt: '2024-01-01T00:00:00Z',
    reviewStatus: 'approved',
    downloads: 98500,
    purchases: 82500,
    rating: 4.8,
    ratingCount: 2250,
    previewImages: ['/preview/icon-home.png'],
    metadata: {
      target: 'icon-home',
      svg: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>',
      gif: '/icons/home.gif' // 房子动画
    }
  },
  // 论坛
  'icon-forum': {
    id: 'icon-forum',
    name: '论坛图标',
    description: '底部导航论坛图标',
    rarity: 'common',
    category: 'style',
    type: 'icon',
    subType: 'navigation',
    iconId: 'forum',
    version: '1.0.0',
    price: 3,
    priceTier: 'normal',
    creatorId: 0,
    creatorName: '官方',
    creatorLevel: 'top',
    isOfficial: true,
    tags: ['论坛', '社区'],
    createdAt: '2024-01-01T00:00:00Z',
    reviewStatus: 'approved',
    downloads: 85600,
    purchases: 68900,
    rating: 4.7,
    ratingCount: 1890,
    previewImages: ['/preview/icon-forum.png'],
    metadata: {
      target: 'icon-forum',
      svg: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>'
    }
  },
  // 小说
  'icon-novels': {
    id: 'icon-novels',
    name: '小说图标',
    description: '底部导航小说图标',
    rarity: 'common',
    category: 'style',
    type: 'icon',
    subType: 'navigation',
    iconId: 'novels',
    version: '1.0.0',
    price: 3,
    priceTier: 'normal',
    creatorId: 0,
    creatorName: '官方',
    creatorLevel: 'top',
    isOfficial: true,
    tags: ['小说', '阅读'],
    createdAt: '2024-01-01T00:00:00Z',
    reviewStatus: 'approved',
    downloads: 72500,
    purchases: 58900,
    rating: 4.6,
    ratingCount: 1680,
    previewImages: ['/preview/icon-novels.png'],
    metadata: {
      target: 'icon-novels',
      svg: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
      gif: '/icons/novels.gif' // 书本翻页动画
    }
  },
  // 频道
  'icon-channels': {
    id: 'icon-channels',
    name: '频道图标',
    description: '底部导航频道图标',
    rarity: 'common',
    category: 'style',
    type: 'icon',
    subType: 'navigation',
    iconId: 'channels',
    version: '1.0.0',
    price: 3,
    priceTier: 'normal',
    creatorId: 0,
    creatorName: '官方',
    creatorLevel: 'top',
    isOfficial: true,
    tags: ['频道', '社区'],
    createdAt: '2024-01-01T00:00:00Z',
    reviewStatus: 'approved',
    downloads: 68900,
    purchases: 52500,
    rating: 4.5,
    ratingCount: 1520,
    previewImages: ['/preview/icon-channels.png'],
    metadata: {
      target: 'icon-channels',
      svg: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.33 29 29 0 0 0-.46-5.33z"/><polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02"/></svg>'
    }
  },
  // 消息
  'icon-messages': {
    id: 'icon-messages',
    name: '消息图标',
    description: '底部导航消息图标',
    rarity: 'common',
    category: 'style',
    type: 'icon',
    subType: 'navigation',
    iconId: 'messages',
    version: '1.0.0',
    price: 3,
    priceTier: 'normal',
    creatorId: 0,
    creatorName: '官方',
    creatorLevel: 'top',
    isOfficial: true,
    tags: ['消息', '通知'],
    createdAt: '2024-01-01T00:00:00Z',
    reviewStatus: 'approved',
    downloads: 92500,
    purchases: 78900,
    rating: 4.8,
    ratingCount: 2150,
    previewImages: ['/preview/icon-messages.png'],
    metadata: {
      target: 'icon-messages',
      svg: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>',
      gif: '/icons/messages.gif' // 消息气泡动画
    }
  },
  // 我的
  'icon-profile': {
    id: 'icon-profile',
    name: '我的图标',
    description: '底部导航个人中心图标',
    rarity: 'common',
    category: 'style',
    type: 'icon',
    subType: 'navigation',
    iconId: 'profile',
    version: '1.0.0',
    price: 3,
    priceTier: 'normal',
    creatorId: 0,
    creatorName: '官方',
    creatorLevel: 'top',
    isOfficial: true,
    tags: ['个人', '我的'],
    createdAt: '2024-01-01T00:00:00Z',
    reviewStatus: 'approved',
    downloads: 98500,
    purchases: 82500,
    rating: 4.7,
    ratingCount: 2200,
    previewImages: ['/preview/icon-profile.png'],
    metadata: {
      target: 'icon-profile',
      svg: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>'
    }
  }
};

// ============================================================================
// 3. 会员图标
// ============================================================================

export const ICON_MEMBERSHIP_THEMES: Record<string, IconTheme> = {
  // 普通会员
  'icon-member-normal': {
    id: 'icon-member-normal',
    name: '普通会员图标',
    description: '普通会员等级图标',
    rarity: 'common',
    category: 'style',
    type: 'icon',
    subType: 'membership',
    iconId: 'member-normal',
    version: '1.0.0',
    price: 3,
    priceTier: 'normal',
    creatorId: 0,
    creatorName: '官方',
    creatorLevel: 'top',
    isOfficial: true,
    tags: ['会员', '等级'],
    createdAt: '2024-01-01T00:00:00Z',
    reviewStatus: 'approved',
    downloads: 48900,
    purchases: 36800,
    rating: 4.5,
    ratingCount: 1120,
    previewImages: ['/preview/icon-member-normal.png'],
    metadata: {
      target: 'icon-member-normal',
      svg: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#9CA3AF" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="5"/><path d="M12 13a7 7 0 0 0-7 7h14a7 7 0 0 0-7-7z"/></svg>'
    }
  },
  // 高级会员
  'icon-member-advanced': {
    id: 'icon-member-advanced',
    name: '高级会员图标',
    description: '高级会员等级图标',
    rarity: 'rare',
    category: 'style',
    type: 'icon',
    subType: 'membership',
    iconId: 'member-advanced',
    version: '1.0.0',
    price: 5,
    priceTier: 'normal',
    creatorId: 0,
    creatorName: '官方',
    creatorLevel: 'top',
    isOfficial: true,
    tags: ['会员', '高级'],
    createdAt: '2024-01-01T00:00:00Z',
    reviewStatus: 'approved',
    downloads: 32500,
    purchases: 28900,
    rating: 4.7,
    ratingCount: 890,
    previewImages: ['/preview/icon-member-advanced.png'],
    metadata: {
      target: 'icon-member-advanced',
      svg: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#60A5FA" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/><path d="M12 13v9"/></svg>',
      gif: '/icons/member-advanced.gif' // 星星旋转动画
    }
  },
  // 超级会员
  'icon-member-super': {
    id: 'icon-member-super',
    name: '超级会员图标',
    description: '超级会员等级图标',
    rarity: 'epic',
    category: 'style',
    type: 'icon',
    subType: 'membership',
    iconId: 'member-super',
    version: '1.0.0',
    price: 8,
    priceTier: 'premium',
    creatorId: 0,
    creatorName: '官方',
    creatorLevel: 'top',
    isOfficial: true,
    tags: ['会员', '超级'],
    createdAt: '2024-01-01T00:00:00Z',
    reviewStatus: 'approved',
    downloads: 18900,
    purchases: 16800,
    rating: 4.8,
    ratingCount: 520,
    previewImages: ['/preview/icon-member-super.png'],
    metadata: {
      target: 'icon-member-super',
      svg: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#A78BFA" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/><path d="M12 13v9"/><circle cx="12" cy="8" r="2"/></svg>',
      gif: '/icons/member-super.gif' // 双星旋转动画
    }
  },
  // PRO MAX
  'icon-member-pro-max': {
    id: 'icon-member-pro-max',
    name: 'PRO MAX图标',
    description: 'PRO MAX顶级会员图标',
    rarity: 'legendary',
    category: 'style',
    type: 'icon',
    subType: 'membership',
    iconId: 'member-pro-max',
    version: '1.0.0',
    price: 12,
    priceTier: 'legendary',
    creatorId: 0,
    creatorName: '官方',
    creatorLevel: 'top',
    isOfficial: true,
    tags: ['会员', 'PRO', '顶级'],
    createdAt: '2024-01-01T00:00:00Z',
    reviewStatus: 'approved',
    downloads: 8900,
    purchases: 7200,
    rating: 4.9,
    ratingCount: 280,
    previewImages: ['/preview/icon-member-pro-max.png'],
    metadata: {
      target: 'icon-member-pro-max',
      svg: '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#F59E0B" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/><path d="M12 13v9"/><circle cx="12" cy="8" r="2"/><circle cx="12" cy="8" r="6"/></svg>',
      gif: '/icons/member-pro-max.gif' // 金色光芒动画
    }
  }
};

// 导出所有图标主题
export const ALL_ICON_THEMES = [
  ...Object.values(ICON_BASIC_THEMES),
  ...Object.values(ICON_NAVIGATION_THEMES),
  ...Object.values(ICON_MEMBERSHIP_THEMES)
];
