/**
 * 主题商店配置
 */

export type ThemeRarity = 'common' | 'rare' | 'epic' | 'legendary';
export type FontSizeRarity = 'default' | 'common' | 'rare' | 'epic' | 'legendary';

export interface Theme {
  id: string;
  name: string;
  rarity: ThemeRarity;
  price: number; // 🔥币价格
  type: 'solid' | 'gradient' | 'animated';
  colors: string[];
  css: string;
  description: string;
  keyframes?: string; // 动画关键帧（仅用于 animated 类型）
}

export interface FontSize {
  id: string;
  name: string;
  rarity: FontSizeRarity;
  price: number; // 🔥币价格
  size: string; // CSS font-size 值
  description: string;
}

export interface PostSkin {
  id: string;
  name: string;
  rarity: ThemeRarity;
  price: number; // 🔥币价格
  type: 'solid' | 'gradient' | 'animated';
  appliesTo: 'list' | 'detail' | 'both'; // 应用到列表、详情或两者
  colors: string[];
  css: string; // CSS 样式
  description: string;
  keyframes?: string; // 动画关键帧（仅用于 animated 类型）
}

export const THEMES: Record<string, Theme> = {
  // 普通主题（单颜色）- 5🔥币
  'theme-common-1': {
    id: 'theme-common-1',
    name: '纯白简约',
    rarity: 'common',
    price: 5,
    type: 'solid',
    colors: ['#FFFFFF'],
    css: 'background-color: #FFFFFF',
    description: '简约纯白，清爽舒适'
  },
  'theme-common-2': {
    id: 'theme-common-2',
    name: '天空蓝',
    rarity: 'common',
    price: 5,
    type: 'solid',
    colors: ['#87CEEB'],
    css: 'background-color: #87CEEB',
    description: '天空蓝，清新自然'
  },
  'theme-common-3': {
    id: 'theme-common-3',
    name: '薄荷绿',
    rarity: 'common',
    price: 5,
    type: 'solid',
    colors: ['#98FB98'],
    css: 'background-color: #98FB98',
    description: '薄荷绿，清凉舒适'
  },
  'theme-common-4': {
    id: 'theme-common-4',
    name: '淡紫色',
    rarity: 'common',
    price: 5,
    type: 'solid',
    colors: ['#DDA0DD'],
    css: 'background-color: #DDA0DD',
    description: '淡紫色，优雅柔和'
  },

  // 罕见主题（好看的单颜色）- 8🔥币
  'theme-rare-1': {
    id: 'theme-rare-1',
    name: '樱花粉',
    rarity: 'rare',
    price: 8,
    type: 'solid',
    colors: ['#FFB6C1'],
    css: 'background-color: #FFB6C1',
    description: '樱花粉，浪漫甜美'
  },
  'theme-rare-2': {
    id: 'theme-rare-2',
    name: '海洋蓝',
    rarity: 'rare',
    price: 8,
    type: 'solid',
    colors: ['#40E0D0'],
    css: 'background-color: #40E0D0',
    description: '海洋蓝，深邃宁静'
  },
  'theme-rare-3': {
    id: 'theme-rare-3',
    name: '琥珀黄',
    rarity: 'rare',
    price: 8,
    type: 'solid',
    colors: ['#FFD700'],
    css: 'background-color: #FFD700',
    description: '琥珀黄，温暖明亮'
  },
  'theme-rare-4': {
    id: 'theme-rare-4',
    name: '薰衣草',
    rarity: 'rare',
    price: 8,
    type: 'solid',
    colors: ['#E6E6FA'],
    css: 'background-color: #E6E6FA',
    description: '薰衣草，宁静舒缓'
  },

  // 史诗主题（渐变色）- 12🔥币
  'theme-epic-1': {
    id: 'theme-epic-1',
    name: '日落黄昏',
    rarity: 'epic',
    price: 12,
    type: 'gradient',
    colors: ['#FF6B6B', '#FFE66D'],
    css: 'background: linear-gradient(135deg, #FF6B6B 0%, #FFE66D 100%)',
    description: '日落黄昏，温暖浪漫'
  },
  'theme-epic-2': {
    id: 'theme-epic-2',
    name: '海洋之心',
    rarity: 'epic',
    price: 12,
    type: 'gradient',
    colors: ['#667eea', '#764ba2'],
    css: 'background: linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
    description: '海洋之心，神秘深邃'
  },
  'theme-epic-3': {
    id: 'theme-epic-3',
    name: '森林晨曦',
    rarity: 'epic',
    price: 12,
    type: 'gradient',
    colors: ['#56ab2f', '#a8e063'],
    css: 'background: linear-gradient(135deg, #56ab2f 0%, #a8e063 100%)',
    description: '森林晨曦，生机勃勃'
  },
  'theme-epic-4': {
    id: 'theme-epic-4',
    name: '极光之舞',
    rarity: 'epic',
    price: 12,
    type: 'gradient',
    colors: ['#00c6ff', '#0072ff'],
    css: 'background: linear-gradient(135deg, #00c6ff 0%, #0072ff 100%)',
    description: '极光之舞，梦幻绚丽'
  },

  // 传说主题（循环渐变）- 18🔥币
  'theme-legendary-1': {
    id: 'theme-legendary-1',
    name: '彩虹流转',
    rarity: 'legendary',
    price: 18,
    type: 'animated',
    colors: ['#FF6B6B', '#FFE66D', '#4ECDC4', '#45B7D1', '#96CEB4'],
    css: 'background: linear-gradient(90deg, #FF6B6B, #FFE66D, #4ECDC4, #45B7D1, #96CEB4, #FF6B6B); background-size: 300% 300%; animation: rainbowFlow 8s ease infinite',
    description: '彩虹流转，绚丽多彩',
    keyframes: '@keyframes rainbowFlow { 0% { background-position: 0% 50%; } 50% { background-position: 100% 50%; } 100% { background-position: 0% 50%; } }'
  },
  'theme-legendary-2': {
    id: 'theme-legendary-2',
    name: '银河星光',
    rarity: 'legendary',
    price: 18,
    type: 'animated',
    colors: ['#0f0c29', '#302b63', '#24243e'],
    css: 'background: linear-gradient(45deg, #0f0c29, #302b63, #24243e, #0f0c29); background-size: 400% 400%; animation: galaxyFlow 15s ease infinite',
    description: '银河星光，神秘浩瀚',
    keyframes: '@keyframes galaxyFlow { 0% { background-position: 0% 50%; } 50% { background-position: 100% 50%; } 100% { background-position: 0% 50%; } }'
  },
  'theme-legendary-3': {
    id: 'theme-legendary-3',
    name: '火焰余晖',
    rarity: 'legendary',
    price: 18,
    type: 'animated',
    colors: ['#f12711', '#f5af19', '#f12711'],
    css: 'background: linear-gradient(45deg, #f12711, #f5af19, #f12711, #f5af19); background-size: 400% 400%; animation: fireFlow 10s ease infinite',
    description: '火焰余晖，炽热热烈',
    keyframes: '@keyframes fireFlow { 0% { background-position: 0% 50%; } 50% { background-position: 100% 50%; } 100% { background-position: 0% 50%; } }'
  },
  'theme-legendary-4': {
    id: 'theme-legendary-4',
    name: '极地冰原',
    rarity: 'legendary',
    price: 18,
    type: 'animated',
    colors: ['#74ebd5', '#ACB6E5', '#74ebd5'],
    css: 'background: linear-gradient(45deg, #74ebd5, #ACB6E5, #74ebd5, #ACB6E5); background-size: 400% 400%; animation: iceFlow 12s ease infinite',
    description: '极地冰原，纯净冷冽',
    keyframes: '@keyframes iceFlow { 0% { background-position: 0% 50%; } 50% { background-position: 100% 50%; } 100% { background-position: 0% 50%; } }'
  },
  // 新春专属主题（限时活动领取）
  'theme-newyear': {
    id: 'theme-newyear',
    name: '新春佳节',
    rarity: 'legendary',
    price: 0, // 活动免费领取
    type: 'animated',
    colors: ['#D32F2F', '#FFC107', '#FF5722', '#FF9800', '#F44336'],
    css: 'background: linear-gradient(135deg, #D32F2F 0%, #FF5722 25%, #FFC107 50%, #FF9800 75%, #F44336 100%); background-size: 400% 400%; animation: newyearFlow 10s ease infinite',
    description: '新春佳节，年味十足（活动专属）',
    keyframes: '@keyframes newyearFlow { 0% { background-position: 0% 50%; } 25% { background-position: 100% 50%; } 50% { background-position: 50% 100%; } 75% { background-position: 0% 50%; } 100% { background-position: 0% 50%; } }'
  },
};

export const RARITY_CONFIG = {
  common: {
    name: '普通',
    color: '#9CA3AF',
    price: 5
  },
  rare: {
    name: '罕见',
    color: '#60A5FA',
    price: 8
  },
  epic: {
    name: '史诗',
    color: '#A78BFA',
    price: 12
  },
  legendary: {
    name: '传说',
    color: '#F59E0B',
    price: 18
  }
};

export const THEME_LIST = Object.values(THEMES);


// 字体大小配置
export const FONT_SIZES: Record<string, FontSize> = {
  'font-default': {
    id: 'font-default',
    name: '默认',
    rarity: 'default',
    price: 0,
    size: '100%', // 默认字体大小
    description: '系统默认字体大小'
  },
  'font-small': {
    id: 'font-small',
    name: '字体小',
    rarity: 'common',
    price: 8,
    size: '85%', // 小字体
    description: '更小的字体，节省空间'
  },
  'font-medium': {
    id: 'font-medium',
    name: '字体中',
    rarity: 'rare',
    price: 10,
    size: '110%', // 中等字体
    description: '适中的字体大小'
  },
  'font-large': {
    id: 'font-large',
    name: '字体大',
    rarity: 'epic',
    price: 12,
    size: '125%', // 大字体
    description: '更大的字体，易于阅读'
  },
  'font-xlarge': {
    id: 'font-xlarge',
    name: '字体超大',
    rarity: 'legendary',
    price: 18,
    size: '140%', // 超大字体
    description: '超大字体，视力友好'
  },
};

export const FONT_SIZE_RARITY_CONFIG = {
  default: {
    name: '默认',
    color: '#9CA3AF',
    price: 0
  },
  common: {
    name: '普通',
    color: '#9CA3AF',
    price: 8
  },
  rare: {
    name: '罕见',
    color: '#60A5FA',
    price: 10
  },
  epic: {
    name: '史诗',
    color: '#A78BFA',
    price: 12
  },
  legendary: {
    name: '传说',
    color: '#F59E0B',
    price: 18
  }
};

export const FONT_SIZE_LIST = Object.values(FONT_SIZES);


// 帖子皮肤配置
export const POST_SKINS: Record<string, PostSkin> = {
  // 普通皮肤（纯色边框）- 10🔥币
  'post-skin-common-1': {
    id: 'post-skin-common-1',
    name: '简约白',
    rarity: 'common',
    price: 10,
    type: 'solid',
    appliesTo: 'both',
    colors: ['#FFFFFF'],
    css: 'border: 2px solid #E5E7EB; background-color: #FFFFFF',
    description: '简约白色边框，清爽大方'
  },
  'post-skin-common-2': {
    id: 'post-skin-common-2',
    name: '静谧蓝',
    rarity: 'common',
    price: 10,
    type: 'solid',
    appliesTo: 'both',
    colors: ['#3B82F6'],
    css: 'border: 2px solid #3B82F6; background-color: #F8FAFC',
    description: '蓝色边框，宁静舒适'
  },
  'post-skin-common-3': {
    id: 'post-skin-common-3',
    name: '清新绿',
    rarity: 'common',
    price: 10,
    type: 'solid',
    appliesTo: 'both',
    colors: ['#22C55E'],
    css: 'border: 2px solid #22C55E; background-color: #F0FDF4',
    description: '绿色边框，生机勃勃'
  },
  'post-skin-common-4': {
    id: 'post-skin-common-4',
    name: '优雅紫',
    rarity: 'common',
    price: 10,
    type: 'solid',
    appliesTo: 'both',
    colors: ['#A855F7'],
    css: 'border: 2px solid #A855F7; background-color: #FDF4FF',
    description: '紫色边框，优雅神秘'
  },

  // 罕见皮肤（细边框+阴影）- 18🔥币
  'post-skin-rare-1': {
    id: 'post-skin-rare-1',
    name: '樱花粉边',
    rarity: 'rare',
    price: 18,
    type: 'solid',
    appliesTo: 'both',
    colors: ['#FFB6C1'],
    css: 'border: 2px solid #FFB6C1; box-shadow: 0 2px 8px rgba(255,182,193,0.3); background-color: #FFF5F7',
    description: '粉色边框+阴影，浪漫甜美'
  },
  'post-skin-rare-2': {
    id: 'post-skin-rare-2',
    name: '海洋蓝边',
    rarity: 'rare',
    price: 18,
    type: 'solid',
    appliesTo: 'both',
    colors: ['#40E0D0'],
    css: 'border: 2px solid #40E0D0; box-shadow: 0 2px 8px rgba(64,224,208,0.3); background-color: #F0FDFA',
    description: '海洋蓝边框+阴影，深邃宁静'
  },
  'post-skin-rare-3': {
    id: 'post-skin-rare-3',
    name: '琥珀金边',
    rarity: 'rare',
    price: 18,
    type: 'solid',
    appliesTo: 'both',
    colors: ['#FFD700'],
    css: 'border: 2px solid #FFD700; box-shadow: 0 2px 8px rgba(255,215,0,0.3); background-color: #FFFBEB',
    description: '金色边框+阴影，尊贵典雅'
  },
  'post-skin-rare-4': {
    id: 'post-skin-rare-4',
    name: '薰衣草边',
    rarity: 'rare',
    price: 18,
    type: 'solid',
    appliesTo: 'both',
    colors: ['#E6E6FA'],
    css: 'border: 2px solid #9370DB; box-shadow: 0 2px 8px rgba(147,112,219,0.3); background-color: #FAF5FF',
    description: '薰衣草边框+阴影，温柔淡雅'
  },

  // 史诗皮肤（渐变边框）- 26🔥币
  'post-skin-epic-1': {
    id: 'post-skin-epic-1',
    name: '日落流光',
    rarity: 'epic',
    price: 26,
    type: 'gradient',
    appliesTo: 'both',
    colors: ['#FF6B6B', '#FFE66D'],
    css: 'background: linear-gradient(135deg, rgba(255,107,107,0.1), rgba(255,230,109,0.1)); border: 2px solid transparent; background-image: linear-gradient(white, white), linear-gradient(135deg, #FF6B6B, #FFE66D); background-origin: border-box; background-clip: padding-box, border-box; box-shadow: 0 4px 12px rgba(255,107,107,0.25)',
    description: '日落渐变边框，温暖浪漫'
  },
  'post-skin-epic-2': {
    id: 'post-skin-epic-2',
    name: '星河渐变',
    rarity: 'epic',
    price: 26,
    type: 'gradient',
    appliesTo: 'both',
    colors: ['#667eea', '#764ba2'],
    css: 'background: linear-gradient(135deg, rgba(102,126,234,0.1), rgba(118,75,162,0.1)); border: 2px solid transparent; background-image: linear-gradient(white, white), linear-gradient(135deg, #667eea, #764ba2); background-origin: border-box; background-clip: padding-box, border-box; box-shadow: 0 4px 12px rgba(102,126,234,0.25)',
    description: '星河渐变边框，神秘深邃'
  },
  'post-skin-epic-3': {
    id: 'post-skin-epic-3',
    name: '森林清新',
    rarity: 'epic',
    price: 26,
    type: 'gradient',
    appliesTo: 'both',
    colors: ['#56ab2f', '#a8e063'],
    css: 'background: linear-gradient(135deg, rgba(86,171,47,0.1), rgba(168,224,99,0.1)); border: 2px solid transparent; background-image: linear-gradient(white, white), linear-gradient(135deg, #56ab2f, #a8e063); background-origin: border-box; background-clip: padding-box, border-box; box-shadow: 0 4px 12px rgba(86,171,47,0.25)',
    description: '森林渐变边框，清新自然'
  },
  'post-skin-epic-4': {
    id: 'post-skin-epic-4',
    name: '极光梦幻',
    rarity: 'epic',
    price: 26,
    type: 'gradient',
    appliesTo: 'both',
    colors: ['#00c6ff', '#0072ff'],
    css: 'background: linear-gradient(135deg, rgba(0,198,255,0.1), rgba(0,114,255,0.1)); border: 2px solid transparent; background-image: linear-gradient(white, white), linear-gradient(135deg, #00c6ff, #0072ff); background-origin: border-box; background-clip: padding-box, border-box; box-shadow: 0 4px 12px rgba(0,198,255,0.25)',
    description: '极光渐变边框，梦幻绚丽'
  },

  // 传说皮肤（动态边框）- 32🔥币
  'post-skin-legendary-1': {
    id: 'post-skin-legendary-1',
    name: '彩虹流转边',
    rarity: 'legendary',
    price: 32,
    type: 'animated',
    appliesTo: 'both',
    colors: ['#FF6B6B', '#FFE66D', '#4ECDC4', '#45B7D1', '#96CEB4'],
    css: 'background: white; border: 2px solid transparent; background-image: linear-gradient(white, white), linear-gradient(90deg, #FF6B6B, #FFE66D, #4ECDC4, #45B7D1, #96CEB4, #FF6B6B); background-origin: border-box; background-clip: padding-box, border-box; background-size: 300% 300%; animation: rainbowBorder 8s ease infinite; box-shadow: 0 6px 20px rgba(255,107,107,0.3)',
    description: '彩虹动态边框，绚丽多彩',
    keyframes: '@keyframes rainbowBorder { 0% { background-position: 0% 50%; } 50% { background-position: 100% 50%; } 100% { background-position: 0% 50%; } }'
  },
  'post-skin-legendary-2': {
    id: 'post-skin-legendary-2',
    name: '银河星轨边',
    rarity: 'legendary',
    price: 32,
    type: 'animated',
    appliesTo: 'both',
    colors: ['#0f0c29', '#302b63', '#24243e'],
    css: 'background: #0f0c29; border: 2px solid transparent; background-image: linear-gradient(rgba(15,12,41,0.95), rgba(15,12,41,0.95)), linear-gradient(45deg, #0f0c29, #302b63, #24243e, #0f0c29); background-origin: border-box; background-clip: padding-box, border-box; background-size: 400% 400%; animation: galaxyBorder 15s ease infinite; box-shadow: 0 6px 20px rgba(48,43,99,0.5); color: white',
    description: '银河星轨边框，神秘浩瀚',
    keyframes: '@keyframes galaxyBorder { 0% { background-position: 0% 50%; } 50% { background-position: 100% 50%; } 100% { background-position: 0% 50%; } }'
  },
  'post-skin-legendary-3': {
    id: 'post-skin-legendary-3',
    name: '烈焰炽心边',
    rarity: 'legendary',
    price: 32,
    type: 'animated',
    appliesTo: 'both',
    colors: ['#f12711', '#f5af19', '#f12711'],
    css: 'background: white; border: 2px solid transparent; background-image: linear-gradient(white, white), linear-gradient(45deg, #f12711, #f5af19, #f12711, #f5af19); background-origin: border-box; background-clip: padding-box, border-box; background-size: 400% 400%; animation: fireBorder 10s ease infinite; box-shadow: 0 6px 20px rgba(241,39,17,0.4)',
    description: '烈焰动态边框，炽热热烈',
    keyframes: '@keyframes fireBorder { 0% { background-position: 0% 50%; } 50% { background-position: 100% 50%; } 100% { background-position: 0% 50%; } }'
  },
  'post-skin-legendary-4': {
    id: 'post-skin-legendary-4',
    name: '极光流转边',
    rarity: 'legendary',
    price: 32,
    type: 'animated',
    appliesTo: 'both',
    colors: ['#74ebd5', '#ACB6E5', '#74ebd5'],
    css: 'background: white; border: 2px solid transparent; background-image: linear-gradient(white, white), linear-gradient(45deg, #74ebd5, #ACB6E5, #74ebd5, #ACB6E5); background-origin: border-box; background-clip: padding-box, border-box; background-size: 400% 400%; animation: auroraBorder 12s ease infinite; box-shadow: 0 6px 20px rgba(116,235,213,0.4)',
    description: '极光动态边框，纯净冷冽',
    keyframes: '@keyframes auroraBorder { 0% { background-position: 0% 50%; } 50% { background-position: 100% 50%; } 100% { background-position: 0% 50%; } }'
  },
};

export const POST_SKIN_LIST = Object.values(POST_SKINS);

export const POST_SKIN_RARITY_CONFIG = {
  common: {
    name: '普通',
    color: '#9CA3AF',
    price: 10
  },
  rare: {
    name: '罕见',
    color: '#60A5FA',
    price: 18
  },
  epic: {
    name: '史诗',
    color: '#A78BFA',
    price: 26
  },
  legendary: {
    name: '传说',
    color: '#F59E0B',
    price: 32
  }
};
