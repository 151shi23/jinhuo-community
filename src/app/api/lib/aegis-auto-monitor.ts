/**
 * AEGIS 全自动监控API
 * Fully Automated Monitoring API
 * 
 * 功能：
 * 1. 实时监控所有用户行为
 * 2. 自动风险评估
 * 3. 自动执行处理决策
 * 4. 定时任务：误报检测、白名单学习、模型优化
 */

import { NextRequest, NextResponse } from 'next/server';
import { 
  AegisAutoEngine, 
  aegisEngine,
  quickRiskCheck,
  RiskAssessment,
  AutoAction,
  UserContext
} from './aegis-auto-engine';
import {
  FalsePositiveDetector,
  falsePositiveDetector,
  WhitelistLearner,
  whitelistLearner
} from './aegis-false-positive';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAegisTables } from './aegis-schema';

// ==================== 全自动监控器 ====================

export class AegisAutoMonitor {
  private engine: AegisAutoEngine;
  private fpDetector: FalsePositiveDetector;
  private whitelistLearner: WhitelistLearner;
  private db: any;
  private initialized: boolean = false;

  constructor() {
    this.engine = new AegisAutoEngine();
    this.fpDetector = new FalsePositiveDetector();
    this.whitelistLearner = new WhitelistLearner();
  }

  async initialize(): Promise<void> {
    if (this.initialized) return;
    await ensureAegisTables();
    await this.engine.initialize();
    await this.fpDetector.initialize();
    await this.whitelistLearner.initialize();
    this.db = await getDb();
    this.initialized = true;
  }

  /**
   * 核心方法：全自动处理用户行为
   * 所有用户操作都经过此方法处理
   */
  async processUserAction(params: {
    userId: number;
    action: 'post_create' | 'post_edit' | 'comment_create' | 'like' | 'reward' | 'message' | 'login' | 'register' | 'profile_update';
    ipAddress: string;
    userAgent?: string;
    fingerprint?: {
      canvas?: string;
      webgl?: string;
      audio?: string;
      screen?: string;
      timezone?: string;
      language?: string;
      hash: string;
    };
    content?: string;
    targetId?: number;
  }): Promise<{
    allowed: boolean;
    assessment: RiskAssessment;
    decision?: {
      action: AutoAction;
      reason: string;
      restrictions?: string[];
      expiresAt?: Date;
    };
    challenge?: {
      required: boolean;
      type: 'captcha' | 'email_verify' | 'sms_verify';
    };
  }> {
    await this.initialize();

    // 1. 检查白名单（白名单用户直接放行）
    const isWhitelisted = await this.checkWhitelist(params.userId, params.ipAddress);
    if (isWhitelisted) {
      return {
        allowed: true,
        assessment: {
          score: 0,
          level: 'safe',
          confidence: 1.0,
          dimensions: {
            account: { score: 0, weight: 0, factors: [] },
            behavior: { score: 0, weight: 0, factors: [] },
            device: { score: 0, weight: 0, factors: [] },
            content: { score: 0, weight: 0, factors: [] },
            network: { score: 0, weight: 0, factors: [] }
          },
          autoAction: 'allow',
          reasons: ['白名单用户'],
          requiresReview: false,
          processingTime: 0
        }
      };
    }

    // 2. 检查黑名单（黑名单用户直接拒绝）
    const isBlacklisted = await this.checkBlacklist(params.userId, params.ipAddress, params.fingerprint?.hash);
    if (isBlacklisted.blocked) {
      return {
        allowed: false,
        assessment: {
          score: 100,
          level: 'critical',
          confidence: 1.0,
          dimensions: {
            account: { score: 100, weight: 0, factors: [] },
            behavior: { score: 100, weight: 0, factors: [] },
            device: { score: 100, weight: 0, factors: [] },
            content: { score: 100, weight: 0, factors: [] },
            network: { score: 100, weight: 0, factors: [] }
          },
          autoAction: 'ban',
          reasons: [isBlacklisted.reason],
          requiresReview: false,
          processingTime: 0
        }
      };
    }

    // 3. 执行风险评估
    const context: UserContext = {
      userId: params.userId,
      ipAddress: params.ipAddress,
      userAgent: params.userAgent,
      fingerprint: params.fingerprint
    };

    const assessment = await this.engine.assessRisk(context, params.action, params.content);

    // 4. 根据评估结果自动处理
    let decision: any = undefined;
    let challenge: any = undefined;

    switch (assessment.autoAction) {
      case 'allow':
        // 正常放行，无需额外处理
        break;

      case 'monitor':
        // 加强监控，记录日志
        await this.recordEnhancedMonitor(params.userId, assessment);
        break;

      case 'challenge':
        // 需要人机验证
        challenge = {
          required: true,
          type: this.determineChallengeType(assessment) as 'captcha' | 'email_verify' | 'sms_verify'
        };
        break;

      case 'restrict':
        // 自动限制功能
        decision = await this.engine.executeAutoDecision(context, assessment);
        break;

      case 'ban':
        // 自动封禁（高置信度时执行）
        if (assessment.confidence >= 0.85) {
          decision = await this.engine.executeAutoDecision(context, assessment);
        } else {
          // 置信度不够高，转为需要验证
          challenge = {
            required: true,
            type: 'captcha'
          };
          assessment.autoAction = 'challenge';
        }
        break;
    }

    // 5. 更新用户风险档案
    await this.updateRiskProfile(params.userId, assessment);

    // 6. 记录行为日志
    await this.logBehavior(params, assessment);

    return {
      allowed: assessment.autoAction !== 'ban' && assessment.autoAction !== 'restrict',
      assessment,
      decision,
      challenge
    };
  }

  /**
   * 定时任务：检测误报并自动纠正
   */
  async runFalsePositiveDetection(): Promise<{
    detected: number;
    corrected: number;
    details: any[];
  }> {
    await this.initialize();

    const indicators = await this.fpDetector.detectPotentialFalsePositives();
    const corrections = await this.fpDetector.autoCorrect(indicators);

    return {
      detected: indicators.length,
      corrected: corrections.length,
      details: corrections.map(c => ({
        userId: c.targetUserId,
        type: c.type,
        reason: c.reason,
        auto: c.autoTriggered
      }))
    };
  }

  /**
   * 定时任务：白名单学习
   */
  async runWhitelistLearning(): Promise<{
    learnedPatterns: number;
    newEntries: number;
  }> {
    await this.initialize();
    const result = await this.whitelistLearner.learnFromNormalUsers();
    return {
      learnedPatterns: result.learnedPatterns,
      newEntries: result.newWhitelistEntries
    };
  }

  /**
   * 定时任务：模型优化
   */
  async runModelOptimization(): Promise<{
    feedbackItems: number;
    adjustments: any[];
  }> {
    await this.initialize();

    const feedback = await this.fpDetector.getModelFeedback();
    const adjustments: any[] = [];

    for (const item of feedback) {
      if (item.suggestedWeightAdjustment !== 0) {
        // 记录调整建议
        await this.db.execute(`
          INSERT INTO aegis_model_feedback 
          (feature_name, false_positive_rate, suggested_weight_adjustment, sample_size)
          VALUES ('${item.featureName}', ${item.falsePositiveRate}, 
            ${item.suggestedWeightAdjustment}, ${item.sampleSize})
        `);

        adjustments.push({
          feature: item.featureName,
          fpr: item.falsePositiveRate,
          adjustment: item.suggestedWeightAdjustment
        });
      }
    }

    return {
      feedbackItems: feedback.length,
      adjustments
    };
  }

  /**
   * 获取系统整体准确率统计
   */
  async getAccuracyStats(): Promise<{
    overallAccuracy: number;
    falsePositiveRate: number;
    truePositiveRate: number;
    autoDecisionsCount: number;
    appealsCount: number;
    approvedAppealsCount: number;
  }> {
    await this.initialize();

    const fpStats = await this.fpDetector.calculateFalsePositiveRate();

    // 获取决策统计
    const decisionStats = await this.db.execute(`
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN auto_processed = true THEN 1 ELSE 0 END) as auto_count
      FROM aegis_auto_decisions
      WHERE created_at > NOW() - INTERVAL '30 days'
    `);

    const appealStats = await this.db.execute(`
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN status IN ('approved', 'auto_approved') THEN 1 ELSE 0 END) as approved
      FROM aegis_appeals
      WHERE created_at > NOW() - INTERVAL '30 days'
    `);

    const decisionData = decisionStats.rows[0] as any;
    const appealData = appealStats.rows[0] as any;

    const totalDecisions = parseInt(decisionData?.total || '0');
    const autoDecisions = parseInt(decisionData?.auto_count || '0');
    const totalAppeals = parseInt(appealData?.total || '0');
    const approvedAppeals = parseInt(appealData?.approved || '0');

    // 计算准确率（1 - 误报率）
    const accuracy = 1 - fpStats.overall;

    // 真阳性率估计（假设没有申诉自动通过的都是正确的）
    const truePositiveRate = totalAppeals > 0 
      ? 1 - (approvedAppeals / totalAppeals)
      : 0.99; // 如果没有申诉，假设99%准确

    return {
      overallAccuracy: Math.round(accuracy * 10000) / 100,
      falsePositiveRate: Math.round(fpStats.overall * 10000) / 100,
      truePositiveRate: Math.round(truePositiveRate * 10000) / 100,
      autoDecisionsCount: autoDecisions,
      appealsCount: totalAppeals,
      approvedAppealsCount: approvedAppeals
    };
  }

  // ==================== 私有方法 ====================

  private async checkWhitelist(userId: number, ipAddress: string): Promise<boolean> {
    const result = await this.db.execute(`
      SELECT 1 FROM aegis_whitelist
      WHERE (list_type = 'user' AND target_value = '${userId}')
      OR (list_type = 'ip' AND target_value = '${ipAddress.replace(/'/g, "''")}')
      LIMIT 1
    `);
    return result.rows.length > 0;
  }

  private async checkBlacklist(
    userId: number, 
    ipAddress: string, 
    deviceHash?: string
  ): Promise<{ blocked: boolean; reason: string }> {
    const conditions = [
      `list_type = 'user' AND target_value = '${userId}'`,
      `list_type = 'ip' AND target_value = '${ipAddress.replace(/'/g, "''")}'`
    ];

    if (deviceHash) {
      conditions.push(`list_type = 'device' AND target_value = '${deviceHash}'`);
    }

    const result = await this.db.execute(`
      SELECT reason FROM aegis_blacklist
      WHERE (${conditions.join(' OR ')})
      AND (is_permanent = true OR expires_at > NOW())
      LIMIT 1
    `);

    if (result.rows.length > 0) {
      return {
        blocked: true,
        reason: (result.rows[0] as any).reason || '黑名单用户'
      };
    }

    return { blocked: false, reason: '' };
  }

  private determineChallengeType(assessment: RiskAssessment): string {
    // 根据风险因素决定验证类型
    const factors = Object.values(assessment.dimensions).flatMap(d => d.factors);
    
    // 如果涉及设备异常，需要更严格的验证
    if (factors.some(f => f.name.includes('device') && f.isAnomaly)) {
      return 'email_verify';
    }
    
    // 如果涉及网络异常，需要短信验证
    if (factors.some(f => f.name.includes('ip') && f.isAnomaly)) {
      return 'sms_verify';
    }
    
    // 默认使用验证码
    return 'captcha';
  }

  private async recordEnhancedMonitor(userId: number, assessment: RiskAssessment): Promise<void> {
    await this.db.execute(`
      UPDATE aegis_risk_profiles
      SET 
        risk_score = ${assessment.score},
        risk_level = '${assessment.level}',
        last_risk_event = NOW()
      WHERE user_id = ${userId}
    `);
  }

  private async updateRiskProfile(userId: number, assessment: RiskAssessment): Promise<void> {
    try {
      await this.db.execute(`
        INSERT INTO aegis_risk_profiles (user_id, risk_score, risk_level, last_risk_event)
        VALUES (${userId}, ${assessment.score}, '${assessment.level}', NOW())
        ON CONFLICT (user_id) DO UPDATE SET
          risk_score = ${assessment.score},
          risk_level = '${assessment.level}',
          last_risk_event = NOW()
      `);
    } catch (error) {
      // 忽略错误
    }
  }

  private async logBehavior(params: any, assessment: RiskAssessment): Promise<void> {
    try {
      await this.db.execute(`
        INSERT INTO aegis_behavior_logs 
        (user_id, action, ip_address, risk_score, risk_level, auto_action, details)
        VALUES (
          ${params.userId},
          '${params.action}',
          '${params.ipAddress.replace(/'/g, "''")}',
          ${assessment.score},
          '${assessment.level}',
          '${assessment.autoAction}',
          '${JSON.stringify({
            reasons: assessment.reasons,
            confidence: assessment.confidence,
            content: params.content?.substring(0, 100)
          })}'
        )
      `);
    } catch (error) {
      // 忽略错误
    }
  }
}

// 导出单例
export const aegisMonitor = new AegisAutoMonitor();

// ==================== API中间件 ====================

/**
 * 创建AEGIS监控中间件
 * 用于自动拦截和处理用户请求
 */
export function createAegisMiddleware() {
  return async (request: NextRequest, userId?: number) => {
    // 从请求中提取信息
    const ipAddress = request.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
                     request.headers.get('x-real-ip') ||
                     'unknown';
    const userAgent = request.headers.get('user-agent') || '';
    const path = request.nextUrl.pathname;

    // 只监控需要监控的路径
    const monitoredPaths = ['/api/posts', '/api/comments', '/api/likes', '/api/rewards', '/api/messages'];
    const shouldMonitor = monitoredPaths.some(p => path.startsWith(p));

    if (!shouldMonitor || !userId) {
      return { proceed: true };
    }

    // 确定行为类型
    let action: string = '';
    if (path.includes('/posts') && request.method === 'POST') action = 'post_create';
    else if (path.includes('/comments') && request.method === 'POST') action = 'comment_create';
    else if (path.includes('/likes') && request.method === 'POST') action = 'like';
    else if (path.includes('/rewards') && request.method === 'POST') action = 'reward';
    else if (path.includes('/messages') && request.method === 'POST') action = 'message';
    else return { proceed: true };

    try {
      const result = await aegisMonitor.processUserAction({
        userId,
        action: action as any,
        ipAddress,
        userAgent
      });

      if (!result.allowed) {
        return {
          proceed: false,
          response: NextResponse.json({
            success: false,
            error: '操作被安全系统拦截',
            reason: result.decision?.reason || result.assessment.reasons.join('; '),
            appealable: true,
            riskScore: result.assessment.score
          }, { status: 403 })
        };
      }

      if (result.challenge?.required) {
        return {
          proceed: false,
          response: NextResponse.json({
            success: false,
            requireChallenge: true,
            challengeType: result.challenge.type,
            message: '请完成人机验证后继续操作'
          }, { status: 429 })
        };
      }

      return { 
        proceed: true,
        assessment: result.assessment
      };
    } catch (error) {
      console.error('AEGIS middleware error:', error);
      // 出错时默认放行，避免影响正常用户
      return { proceed: true };
    }
  };
}

// ==================== 定时任务调度 ====================

/**
 * 运行所有定时任务
 * 应该由外部定时器调用（如每5分钟）
 */
export async function runScheduledTasks(): Promise<{
  falsePositiveDetection: any;
  whitelistLearning: any;
  modelOptimization: any;
}> {
  const [fpResult, wlResult, moResult] = await Promise.all([
    aegisMonitor.runFalsePositiveDetection(),
    aegisMonitor.runWhitelistLearning(),
    aegisMonitor.runModelOptimization()
  ]);

  return {
    falsePositiveDetection: fpResult,
    whitelistLearning: wlResult,
    modelOptimization: moResult
  };
}
