/**
 * 广告位注册表（单一事实来源）
 *
 * 页面渲染位置、后台广告位列表、数据库默认广告位均以此为准。
 * 新增显示位置时：在此注册 → db-init-ads 自动同步到 ad_slots 表 → 页面放 <AdBanner slotId="xxx" /> 即可。
 */

export type AdSlotPlacement = 'top' | 'feed' | 'sidebar' | 'detail' | 'float';
export type AdSlotDevice = 'mobile' | 'desktop' | 'all';

export interface AdSlotDefinition {
  id: string;
  name: string;
  description: string;
  /** 页面路径（后台展示用） */
  page: string;
  /** 位置形态：top=页首横幅 feed=信息流穿插 sidebar=侧边栏 detail=详情内 float=悬浮 */
  placement: AdSlotPlacement;
  /** 适用设备 */
  device: AdSlotDevice;
  /** 建议展示数量 */
  maxAds: number;
  /** 建议宽高比 */
  aspectRatio: string;
}

export const AD_SLOTS: AdSlotDefinition[] = [
  // ===== 首页 =====
  { id: 'home_top', name: '首页顶部', description: '首页内容区最顶部横幅', page: '/home', placement: 'top', device: 'all', maxAds: 2, aspectRatio: '16:5' },
  { id: 'home_feed', name: '首页信息流', description: '首页帖子列表中穿插的原生广告', page: '/home', placement: 'feed', device: 'mobile', maxAds: 5, aspectRatio: '16:9' },
  { id: 'home_banner', name: '首页横幅（旧）', description: '旧版首页横幅位，保留兼容', page: '/home', placement: 'top', device: 'mobile', maxAds: 3, aspectRatio: '16:9' },
  // ===== 帖子 =====
  { id: 'post_detail_top', name: '帖子详情顶部', description: '帖子详情页内容顶部', page: '/posts/[id]', placement: 'detail', device: 'all', maxAds: 2, aspectRatio: '16:5' },
  { id: 'post_detail_bottom', name: '帖子详情底部', description: '帖子详情页评论区下方', page: '/posts/[id]', placement: 'detail', device: 'mobile', maxAds: 2, aspectRatio: '16:5' },
  // ===== 版块/频道 =====
  { id: 'categories_top', name: '版块页顶部', description: '版块（分类）页面顶部横幅', page: '/categories', placement: 'top', device: 'mobile', maxAds: 2, aspectRatio: '16:5' },
  { id: 'categories_feed', name: '版块信息流', description: '版块帖子列表穿插广告', page: '/categories', placement: 'feed', device: 'mobile', maxAds: 5, aspectRatio: '16:9' },
  { id: 'channel_top', name: '频道页顶部', description: '频道详情页顶部横幅', page: '/channels/[id]', placement: 'top', device: 'mobile', maxAds: 2, aspectRatio: '16:5' },
  { id: 'channel_banner', name: '频道横幅（旧）', description: '旧版频道横幅位，保留兼容', page: '/channels/[id]', placement: 'top', device: 'mobile', maxAds: 2, aspectRatio: '21:9' },
  { id: 'channel_feed', name: '频道信息流', description: '频道帖子列表穿插广告', page: '/channels/[id]', placement: 'feed', device: 'mobile', maxAds: 5, aspectRatio: '16:9' },
  // ===== 工具页 =====
  { id: 'search_top', name: '搜索页顶部', description: '搜索结果页顶部', page: '/search', placement: 'top', device: 'mobile', maxAds: 2, aspectRatio: '16:5' },
  { id: 'music_top', name: '音乐页顶部', description: '音乐播放器页面顶部', page: '/music', placement: 'top', device: 'mobile', maxAds: 2, aspectRatio: '16:5' },
  { id: 'tasks_top', name: '任务页顶部', description: '任务中心页面顶部', page: '/tasks', placement: 'top', device: 'mobile', maxAds: 2, aspectRatio: '16:5' },
  { id: 'settings_top', name: '设置页顶部', description: '设置页面顶部', page: '/settings', placement: 'top', device: 'mobile', maxAds: 1, aspectRatio: '16:5' },
  { id: 'profile_top', name: '个人主页顶部', description: '个人中心页面顶部', page: '/profile', placement: 'top', device: 'mobile', maxAds: 1, aspectRatio: '16:5' },
  // ===== 商城 =====
  { id: 'store_top', name: '商城页顶部', description: '积分商城页面顶部', page: '/store', placement: 'top', device: 'mobile', maxAds: 2, aspectRatio: '16:5' },
  { id: 'product_detail', name: '商品详情页', description: '商城商品详情页中部', page: '/store/[id]', placement: 'detail', device: 'mobile', maxAds: 1, aspectRatio: '16:5' },
  { id: 'theme_store_top', name: '主题商店顶部', description: '主题商店页面顶部', page: '/theme-store', placement: 'top', device: 'mobile', maxAds: 1, aspectRatio: '16:5' },
  // ===== 社区功能 =====
  { id: 'chat_top', name: '聊天室顶部', description: '公共聊天室消息区顶部', page: '/chat', placement: 'top', device: 'mobile', maxAds: 1, aspectRatio: '16:5' },
  { id: 'tournament_top', name: '赛事页顶部', description: '赛事列表页面顶部', page: '/tournaments', placement: 'top', device: 'mobile', maxAds: 1, aspectRatio: '16:5' },
  { id: 'ai_image_top', name: 'AI生图页顶部', description: 'AI 图片生成页面顶部', page: '/ai-image', placement: 'top', device: 'mobile', maxAds: 1, aspectRatio: '16:5' },
  { id: 'leaderboard_top', name: '排行榜顶部', description: '排行榜页面顶部', page: '/leaderboard', placement: 'top', device: 'mobile', maxAds: 1, aspectRatio: '16:5' },
  { id: 'novel_top', name: '小说页顶部', description: '小说阅读页面顶部', page: '/novels', placement: 'top', device: 'mobile', maxAds: 1, aspectRatio: '16:5' },
  { id: 'novel_tip_top', name: '小说打赏页顶部', description: '小说打赏页面顶部', page: '/novels/tip', placement: 'top', device: 'mobile', maxAds: 1, aspectRatio: '16:5' },
  // ===== 桌面端 =====
  { id: 'desktop_home_feed', name: '桌面首页信息流', description: '桌面端首页帖子列表中穿插的广告', page: '/home（桌面）', placement: 'feed', device: 'desktop', maxAds: 5, aspectRatio: '16:9' },
  { id: 'sidebar', name: '桌面侧边栏', description: '桌面端右侧面板广告卡片', page: '右侧面板', placement: 'sidebar', device: 'desktop', maxAds: 3, aspectRatio: '1:1' },
  // ===== 全局 =====
  { id: 'float_global', name: '全局悬浮广告', description: '全站底部悬浮卡片，用户可关闭，展示频控 4 小时', page: '全站', placement: 'float', device: 'all', maxAds: 1, aspectRatio: '3:1' },
];

export const AD_SLOT_MAP = new Map(AD_SLOTS.map((s) => [s.id, s]));

/** 广告展示类型 */
export type AdCreativeType = 'image' | 'video' | 'text' | 'card' | 'float' | 'popup';

export const AD_TYPE_NAMES: Record<string, string> = {
  image: '图片横幅',
  video: '视频广告',
  text: '文字条',
  card: '图文卡片',
  float: '悬浮卡片',
  popup: '弹窗大图',
};

export const AD_POSITION_NAMES: Record<string, string> = {
  top: '页面顶部',
  feed: '信息流',
  sidebar: '侧边栏',
  float: '底部悬浮',
  modal: '弹窗',
};

export const AD_TYPES: { value: AdCreativeType; label: string; hint: string }[] = [
  { value: 'image', label: '图片横幅', hint: '整图展示，点击跳转' },
  { value: 'video', label: '视频广告', hint: '自动静音循环播放' },
  { value: 'text', label: '文字条', hint: '纯文字横条，轻量打扰小' },
  { value: 'card', label: '图文卡片', hint: '左图右文，带行动按钮' },
  { value: 'float', label: '悬浮卡片', hint: '全站底部悬浮，可关闭' },
  { value: 'popup', label: '弹窗大图', hint: '进页弹窗展示，每天一次' },
];
