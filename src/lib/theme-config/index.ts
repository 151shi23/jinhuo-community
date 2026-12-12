/**
 * 主题配置统一导出
 * 提供所有主题配置的集中访问点
 */

// 导出全局主题
export {
  BACKGROUND_THEMES,
  COLOR_SCHEME_THEMES,
  ALL_BACKGROUND_THEMES,
  ALL_COLOR_SCHEME_THEMES
} from './global-themes';

// 导出按钮主题
export {
  BUTTON_PRIMARY_THEMES,
  BUTTON_DANGER_THEMES,
  BUTTON_ICON_THEMES,
  BUTTON_THEME_BUNDLES,
  ALL_BUTTON_THEMES
} from './button-themes';

// 导出图标主题
export {
  ICON_BASIC_THEMES,
  ICON_NAVIGATION_THEMES,
  ICON_MEMBERSHIP_THEMES,
  ALL_ICON_THEMES
} from './icon-themes';

// 稀有度配置
export const RARITY_CONFIG = {
  common: {
    name: '普通',
    color: '#9CA3AF',
    priceRange: [0, 10]
  },
  rare: {
    name: '罕见',
    color: '#60A5FA',
    priceRange: [5, 20]
  },
  epic: {
    name: '史诗',
    color: '#A78BFA',
    priceRange: [10, 50]
  },
  legendary: {
    name: '传说',
    color: '#F59E0B',
    priceRange: [30, 500]
  }
};

// 价格层级配置
export const PRICE_TIER_CONFIG = {
  free: {
    name: '免费',
    minPrice: 0,
    maxPrice: 0,
    color: '#10B981'
  },
  normal: {
    name: '普通',
    minPrice: 1,
    maxPrice: 10,
    color: '#60A5FA'
  },
  premium: {
    name: '优质',
    minPrice: 11,
    maxPrice: 50,
    color: '#A78BFA'
  },
  exclusive: {
    name: '精品',
    minPrice: 51,
    maxPrice: 200,
    color: '#F59E0B'
  },
  legendary: {
    name: '传世',
    minPrice: 201,
    maxPrice: 500,
    color: '#EF4444'
  }
};

// 主题类型配置
export const THEME_TYPE_CONFIG = {
  global: {
    name: '全局主题',
    icon: '🎨',
    description: '应用到整个应用的全局样式'
  },
  navigation: {
    name: '导航栏',
    icon: '🧭',
    description: '顶部、底部、侧边导航栏样式'
  },
  button: {
    name: '按钮',
    icon: '🔘',
    description: '各种按钮组件样式'
  },
  card: {
    name: '卡片',
    icon: '🃏',
    description: '帖子、用户、商品等卡片样式'
  },
  form: {
    name: '表单',
    icon: '📝',
    description: '输入框、下拉框、开关等表单组件'
  },
  icon: {
    name: '图标',
    icon: '🎯',
    description: '应用中的各种图标'
  },
  modal: {
    name: '弹窗',
    icon: '💬',
    description: '模态框、提示框、抽屉等弹窗组件'
  },
  list: {
    name: '列表',
    icon: '📋',
    description: '列表项、无限滚动等列表样式'
  },
  media: {
    name: '媒体',
    icon: '🖼️',
    description: '图片、视频、音频等媒体组件'
  },
  animation: {
    name: '动画',
    icon: '✨',
    description: '页面过渡、按钮动画等动画效果'
  },
  special: {
    name: '特殊',
    icon: '⭐',
    description: '徽章、标签、水印等特殊组件'
  },
  font: {
    name: '字体',
    icon: '🔤',
    description: '标题、正文、按钮等字体样式'
  }
};

// 分类配置
export const CATEGORY_CONFIG = {
  festival: {
    name: '节日限定',
    icon: '🎉',
    description: '春节、中秋等节日专属主题'
  },
  seasonal: {
    name: '季节主题',
    icon: '🌸',
    description: '春夏秋冬季节主题'
  },
  style: {
    name: '风格主题',
    icon: '🎨',
    description: '简约、现代、复古等风格主题'
  },
  custom: {
    name: '用户创作',
    icon: '✏️',
    description: '用户上传的自定义主题'
  },
  official: {
    name: '官方主题',
    icon: '⭐',
    description: '官方出品的优质主题'
  }
};

// 手续费配置
export const COMMISSION_CONFIG = {
  PLATFORM_FEE_PERCENTAGE: 0.3, // 平台手续费30%
  WITHDRAWAL_FEE_PERCENTAGE: 0.05, // 提现手续费5%
  MIN_WITHDRAWAL_AMOUNT: 100 // 最低提现额度
};

// 创作者等级配置
export const CREATOR_LEVEL_CONFIG = {
  beginner: {
    name: '初级创作者',
    requirement: '上传5个主题以上',
    sharePercentage: 0.7, // 70%分成
    upgradeThreshold: 1000
  },
  intermediate: {
    name: '中级创作者',
    requirement: '累计销售额1000🔥币',
    sharePercentage: 0.75, // 75%分成
    upgradeThreshold: 5000
  },
  advanced: {
    name: '高级创作者',
    requirement: '累计销售额5000🔥币',
    sharePercentage: 0.8, // 80%分成
    upgradeThreshold: 20000
  },
  top: {
    name: '顶级创作者',
    requirement: '累计销售额20000🔥币',
    sharePercentage: 0.85, // 85%分成
    upgradeThreshold: Infinity
  }
};

// 试用配置
export const TRIAL_CONFIG = {
  TRIAL_DURATION_MINUTES: 5, // 试用时长5分钟
  FREE_THEMES_TRIAL: false, // 免费主题无需试用
  PAID_THEMES_TRIAL: true // 付费主题支持试用
};

// 上传限制配置
export const UPLOAD_LIMIT_CONFIG = {
  IMAGE_MAX_SIZE_MB: 5, // 图片最大5MB
  GIF_MAX_SIZE_MB: 10, // GIF最大10MB
  SVG_MAX_SIZE_MB: 1, // SVG最大1MB
  CSS_MAX_SIZE_KB: 100, // CSS最大100KB
  PREVIEW_IMAGE_MAX_COUNT: 5, // 预览图最多5张
  TAGS_MAX_COUNT: 10 // 标签最多10个
};

// 主题组合包折扣配置
export const BUNDLE_DISCOUNT_CONFIG = {
  BASIC: 0.8, // 基础组合包8折
  ADVANCED: 0.7, // 进阶组合包7折
  ULTIMATE: 0.6 // 终极组合包6折
};
