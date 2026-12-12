/**
 * AEGIS v2 - 功能处罚注册表（单一事实来源）
 * 全站 20 项可处罚功能 + 旧 FEATURE_TYPES 兼容键
 */

// ==================== 全站功能注册表 ====================

export interface AegisFeatureDef {
  key: string;
  name: string;
  description: string;
  category: 'content' | 'social' | 'commerce' | 'ai' | 'other';
  apiPatterns: string[]; // 该功能对应的 API 路径模式（/api 开头，支持 :param 占位）
  sortOrder: number;
}

export const AEGIS_FEATURES: AegisFeatureDef[] = [
  // ---- 内容创作 ----
  { key: 'post', name: '发帖', description: '发布新帖子', category: 'content', apiPatterns: ['/api/posts'], sortOrder: 1 },
  { key: 'comment', name: '评论', description: '发表评论与回复', category: 'content', apiPatterns: ['/api/comments'], sortOrder: 2 },
  { key: 'like', name: '点赞', description: '对帖子点赞/取消点赞', category: 'social', apiPatterns: ['/api/posts/:id/like'], sortOrder: 3 },
  { key: 'upload', name: '上传文件', description: '上传图片与附件', category: 'content', apiPatterns: ['/api/upload'], sortOrder: 4 },
  { key: 'channel_create', name: '创建频道', description: '创建新的频道', category: 'content', apiPatterns: ['/api/channels'], sortOrder: 5 },
  { key: 'novel_publish', name: '小说发布', description: '发布/更新小说章节', category: 'content', apiPatterns: ['/api/novels'], sortOrder: 6 },
  { key: 'poll_vote', name: '投票', description: '发起投票与参与投票', category: 'social', apiPatterns: ['/api/polls'], sortOrder: 7 },
  // ---- 互动社交 ----
  { key: 'chat_send', name: '聊天室发言', description: '在公共聊天室发送消息', category: 'social', apiPatterns: ['/api/chat/messages'], sortOrder: 8 },
  { key: 'tip', name: '打赏', description: '对帖子作者打赏', category: 'social', apiPatterns: ['/api/posts/:id/tips'], sortOrder: 9 },
  { key: 'oauth_app', name: 'OAuth应用创建', description: '创建第三方 OAuth 应用', category: 'other', apiPatterns: ['/api/oauth/apps'], sortOrder: 10 },
  { key: 'plugin_publish', name: '插件上架', description: '在插件商店上架/更新插件', category: 'other', apiPatterns: ['/api/plugins'], sortOrder: 11 },
  // ---- AI ----
  { key: 'ai_chat', name: 'AI助手对话', description: '与 AI 助手对话（查询与写操作全部禁止）', category: 'ai', apiPatterns: ['/api/ai/chat'], sortOrder: 12 },
  { key: 'ai_image', name: 'AI生图', description: '使用 AI 生成图片', category: 'ai', apiPatterns: ['/api/ai/image'], sortOrder: 13 },
  // ---- 交易 ----
  { key: 'purchase', name: '商店购买', description: '商店下单/支付/兑换商品', category: 'commerce', apiPatterns: ['/api/orders', '/api/pay', '/api/products'], sortOrder: 14 },
  { key: 'redeem', name: '兑换码', description: '使用兑换码兑换奖励', category: 'commerce', apiPatterns: ['/api/redeem'], sortOrder: 15 },
  { key: 'ad_reward', name: '看广告领币', description: '观看广告领取金币奖励', category: 'commerce', apiPatterns: ['/api/ads/reward'], sortOrder: 16 },
  { key: 'task_claim', name: '任务领奖', description: '提交任务与领取任务奖励', category: 'commerce', apiPatterns: ['/api/tasks'], sortOrder: 17 },
  { key: 'lottery', name: '抽奖', description: '参与抽奖活动', category: 'commerce', apiPatterns: ['/api/lottery'], sortOrder: 18 },
  { key: 'tournament_bet', name: '赛事押注', description: '对赛事结果进行押注', category: 'commerce', apiPatterns: ['/api/tournaments/:id/bet'], sortOrder: 19 },
  // ---- 资源 ----
  { key: 'resource_download', name: '资源下载', description: '下载资源区文件', category: 'other', apiPatterns: ['/api/resources/:id/download'], sortOrder: 20 },
  { key: 'game_publish', name: '游戏上架', description: '在游戏工坊提交/更新游戏', category: 'other', apiPatterns: ['/api/workshop/games'], sortOrder: 21 },
  { key: 'game_play', name: '游戏游玩', description: '启动并游玩游戏中心的游戏、走子对战', category: 'other', apiPatterns: ['/api/games/:slug/play', '/api/games/:slug/rooms/move'], sortOrder: 22 },
  { key: 'game_score', name: '游戏成绩', description: '上报游戏成绩/接受对战结算', category: 'other', apiPatterns: ['/api/games/:slug/scores'], sortOrder: 23 },
  { key: 'game_host', name: '游戏联机', description: '创建/加入联机房间并查询房间状态', category: 'other', apiPatterns: ['/api/games/rooms', '/api/games/rooms/join'], sortOrder: 24 },
  { key: 'game_pay', name: '游戏内购', description: '游戏道具购买与买断解锁支付', category: 'other', apiPatterns: ['/api/games/pay'], sortOrder: 25 },
];

export const AEGIS_FEATURE_KEYS = AEGIS_FEATURES.map((f) => f.key) as AegisFeatureKey[];
export type AegisFeatureKey = (typeof AEGIS_FEATURES)[number]['key'];

/** 全功能快捷键 */
export const FEATURE_ALL = '*';

const FEATURE_MAP = new Map(AEGIS_FEATURES.map((f) => [f.key, f]));

export function getFeatureDef(key: string): AegisFeatureDef | undefined {
  return FEATURE_MAP.get(key);
}

export function getFeatureName(key: string): string {
  if (key === FEATURE_ALL) return '全功能限制';
  return FEATURE_MAP.get(key)?.name ?? key;
}

export function isValidFeatureKey(key: string): boolean {
  return key === FEATURE_ALL || FEATURE_MAP.has(key);
}

// ==================== 旧 FEATURE_TYPES 兼容（v1 键不变） ====================

export const FEATURE_TYPES = {
  UPLOAD: 'upload',
  POST: 'post',
  CHANNEL: 'channel_create', // 注意：v1 键 'channel' 下方映射
  LIKE: 'like',
  COMMENT: 'comment',
  AD_REWARD: 'ad_reward',
} as const;

/** v1 旧键 -> v2 键 */
const LEGACY_KEY_MAP: Record<string, string> = {
  upload: 'upload',
  post: 'post',
  channel: 'channel_create',
  like: 'like',
  comment: 'comment',
  ad_reward: 'ad_reward',
};

export function normalizeFeatureKey(key: string): string {
  return LEGACY_KEY_MAP[key] ?? key;
}

/** v1 风险等级 */
export const RISK_LEVELS = {
  LOW: 'low',
  MEDIUM: 'medium',
  HIGH: 'high',
  CRITICAL: 'critical',
} as const;
export type RiskLevel = (typeof RISK_LEVELS)[keyof typeof RISK_LEVELS];

/** 处罚类型 */
export const PUNISHMENT_TYPES = {
  RESTRICT: 'restrict', // 限制指定功能
  BAN: 'ban',           // 封禁账号（禁登录 + 全功能）
  WARN: 'warn',         // 仅警告
} as const;
export type PunishmentType = (typeof PUNISHMENT_TYPES)[keyof typeof PUNISHMENT_TYPES];

/** 便捷的功能名称映射（兼容 v1 引用） */
export const FEATURE_NAMES: Record<string, string> = Object.fromEntries(
  AEGIS_FEATURES.map((f) => [f.key, f.name])
);
FEATURE_NAMES[FEATURE_ALL] = '全功能限制';

/** 匹配 API 路径是否命中某功能的模式列表 */
export function matchApiPattern(pathname: string, patterns: string[]): boolean {
  for (const pattern of patterns) {
    const regex = new RegExp(
      '^' + pattern.replace(/:[^/]+/g, '[^/]+').replace(/\//g, '\\/') + '($|\\/)'
    );
    if (regex.test(pathname)) return true;
  }
  return false;
}

/** 根据 API 路径反查功能键 */
export function featureKeyFromPath(pathname: string): string | null {
  for (const f of AEGIS_FEATURES) {
    if (matchApiPattern(pathname, f.apiPatterns)) return f.key;
  }
  return null;
}
