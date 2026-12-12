/**
 * 主题商店3.0核心类型定义
 * 支持全要素、颗粒化、社区驱动的个性化定制平台
 */

// ============================================================================
// 基础类型
// ============================================================================

export type ThemeType =
  | 'global'          // 全局主题
  | 'navigation'      // 导航栏组件
  | 'button'          // 按钮组件
  | 'card'            // 卡片组件
  | 'form'            // 表单组件
  | 'icon'            // 图标系统
  | 'modal'           // 弹窗组件
  | 'list'            // 列表组件
  | 'media'           // 媒体组件
  | 'animation'       // 动画效果
  | 'special'         // 特殊组件
  | 'font';           // 字体系统

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';
export type Category = 'festival' | 'seasonal' | 'style' | 'custom' | 'official';
export type CreatorLevel = 'beginner' | 'intermediate' | 'advanced' | 'top';

export type PriceTier = 'free' | 'normal' | 'premium' | 'exclusive' | 'legendary';

export type ReviewStatus = 'pending' | 'approved' | 'rejected';

// ============================================================================
// 主题基础接口
// ============================================================================

export interface BaseTheme {
  id: string;
  name: string;
  description: string;
  rarity: Rarity;
  category: Category;
  type: ThemeType;
  version: string;
  price: number;
  priceTier: PriceTier;
  creatorId: number;
  creatorName: string;
  creatorLevel: CreatorLevel;
  isOfficial: boolean;
  tags: string[];
  createdAt: string;
  updatedAt?: string;
  reviewStatus: ReviewStatus;
  rejectionReason?: string;
  // 统计数据
  downloads: number;
  purchases: number;
  rating: number;
  ratingCount: number;
  // 资源
  previewUrl?: string;
  previewImages: string[];
  metadata: ThemeMetadata;
}

export interface ThemeMetadata {
  // 目标元素
  target?: string; // 具体应用到哪个元素，如 'button-primary', 'icon-home' 等
  appliesTo?: string[]; // 应用范围
  // 资源文件
  css?: string;
  svg?: string;
  gif?: string;
  images?: string[];
  // 全局主题特定属性
  style?: string;
  colors?: string[] | Record<string, string>;
  keyframes?: string;
  imageUrl?: string;
  videoUrl?: string;
  // 配置参数
  config?: Record<string, unknown>;
  // 版本信息
  minAppVersion?: string;
  maxAppVersion?: string;
  // 扩展数据
  extends?: {
    [key: string]: unknown;
  };
}

// ============================================================================
// 各类主题具体接口
// ============================================================================

// 2.1 全局主题
export interface GlobalTheme extends BaseTheme {
  type: 'global';
  subType: 'background' | 'color-scheme' | 'font' | 'layout';
}

export interface BackgroundTheme extends GlobalTheme {
  subType: 'background';
  metadata: ThemeMetadata & {
    style: 'solid' | 'gradient' | 'animated' | 'image' | 'video';
    colors: string[];
    css: string;
  };
}

export interface ColorSchemeTheme extends GlobalTheme {
  subType: 'color-scheme';
  metadata: ThemeMetadata & {
    colors: {
      primary: string;
      secondary: string;
      accent: string;
      text: string;
      textSecondary: string;
      background: string;
      surface: string;
      border: string;
      error: string;
      warning: string;
      success: string;
    };
  };
}

// 2.2 导航栏组件
export interface NavigationTheme extends BaseTheme {
  type: 'navigation';
  subType: 'top' | 'bottom' | 'sidebar' | 'breadcrumb' | 'tab';
}

export interface TopNavigationTheme extends NavigationTheme {
  subType: 'top';
  config: {
    background: string;
    logoStyle?: {
      size?: string;
      position?: string;
      animation?: string;
    };
    menuStyle: 'icon-text' | 'icon-only' | 'text-only';
    searchBox?: {
      borderStyle: string;
      borderRadius: string;
      color: string;
    };
    avatarFrame?: string;
  };
}

export interface BottomNavigationTheme extends NavigationTheme {
  subType: 'bottom';
  config: {
    background: string;
    buttonStyles: {
      default: string;
      active: string;
      longPress: string;
    };
    badgeStyles: {
      dot?: string;
      number?: string;
      custom?: string;
    };
    floatingButton?: string;
  };
}

// 2.3 按钮组件
export interface ButtonTheme extends BaseTheme {
  type: 'button';
  subType:
    | 'primary'
    | 'secondary'
    | 'danger'
    | 'ghost'
    | 'circular'
    | 'square'
    | 'icon'
    | 'group';
}

export interface ButtonStyleTheme extends ButtonTheme {
  metadata: ThemeMetadata & {
    config: {
      states: {
        default: string;
        hover: string;
        pressed: string;
        disabled: string;
        loading?: string;
      };
      iconSvg?: string; // SVG静态版本
      iconGif?: string; // GIF动画版本
      keyframes?: string; // 动画关键帧
    };
  };
}

// 2.4 卡片组件
export interface CardTheme extends BaseTheme {
  type: 'card';
  subType: 'post' | 'user' | 'product' | 'novel' | 'channel' | 'activity';
}

export interface PostCardTheme extends CardTheme {
  subType: 'post';
  config: {
    borderStyle: string;
    shadowStyle: string;
    badgeStyle?: string;
    actionButtonsPosition: 'top-right' | 'bottom' | 'both';
  };
}

// 2.5 表单组件
export interface FormTheme extends BaseTheme {
  type: 'form';
  subType: 'input' | 'select' | 'checkbox' | 'radio' | 'switch' | 'slider' | 'upload';
}

export interface InputTheme extends FormTheme {
  subType: 'input';
  config: {
    borderStyle: string;
    placeholderColor: string;
    focusStyle: string;
    errorStyle: string;
    prefixIcon?: string;
    suffixIcon?: string;
  };
}

export interface CheckboxTheme extends FormTheme {
  subType: 'checkbox';
  config: {
    uncheckedIcon?: string; // SVG
    checkedIcon?: string;   // SVG/GIF
    indeterminateIcon?: string; // SVG/GIF
  };
}

// 2.6 图标系统
export interface IconTheme extends BaseTheme {
  type: 'icon';
  subType:
    | 'basic'
    | 'navigation'
    | 'function'
    | 'status'
    | 'membership'
    | 'action'
    | 'emoji'
    | 'brand';
  iconId: string; // 具体图标ID，如 'icon-home', 'icon-search'
  metadata: ThemeMetadata & {
    svg: string;    // SVG静态版本
    gif?: string;   // GIF动态版本
  };
}

export interface BasicIconTheme extends IconTheme {
  subType: 'basic';
  iconId: 'back' | 'refresh' | 'search' | 'close' | 'more' | 'share' | 'favorite' | 'like' | 'comment' | 'download' | 'upload' | 'edit' | 'delete';
}

export interface NavigationIconTheme extends IconTheme {
  subType: 'navigation';
  iconId: 'home' | 'forum' | 'novels' | 'channels' | 'messages' | 'profile';
}

export interface FunctionIconTheme extends IconTheme {
  subType: 'function';
  iconId: 'create-post' | 'create-channel' | 'publish-novel' | 'start-live' | 'send-redpacket';
}

export interface StatusIconTheme extends IconTheme {
  subType: 'status';
  iconId: 'online' | 'offline' | 'busy' | 'invisible' | 'verified-blue' | 'verified-red' | 'verified-yellow' | 'verified-gold';
}

export interface MembershipIconTheme extends IconTheme {
  subType: 'membership';
  iconId: 'member-normal' | 'member-advanced' | 'member-super' | 'member-pro-max';
}

export interface ActionIconTheme extends IconTheme {
  subType: 'action';
  iconId: 'confirm' | 'cancel' | 'warning' | 'error' | 'success' | 'info';
}

export interface EmojiIconTheme extends IconTheme {
  subType: 'emoji';
  iconId: 'love' | 'laugh' | 'surprised' | 'sad' | 'angry' | 'cool';
}

export interface BrandIconTheme extends IconTheme {
  subType: 'brand';
  iconId: 'logo' | 'watermark' | 'badge';
}

// 2.7 弹窗组件
export interface ModalTheme extends BaseTheme {
  type: 'modal';
  subType: 'dialog' | 'alert' | 'confirm' | 'drawer';
}

export interface DrawerTheme extends ModalTheme {
  subType: 'drawer';
  config: {
    direction: 'left' | 'right' | 'top' | 'bottom';
    maskStyle: string;
    borderStyle: string;
  };
}

// 2.8 列表组件
export interface ListTheme extends BaseTheme {
  type: 'list';
  subType: 'item' | 'infinite' | 'virtual';
}

// 2.9 媒体组件
export interface MediaTheme extends BaseTheme {
  type: 'media';
  subType: 'image' | 'video' | 'audio' | 'carousel';
}

// 2.10 动画效果
export interface AnimationTheme extends BaseTheme {
  type: 'animation';
  subType: 'page-transition' | 'button' | 'list' | 'loading' | 'number' | 'text';
  keyframes: string;
  duration: string;
  easing: string;
}

// 2.11 特殊组件
export interface SpecialTheme extends BaseTheme {
  type: 'special';
  subType: 'badge' | 'tag' | 'divider' | 'skeleton' | 'watermark';
}

// 2.12 字体系统
export interface FontTheme extends BaseTheme {
  type: 'font';
  subType: 'heading' | 'body' | 'button' | 'code' | 'special';
  fontFamily?: string;
  fontSize: string;
  lineHeight: string;
  fontWeight: string;
}

// ============================================================================
// 主题应用实例
// ============================================================================

export interface ThemeInstance {
  id: string;
  userId: number;
  themeId: string;
  equippedAt: string;
  expiresAt?: string; // 试用主题的过期时间
  trialEndsAt?: string; // 试用结束时间
  isTrial: boolean;
}

export interface ThemeCombination {
  id: string;
  userId: number;
  name: string;
  description?: string;
  themeIds: string[]; // 组合的主题ID列表
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

// ============================================================================
// 收益相关
// ============================================================================

export interface CreatorStats {
  creatorId: number;
  level: CreatorLevel;
  totalSales: number;
  totalRevenue: number;
  totalDownloads: number;
  themeCount: number;
  availableBalance: number;
  pendingBalance: number;
  withdrawnAmount: number;
  upgradeThreshold: number; // 下一等级需要的销售额
  sharePercentage: number; // 当前分成比例
}

export interface RevenueRecord {
  id: string;
  creatorId: number;
  userId: number;
  themeId: number;
  purchasePrice: number;
  platformFee: number;
  creatorShare: number;
  transactionDate: string;
  status: 'pending' | 'settled' | 'withdrawn';
}

export interface WithdrawalRequest {
  id: string;
  creatorId: number;
  amount: number;
  fee: number;
  netAmount: number;
  status: 'pending' | 'processing' | 'completed' | 'rejected';
  requestedAt: string;
  completedAt?: string;
  rejectionReason?: string;
}

// ============================================================================
// 审核相关
// ============================================================================

export interface ReviewQueue {
  id: string;
  themeId: number;
  themeName: string;
  creatorId: number;
  creatorName: string;
  submittedAt: string;
  priority: 'low' | 'normal' | 'high';
}

export interface ReviewResult {
  id: string;
  reviewQueueId: string;
  reviewerId: number;
  status: ReviewStatus;
  decisionReason?: string;
  reviewedAt: string;
}

// ============================================================================
// 评价相关
// ============================================================================

export interface ThemeReview {
  id: string;
  themeId: number;
  userId: number;
  userName: string;
  rating: number; // 1-5星
  comment?: string;
  images?: string[];
  usageScenario?: string;
  createdAt: string;
  helpfulCount: number;
  creatorReply?: {
    content: string;
    repliedAt: string;
  };
}

// ============================================================================
// 主题组合包
// ============================================================================

export interface ThemeBundle {
  id: string;
  name: string;
  description: string;
  themeIds: string[];
  originalPrice: number;
  discountedPrice: number;
  discountPercent: number;
  category: 'basic' | 'advanced' | 'ultimate';
  startDate?: string;
  endDate?: string;
  isActive: boolean;
}

// ============================================================================
// 预览相关
// ============================================================================

export interface ThemePreview {
  themeId: number;
  previewMode: 'hover' | 'full' | 'live';
  snapshotCount: number;
  currentSnapshot?: number;
}

// ============================================================================
// API 请求/响应类型
// ============================================================================

export interface CreateThemeRequest {
  type: ThemeType;
  subType?: string;
  name: string;
  description: string;
  price: number;
  tags: string[];
  target?: string;
  metadata: ThemeMetadata;
  previewImages: File[];
}

export interface PurchaseThemeRequest {
  userId: number;
  themeId: number;
  useTrial?: boolean;
}

export interface PurchaseThemeResponse {
  success: boolean;
  transactionId: string;
  paidAmount: number;
  creatorShare: number;
  platformFee: number;
  isTrial: boolean;
  trialEndsAt?: string;
}

export interface EquipThemeRequest {
  userId: number;
  themeId: number;
}

export interface WithdrawalRequestData {
  creatorId: number;
  amount: number;
}

// ============================================================================
// 工具类型
// ============================================================================

export type ThemeFilter = {
  type?: ThemeType;
  subType?: string;
  category?: Category;
  rarity?: Rarity;
  priceRange?: [number, number];
  isFree?: boolean;
  isOfficial?: boolean;
  creatorId?: number;
  tags?: string[];
  ratingMin?: number;
  sortBy?: 'popular' | 'newest' | 'rating' | 'price' | 'downloads';
};

export type ThemeStats = {
  totalThemes: number;
  freeThemes: number;
  paidThemes: number;
  totalDownloads: number;
  totalPurchases: number;
  totalRevenue: number;
  creatorCount: number;
};
