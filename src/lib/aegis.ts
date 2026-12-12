/**
 * AEGIS 智能安全系统 - 主入口
 * 整合特征提取、风险评估、功能限制、强化学习
 */

import { aegisEngine } from './aegis-risk-engine';
import { 
  checkRestriction, 
  checkMultipleRestrictions,
  addRestriction,
  removeRestriction,
  getUserRestrictions,
  getRestrictionStats,
  isAdmin,
  FEATURE_NAMES,
  formatRemainingTime,
  type RestrictionInfo,
} from './aegis-restrictions';
import { 
  FEATURE_TYPES, 
  RISK_LEVELS, 
  AEGIS_ACTIONS,
  type FeatureType, 
  type RiskLevel,
  type AegisAction,
} from './aegis-schema';
import { initAegisTables } from './init-aegis-tables';

// ==================== 类型导出 ====================

export type { 
  RestrictionInfo, 
  AddRestrictionParams,
} from './aegis-restrictions';

export type {
  FeatureType,
  RiskLevel,
  AegisAction,
} from './aegis-schema';

export type {
  UserFeatures,
  BehaviorContext,
} from './aegis-feature-engine';

export {
  FEATURE_TYPES,
  RISK_LEVELS,
  AEGIS_ACTIONS,
  FEATURE_NAMES,
};

// ==================== AEGIS 主类 ====================

export class Aegis {
  private static instance: Aegis;
  private initialized: boolean = false;

  private constructor() {}

  static getInstance(): Aegis {
    if (!Aegis.instance) {
      Aegis.instance = new Aegis();
    }
    return Aegis.instance;
  }

  /**
   * 初始化AEGIS系统
   */
  async initialize(): Promise<{ success: boolean; error?: string }> {
    if (this.initialized) {
      return { success: true };
    }

    try {
      console.log('[AEGIS] 正在初始化智能安全系统...');
      
      // 初始化数据库表（v2 引擎内部自行处理迁移与并发锁）
      await initAegisTables();

      this.initialized = true;
      console.log('[AEGIS] 智能安全系统初始化完成！');
      
      return { success: true };
    } catch (error) {
      console.error('[AEGIS] 初始化失败:', error);
      return { success: false, error: String(error) };
    }
  }

  // ==================== 风险评估 ====================

  /**
   * 评估用户行为风险
   */
  async assessRisk(context: {
    userId: number;
    eventType: string;
    content?: string;
    metadata?: Record<string, unknown>;
    ip?: string;
    userAgent?: string;
    referrer?: string;
  }): Promise<{
    riskScore: number;
    riskLevel: RiskLevel;
    action: AegisAction;
    confidence: number;
    restrictionApplied: boolean;
  }> {
    const result = await aegisEngine.assess(context);
    return {
      riskScore: result.riskScore,
      riskLevel: result.riskLevel,
      action: result.action,
      confidence: result.confidence,
      restrictionApplied: result.restrictionApplied || false,
    };
  }

  /**
   * 快速检查：用户是否可以执行某操作
   */
  async canPerform(userId: number, featureType: FeatureType): Promise<{
    allowed: boolean;
    restriction?: RestrictionInfo;
  }> {
    // 管理员豁免
    if (await isAdmin(userId)) {
      return { allowed: true };
    }

    const restriction = await checkRestriction(userId, featureType);
    return {
      allowed: !restriction.isRestricted,
      restriction: restriction.isRestricted ? restriction : undefined,
    };
  }

  // ==================== 功能限制管理 ====================

  /**
   * 添加功能限制
   */
  async restrict(params: {
    userId: number;
    featureType: FeatureType;
    reason: string;
    riskLevel?: RiskLevel;
    durationHours?: number;
    isAuto?: boolean;
  }): Promise<{ success: boolean; error?: string }> {
    const result = await addRestriction(params);
    return { success: result.success, error: result.error };
  }

  /**
   * 移除功能限制
   */
  async unrestrict(restrictionId: number, removedBy?: number): Promise<{ success: boolean }> {
    const result = await removeRestriction(restrictionId, removedBy);
    return { success: result.success };
  }

  /**
   * 获取用户限制列表
   */
  async getUserRestrictions(userId: number) {
    return getUserRestrictions(userId);
  }

  /**
   * 获取限制统计
   */
  async getStats() {
    return getRestrictionStats();
  }

  // ==================== 强化学习 ====================

  /**
   * 提供反馈（用于强化学习）
   */
  async provideFeedback(
    learningDataId: number,
    wasCorrect: boolean,
    correctedAction?: AegisAction
  ): Promise<void> {
    await aegisEngine.receiveFeedback(learningDataId, wasCorrect, correctedAction);
  }

  // ==================== 工具函数 ====================

  /**
   * 格式化剩余时间
   */
  formatTime(ms: number | null): string {
    return formatRemainingTime(ms);
  }

  /**
   * 检查是否为管理员
   */
  async checkAdmin(userId: number): Promise<boolean> {
    return isAdmin(userId);
  }

  /**
   * 批量检查多个功能
   */
  async checkMultiple(userId: number, featureTypes: FeatureType[]) {
    return checkMultipleRestrictions(userId, featureTypes);
  }
}

// 导出单例
export const aegis = Aegis.getInstance();

// ==================== 便捷函数 ====================

/**
 * 快速检查用户是否可以执行某操作
 */
export async function aegisCheck(userId: number, featureType: FeatureType) {
  return aegis.canPerform(userId, featureType);
}

/**
 * 快速评估风险
 */
export async function aegisAssess(context: {
  userId: number;
  eventType: string;
  content?: string;
  metadata?: Record<string, unknown>;
  ip?: string;
}) {
  return aegis.assessRisk(context);
}

/**
 * 快速添加限制
 */
export async function aegisRestrict(params: {
  userId: number;
  featureType: FeatureType;
  reason: string;
  riskLevel?: RiskLevel;
  durationHours?: number;
}) {
  return aegis.restrict(params);
}

// 默认导出
export default aegis;
