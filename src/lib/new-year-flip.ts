// 新春翻牌活动配置

export interface Reward {
  type: 'contribution_points' | 'fire_coins' | 'theme' | 'cash';
  value: number;
  name: string;
  emoji: string;
  probability: number; // 概率（百分比）
}

export interface FlipConfig {
  cost: number;
  rewards: Reward[];
}

// 管理员邮箱列表
import { ADMIN_EMAILS } from '@/app/config/admin-emails';

// 花费1🔥币的奖品配置（仅低价值奖品）
export const FLIP_COST_1: FlipConfig = {
  cost: 1,
  rewards: [
    { type: 'contribution_points', value: 1, name: '1 贡献点', emoji: '🎯', probability: 70 },
    { type: 'fire_coins', value: 1, name: '1 🔥币', emoji: '🔥', probability: 30 },
  ]
};

// 花费5🔥币的奖品配置（低+中等奖品）
export const FLIP_COST_5: FlipConfig = {
  cost: 5,
  rewards: [
    { type: 'contribution_points', value: 1, name: '1 贡献点', emoji: '🎯', probability: 40 },
    { type: 'fire_coins', value: 1, name: '1 🔥币', emoji: '🔥', probability: 30 },
    { type: 'contribution_points', value: 2, name: '2 贡献点', emoji: '🎯', probability: 20 },
    { type: 'fire_coins', value: 2, name: '2 🔥币', emoji: '🔥', probability: 10 },
  ]
};

// 花费8🔥币的奖品配置（低+中+高价值奖品，可抽主题）
export const FLIP_COST_8: FlipConfig = {
  cost: 8,
  rewards: [
    { type: 'contribution_points', value: 1, name: '1 贡献点', emoji: '🎯', probability: 25 },
    { type: 'fire_coins', value: 1, name: '1 🔥币', emoji: '🔥', probability: 20 },
    { type: 'contribution_points', value: 2, name: '2 贡献点', emoji: '🎯', probability: 15 },
    { type: 'fire_coins', value: 2, name: '2 🔥币', emoji: '🔥', probability: 15 },
    { type: 'contribution_points', value: 3, name: '3 贡献点', emoji: '🎯', probability: 10 },
    { type: 'fire_coins', value: 4, name: '4 🔥币', emoji: '🔥', probability: 10 },
    { type: 'theme', value: 1, name: '新春主题永久使用权', emoji: '🧧', probability: 3 }, // 3% 概率
    { type: 'contribution_points', value: 4, name: '4 贡献点', emoji: '🎯', probability: 2 },
  ]
};

// 花费12🔥币的奖品配置（中+高价值奖品，可抽主题）
export const FLIP_COST_12: FlipConfig = {
  cost: 12,
  rewards: [
    { type: 'contribution_points', value: 2, name: '2 贡献点', emoji: '🎯', probability: 25 },
    { type: 'fire_coins', value: 2, name: '2 🔥币', emoji: '🔥', probability: 20 },
    { type: 'contribution_points', value: 3, name: '3 贡献点', emoji: '🎯', probability: 15 },
    { type: 'fire_coins', value: 4, name: '4 🔥币', emoji: '🔥', probability: 15 },
    { type: 'contribution_points', value: 4, name: '4 贡献点', emoji: '🎯', probability: 10 },
    { type: 'fire_coins', value: 5, name: '5 🔥币', emoji: '🔥', probability: 8 },
    { type: 'theme', value: 1, name: '新春主题永久使用权', emoji: '🧧', probability: 5 }, // 5% 概率
    { type: 'contribution_points', value: 6, name: '6 贡献点', emoji: '🎯', probability: 2 },
  ]
};

// 花费16🔥币的奖品配置（所有奖品，包括现金）
export const FLIP_COST_16: FlipConfig = {
  cost: 16,
  rewards: [
    { type: 'contribution_points', value: 2, name: '2 贡献点', emoji: '🎯', probability: 20 },
    { type: 'fire_coins', value: 2, name: '2 🔥币', emoji: '🔥', probability: 15 },
    { type: 'contribution_points', value: 3, name: '3 贡献点', emoji: '🎯', probability: 12 },
    { type: 'fire_coins', value: 4, name: '4 🔥币', emoji: '🔥', probability: 12 },
    { type: 'contribution_points', value: 4, name: '4 贡献点', emoji: '🎯', probability: 10 },
    { type: 'fire_coins', value: 5, name: '5 🔥币', emoji: '🔥', probability: 10 },
    { type: 'theme', value: 1, name: '新春主题永久使用权', emoji: '🧧', probability: 6 }, // 6% 概率
    { type: 'contribution_points', value: 6, name: '6 贡献点', emoji: '🎯', probability: 8 },
    { type: 'cash', value: 0.1, name: '0.1 元现金', emoji: '💰', probability: 2.5 },
    { type: 'cash', value: 0.5, name: '0.5 元现金', emoji: '💰', probability: 2 },
    { type: 'cash', value: 1, name: '1 元现金', emoji: '💰', probability: 1.5 },
    { type: 'cash', value: 3, name: '3 元现金', emoji: '💰', probability: 0.8 },
    { type: 'cash', value: 5, name: '5 元现金', emoji: '💰', probability: 0.2 },
  ]
};

// 所有花费配置
export const FLIP_CONFIGS: Record<number, FlipConfig> = {
  1: FLIP_COST_1,
  5: FLIP_COST_5,
  8: FLIP_COST_8,
  12: FLIP_COST_12,
  16: FLIP_COST_16,
};

// 活动配置
export const ACTIVITY_CONFIG = {
  MAX_FLIPS_PER_DAY: 5,
  MAX_TOTAL_FLIPS: 10,
  MAX_TOTAL_CASH_POOL: 50, // 总现金池50元
  MAX_USER_CASH: 8, // 单用户现金上限8元
  MIN_GUARANTEED_CASH_AFTER_10_FLIPS: 3, // 10次翻牌保底3元现金
  THEME_WINNERS_COUNT: 2, // 新春主题名额2个
};

// 根据概率随机抽取奖品
export function drawReward(cost: number): Reward {
  const config = FLIP_CONFIGS[cost];
  if (!config) {
    throw new Error(`无效的花费金额: ${cost}`);
  }

  const totalProbability = config.rewards.reduce((sum, reward) => sum + reward.probability, 0);
  let random = Math.random() * totalProbability;

  for (const reward of config.rewards) {
    random -= reward.probability;
    if (random <= 0) {
      return reward;
    }
  }

  // 如果随机数超出范围，返回概率最高的奖品
  return config.rewards.reduce((max, reward) =>
    reward.probability > max.probability ? reward : max
  , config.rewards[0]);
}

// 检查用户是否为管理员
export function isAdminUser(email: string): boolean {
  return ADMIN_EMAILS.includes(email);
}

// 生成唯一中奖ID
export function generateWinId(): string {
  return `WIN-${Date.now()}-${Math.random().toString(36).substring(2, 9).toUpperCase()}`;
}

// 格式化中奖时间（北京时间）
export function formatWinTime(date: Date): string {
  const beijingTime = new Date(date.getTime() + 8 * 60 * 60 * 1000); // UTC+8
  return beijingTime.toLocaleString('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });
}
