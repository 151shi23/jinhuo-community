import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from './ensure-tables';

/**
 * 系统配置接口
 */
export interface SystemConfig {
  maintenance_mode: boolean;
  registration_enabled: boolean;
  login_enabled: boolean;
  leaderboard_enabled: boolean;
  news_enabled: boolean;
  store_enabled: boolean;
  admin_panel_enabled: boolean;
  product_review_enabled: boolean;
  task_manual_review_enabled: boolean;
  task_ai_review_enabled: boolean;
  comment_ai_review_enabled: boolean;
}

/**
 * 获取系统配置
 */
export async function getSystemConfig(): Promise<SystemConfig> {
  try {
    // 确保所有表存在
    await ensureAllTables();

    const db = await getDb();
    const result = await db.execute(`SELECT * FROM system_config`);

    if (!result || result.rows.length === 0) {
      // 返回默认配置
      return {
        maintenance_mode: false,
        registration_enabled: true,
        login_enabled: true,
        leaderboard_enabled: true,
        news_enabled: true,
        store_enabled: true,
        admin_panel_enabled: true,
        product_review_enabled: true,
        task_manual_review_enabled: true,
        task_ai_review_enabled: true,
        comment_ai_review_enabled: true,
      };
    }

    const config: Partial<SystemConfig> = {};
    result.rows.forEach((row: any) => {
      config[row.config_key as keyof SystemConfig] = row.config_value === 'true';
    });

    return {
      maintenance_mode: config.maintenance_mode ?? false,
      registration_enabled: config.registration_enabled ?? true,
      login_enabled: config.login_enabled ?? true,
      leaderboard_enabled: config.leaderboard_enabled ?? true,
      news_enabled: config.news_enabled ?? true,
      store_enabled: config.store_enabled ?? true,
      admin_panel_enabled: config.admin_panel_enabled ?? true,
      product_review_enabled: config.product_review_enabled ?? true,
      task_manual_review_enabled: config.task_manual_review_enabled ?? true,
      task_ai_review_enabled: config.task_ai_review_enabled ?? true,
      comment_ai_review_enabled: config.comment_ai_review_enabled ?? true,
    };
  } catch (error) {
    console.error('获取系统配置失败:', error);
    // 发生错误时返回默认配置
    return {
      maintenance_mode: false,
      registration_enabled: true,
      login_enabled: true,
      leaderboard_enabled: true,
      news_enabled: true,
      store_enabled: true,
      admin_panel_enabled: true,
      product_review_enabled: true,
      task_manual_review_enabled: true,
      task_ai_review_enabled: true,
      comment_ai_review_enabled: true,
    };
  }
}

/**
 * 检查维护模式
 * 返回维护状态和错误消息（如果处于维护模式）
 * 已禁用维护模式功能
 */
export async function checkMaintenanceMode(): Promise<{
  inMaintenance: boolean;
  error?: string;
}> {
  // 维护模式已禁用，直接返回 false
  return { inMaintenance: false };
}

/**
 * 检查登录功能是否开启
 */
export async function checkLoginEnabled(): Promise<{
  enabled: boolean;
  error?: string;
}> {
  try {
    const config = await getSystemConfig();

    if (config.maintenance_mode) {
      return {
        enabled: false,
        error: '系统维护中，请稍后再试',
      };
    }

    if (!config.login_enabled) {
      return {
        enabled: false,
        error: '登录功能已关闭',
      };
    }

    return { enabled: true };
  } catch (error) {
    console.error('检查登录状态失败:', error);
    return { enabled: true };
  }
}

/**
 * 检查注册功能是否开启
 */
export async function checkRegistrationEnabled(): Promise<{
  enabled: boolean;
  error?: string;
}> {
  try {
    const config = await getSystemConfig();

    if (config.maintenance_mode) {
      return {
        enabled: false,
        error: '系统维护中，请稍后再试',
      };
    }

    if (!config.registration_enabled) {
      return {
        enabled: false,
        error: '注册功能已关闭',
      };
    }

    return { enabled: true };
  } catch (error) {
    console.error('检查注册状态失败:', error);
    return { enabled: true };
  }
}

/**
 * 检查排行榜功能是否开启
 */
export async function checkLeaderboardEnabled(): Promise<{
  enabled: boolean;
  error?: string;
}> {
  try {
    const config = await getSystemConfig();

    if (!config.leaderboard_enabled) {
      return {
        enabled: false,
        error: '排行榜功能已关闭',
      };
    }

    return { enabled: true };
  } catch (error) {
    console.error('检查排行榜状态失败:', error);
    return { enabled: true };
  }
}

/**
 * 检查新闻功能是否开启
 */
export async function checkNewsEnabled(): Promise<{
  enabled: boolean;
  error?: string;
}> {
  try {
    const config = await getSystemConfig();

    if (!config.news_enabled) {
      return {
        enabled: false,
        error: '新闻功能已关闭',
      };
    }

    return { enabled: true };
  } catch (error) {
    console.error('检查新闻状态失败:', error);
    return { enabled: true };
  }
}

/**
 * 检查商店功能是否开启
 */
export async function checkStoreEnabled(): Promise<{
  enabled: boolean;
  error?: string;
}> {
  try {
    const config = await getSystemConfig();

    if (config.maintenance_mode) {
      return {
        enabled: false,
        error: '系统维护中，请稍后再试',
      };
    }

    if (!config.store_enabled) {
      return {
        enabled: false,
        error: '商店功能已关闭',
      };
    }

    return { enabled: true };
  } catch (error) {
    console.error('检查商店状态失败:', error);
    return { enabled: true };
  }
}

/**
 * 检查评论AI审核功能是否开启
 */
export async function checkCommentAIReviewEnabled(): Promise<boolean> {
  try {
    const config = await getSystemConfig();
    return config.comment_ai_review_enabled;
  } catch (error) {
    console.error('检查评论AI审核状态失败:', error);
    return true;
  }
}

/**
 * 检查任务人工审核功能是否开启
 */
export async function checkTaskManualReviewEnabled(): Promise<boolean> {
  try {
    const config = await getSystemConfig();
    return config.task_manual_review_enabled;
  } catch (error) {
    console.error('检查任务人工审核状态失败:', error);
    return true;
  }
}

/**
 * 检查任务AI审核功能是否开启
 */
export async function checkTaskAIReviewEnabled(): Promise<boolean> {
  try {
    const config = await getSystemConfig();
    return config.task_ai_review_enabled;
  } catch (error) {
    console.error('检查任务AI审核状态失败:', error);
    return true;
  }
}

