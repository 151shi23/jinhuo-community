/**
 * AEGIS 全自动反作弊系统 - 高精度引擎
 * AEGIS Fully Automated Anti-Cheat System - High Precision Engine
 * 
 * 核心目标：
 * - 准确识别率：99%
 * - 误报率：< 1%
 * - 全自动化处理
 * 
 * 技术方案：
 * 1. 多维度特征融合（账户、行为、设备、内容、网络）
 * 2. 贝叶斯风险评分模型
 * 3. 行为基线学习
 * 4. 自动决策与执行
 * 5. 误检测测与纠正
 */

import { getDb } from 'coze-coding-dev-sdk';
import { ensureAegisTables } from './aegis-schema';

// ==================== 类型定义 ====================

export type RiskLevel = 'safe' | 'low' | 'medium' | 'high' | 'critical';
export type AutoAction = 'allow' | 'monitor' | 'challenge' | 'restrict' | 'ban';

export interface UserContext {
  userId: number;
  ipAddress: string;
  deviceId?: string;
  userAgent?: string;
  fingerprint?: DeviceFingerprint;
}

export interface DeviceFingerprint {
  canvas?: string;
  webgl?: string;
  audio?: string;
  fonts?: string[];
  screen?: string;
  timezone?: string;
  language?: string;
  plugins?: string[];
  hash: string;
}

export interface BehaviorMetrics {
  // 时间特征
  registrationDays: number;
  lastActiveDays: number;
  activeHours: number[]; // 活跃时段分布
  
  // 行为频率
  postsPerDay: number;
  commentsPerDay: number;
  likesPerDay: number;
  
  // 互动特征
  avgPostLength: number;
  avgCommentLength: number;
  uniqueInteractionUsers: number;
  
  // 内容特征
  duplicateContentRate: number;
  spamKeywordRate: number;
  externalLinkRate: number;
  
  // 社交特征
  followerCount: number;
  followingCount: number;
  reportReceived: number;
  reportAccuracy: number; // 举报准确率
}

export interface RiskAssessment {
  score: number; // 0-100
  level: RiskLevel;
  confidence: number; // 0-1 置信度
  dimensions: {
    account: DimensionScore;
    behavior: DimensionScore;
    device: DimensionScore;
    content: DimensionScore;
    network: DimensionScore;
  };
  autoAction: AutoAction;
  reasons: string[];
  requiresReview: boolean;
  processingTime: number;
}

export interface DimensionScore {
  score: number;
  weight: number;
  factors: ScoreFactor[];
}

export interface ScoreFactor {
  name: string;
  value: number;
  contribution: number;
  isAnomaly: boolean;
}

export interface BehaviorBaseline {
  userId: number;
  metrics: BehaviorMetrics;
  lastUpdated: Date;
  sampleSize: number;
  confidence: number;
}

export interface AutoDecision {
  action: AutoAction;
  reason: string;
  expiresAt?: Date;
  restrictions?: string[];
  appealable: boolean;
  autoProcessed: boolean;
}

// ==================== 常量配置 ====================

// 维度权重配置（总和为1.0）
const DIMENSION_WEIGHTS = {
  account: 0.20,   // 账户特征
  behavior: 0.30,  // 行为模式
  device: 0.15,    // 设备指纹
  content: 0.20,   // 内容质量
  network: 0.15    // 网络特征
};

// 风险阈值配置
const RISK_THRESHOLDS = {
  safe: { min: 0, max: 15 },
  low: { min: 15, max: 35 },
  medium: { min: 35, max: 60 },
  high: { min: 60, max: 80 },
  critical: { min: 80, max: 100 }
};

// 自动处理阈值
const AUTO_ACTION_THRESHOLDS = {
  allow: { min: 0, max: 35 },
  monitor: { min: 35, max: 55 },
  challenge: { min: 55, max: 70 },  // 需要验证码等
  restrict: { min: 70, max: 85 },   // 自动限制功能
  ban: { min: 85, max: 100 }        // 自动封禁
};

// 行为基线阈值
const BEHAVIOR_THRESHOLDS = {
  postsPerDay: { normal: 10, warning: 30, critical: 50 },
  commentsPerDay: { normal: 50, warning: 150, critical: 300 },
  likesPerDay: { normal: 100, warning: 500, critical: 1000 },
  duplicateContentRate: { normal: 0.05, warning: 0.15, critical: 0.30 },
  spamKeywordRate: { normal: 0.01, warning: 0.05, critical: 0.10 },
  externalLinkRate: { normal: 0.02, warning: 0.10, critical: 0.20 }
};

// ==================== 核心引擎 ====================

/**
 * AEGIS全自动风险评估引擎
 */
export class AegisAutoEngine {
  private db: any;
  private initialized: boolean = false;

  async initialize(): Promise<void> {
    if (this.initialized) return;
    this.db = await getDb();
    await ensureAegisTables();
    this.initialized = true;
  }

  /**
   * 核心方法：全自动风险评估
   * 返回风险评估结果和自动处理决策
   */
  async assessRisk(
    context: UserContext,
    action: string,
    content?: string
  ): Promise<RiskAssessment> {
    const startTime = Date.now();
    await this.initialize();

    // 并行计算各维度分数
    const [accountScore, behaviorScore, deviceScore, contentScore, networkScore] = 
      await Promise.all([
        this.assessAccountDimension(context.userId),
        this.assessBehaviorDimension(context.userId),
        this.assessDeviceDimension(context),
        this.assessContentDimension(context.userId, content),
        this.assessNetworkDimension(context.ipAddress, context.userId)
      ]);

    // 加权融合计算总分
    const totalScore = 
      accountScore.score * DIMENSION_WEIGHTS.account +
      behaviorScore.score * DIMENSION_WEIGHTS.behavior +
      deviceScore.score * DIMENSION_WEIGHTS.device +
      contentScore.score * DIMENSION_WEIGHTS.content +
      networkScore.score * DIMENSION_WEIGHTS.network;

    // 计算置信度（基于数据完整性和样本量）
    const confidence = this.calculateConfidence([
      accountScore, behaviorScore, deviceScore, contentScore, networkScore
    ]);

    // 确定风险等级
    const level = this.determineRiskLevel(totalScore);

    // 确定自动处理动作
    const autoAction = this.determineAutoAction(totalScore, confidence);

    // 收集风险原因
    const reasons = this.collectReasons([
      accountScore, behaviorScore, deviceScore, contentScore, networkScore
    ]);

    // 判断是否需要人工审核
    const requiresReview = this.requiresHumanReview(totalScore, confidence, level);

    // 记录评估日志
    await this.logAssessment(context, action, totalScore, level, autoAction);

    const processingTime = Date.now() - startTime;

    return {
      score: Math.round(totalScore * 10) / 10,
      level,
      confidence,
      dimensions: {
        account: accountScore,
        behavior: behaviorScore,
        device: deviceScore,
        content: contentScore,
        network: networkScore
      },
      autoAction,
      reasons,
      requiresReview,
      processingTime
    };
  }

  /**
   * 自动执行决策
   */
  async executeAutoDecision(
    context: UserContext,
    assessment: RiskAssessment
  ): Promise<AutoDecision> {
    const decision: AutoDecision = {
      action: assessment.autoAction,
      reason: assessment.reasons.join('; '),
      appealable: true,
      autoProcessed: true
    };

    switch (assessment.autoAction) {
      case 'ban':
        // 高置信度高风险：自动封禁
        decision.expiresAt = assessment.score >= 95 ? undefined : this.getDateAfterDays(30);
        decision.restrictions = ['all'];
        await this.executeBan(context.userId, decision);
        break;

      case 'restrict':
        // 中高风险：自动限制功能
        decision.expiresAt = this.getDateAfterDays(7);
        decision.restrictions = this.determineRestrictions(assessment);
        await this.executeRestrict(context.userId, decision);
        break;

      case 'challenge':
        // 中风险：需要验证
        await this.recordChallenge(context.userId, assessment);
        break;

      case 'monitor':
        // 低风险：加强监控
        await this.updateMonitorLevel(context.userId, 'enhanced');
        break;

      case 'allow':
        // 安全：正常放行
        break;
    }

    // 记录自动处理日志
    await this.logAutoDecision(context, assessment, decision);

    return decision;
  }

  // ==================== 维度评估方法 ====================

  /**
   * 账户维度评估
   */
  private async assessAccountDimension(userId: number): Promise<DimensionScore> {
    const factors: ScoreFactor[] = [];
    let score = 0;

    try {
      // 获取账户信息
      const userResult = await this.db.execute(`
        SELECT 
          u.id, u.email, u.username, u.created_at, u.last_login_at,
          u.ban_status, u.is_verified,
          COALESCE(up.huo_coins, 0) as huo_coins,
          COALESCE(up.total_posts, 0) as total_posts,
          COALESCE(up.total_comments, 0) as total_comments
        FROM users u
        LEFT JOIN user_profiles up ON u.id = up.user_id
        WHERE u.id = ${userId}
      `);

      if (userResult.rows.length === 0) {
        return { score: 50, weight: DIMENSION_WEIGHTS.account, factors: [] };
      }

      const user = userResult.rows[0] as any;
      const now = new Date();
      const createdAt = new Date(user.created_at);
      const lastLoginAt = user.last_login_at ? new Date(user.last_login_at) : createdAt;
      const accountAge = Math.floor((now.getTime() - createdAt.getTime()) / (1000 * 60 * 60 * 24));

      // 1. 账户年龄评分（新账户风险高）
      const ageScore = this.calculateAgeScore(accountAge);
      factors.push({
        name: 'account_age',
        value: accountAge,
        contribution: ageScore,
        isAnomaly: accountAge < 1
      });
      score += ageScore;

      // 2. 验证状态
      const verifyScore = user.is_verified ? 0 : 10;
      factors.push({
        name: 'verification',
        value: user.is_verified ? 1 : 0,
        contribution: verifyScore,
        isAnomaly: !user.is_verified && accountAge > 30
      });
      score += verifyScore;

      // 3. 历史封禁记录
      const banScore = user.ban_status === 'banned' ? 30 : 0;
      factors.push({
        name: 'ban_history',
        value: user.ban_status === 'banned' ? 1 : 0,
        contribution: banScore,
        isAnomaly: user.ban_status === 'banned'
      });
      score += banScore;

      // 4. 邮箱风险（临时邮箱检测）
      const emailRisk = this.detectDisposableEmail(user.email);
      factors.push({
        name: 'email_risk',
        value: emailRisk ? 1 : 0,
        contribution: emailRisk ? 15 : 0,
        isAnomaly: emailRisk
      });
      score += emailRisk ? 15 : 0;

      // 5. 活跃度异常
      const daysSinceLogin = Math.floor((now.getTime() - lastLoginAt.getTime()) / (1000 * 60 * 60 * 24));
      const inactivityScore = daysSinceLogin > 90 ? 10 : 0;
      factors.push({
        name: 'inactivity',
        value: daysSinceLogin,
        contribution: inactivityScore,
        isAnomaly: daysSinceLogin > 180
      });
      score += inactivityScore;

    } catch (error) {
      console.error('Account assessment error:', error);
      score = 25; // 默认中等风险
    }

    return {
      score: Math.min(score, 100),
      weight: DIMENSION_WEIGHTS.account,
      factors
    };
  }

  /**
   * 行为维度评估
   */
  private async assessBehaviorDimension(userId: number): Promise<DimensionScore> {
    const factors: ScoreFactor[] = [];
    let score = 0;

    try {
      // 获取或建立行为基线
      const baseline = await this.getBehaviorBaseline(userId);
      
      // 获取近期行为统计
      const statsResult = await this.db.execute(`
        SELECT 
          COUNT(CASE WHEN created_at > NOW() - INTERVAL '24 hours' THEN 1 END) as posts_today,
          COUNT(CASE WHEN created_at > NOW() - INTERVAL '7 days' THEN 1 END) as posts_week,
          COUNT(*) as total_posts,
          AVG(LENGTH(content)) as avg_post_length
        FROM posts 
        WHERE user_id = ${userId}
      `);

      const commentsResult = await this.db.execute(`
        SELECT 
          COUNT(CASE WHEN created_at > NOW() - INTERVAL '24 hours' THEN 1 END) as comments_today,
          COUNT(*) as total_comments,
          AVG(LENGTH(content)) as avg_comment_length
        FROM comments 
        WHERE user_id = ${userId}
      `);

      const likesResult = await this.db.execute(`
        SELECT 
          COUNT(CASE WHEN created_at > NOW() - INTERVAL '24 hours' THEN 1 END) as likes_today
        FROM post_likes 
        WHERE user_id = ${userId}
      `);

      const postsToday = parseInt(String((statsResult.rows[0] as any)?.posts_today || 0));
      const commentsToday = parseInt(String((commentsResult.rows[0] as any)?.comments_today || 0));
      const likesToday = parseInt(String((likesResult.rows[0] as any)?.likes_today || 0));

      // 1. 发帖频率异常检测
      const postFreqScore = this.calculateFrequencyScore(
        postsToday,
        BEHAVIOR_THRESHOLDS.postsPerDay
      );
      factors.push({
        name: 'post_frequency',
        value: postsToday,
        contribution: postFreqScore,
        isAnomaly: postsToday > BEHAVIOR_THRESHOLDS.postsPerDay.critical
      });
      score += postFreqScore;

      // 2. 评论频率异常检测
      const commentFreqScore = this.calculateFrequencyScore(
        commentsToday,
        BEHAVIOR_THRESHOLDS.commentsPerDay
      );
      factors.push({
        name: 'comment_frequency',
        value: commentsToday,
        contribution: commentFreqScore,
        isAnomaly: commentsToday > BEHAVIOR_THRESHOLDS.commentsPerDay.critical
      });
      score += commentFreqScore;

      // 3. 点赞频率异常检测（刷赞行为）
      const likeFreqScore = this.calculateFrequencyScore(
        likesToday,
        BEHAVIOR_THRESHOLDS.likesPerDay
      );
      factors.push({
        name: 'like_frequency',
        value: likesToday,
        contribution: likeFreqScore,
        isAnomaly: likesToday > BEHAVIOR_THRESHOLDS.likesPerDay.critical
      });
      score += likeFreqScore;

      // 4. 行为时间模式分析
      const timePatternScore = await this.analyzeTimePattern(userId);
      factors.push({
        name: 'time_pattern',
        value: timePatternScore,
        contribution: timePatternScore,
        isAnomaly: timePatternScore > 20
      });
      score += timePatternScore;

      // 5. 互动分散度（是否只与特定用户互动）
      const dispersionScore = await this.analyzeInteractionDispersion(userId);
      factors.push({
        name: 'interaction_dispersion',
        value: dispersionScore,
        contribution: dispersionScore,
        isAnomaly: dispersionScore > 25
      });
      score += dispersionScore;

    } catch (error) {
      console.error('Behavior assessment error:', error);
      score = 15;
    }

    return {
      score: Math.min(score, 100),
      weight: DIMENSION_WEIGHTS.behavior,
      factors
    };
  }

  /**
   * 设备维度评估
   */
  private async assessDeviceDimension(context: UserContext): Promise<DimensionScore> {
    const factors: ScoreFactor[] = [];
    let score = 0;

    try {
      // 1. 多账户同设备检测
      if (context.fingerprint?.hash) {
        const sameDeviceResult = await this.db.execute(`
          SELECT COUNT(DISTINCT user_id) as user_count
          FROM aegis_device_logs
          WHERE device_hash = '${context.fingerprint.hash}'
          AND user_id != ${context.userId}
          AND created_at > NOW() - INTERVAL '30 days'
        `);

        const sameDeviceUsers = parseInt(String((sameDeviceResult.rows[0] as any)?.user_count || 0));
        const multiAccountScore = sameDeviceUsers > 0 ? Math.min(sameDeviceUsers * 15, 45) : 0;
        factors.push({
          name: 'multi_account_device',
          value: sameDeviceUsers,
          contribution: multiAccountScore,
          isAnomaly: sameDeviceUsers >= 3
        });
        score += multiAccountScore;
      }

      // 2. 设备变化检测
      const deviceChangeResult = await this.db.execute(`
        SELECT COUNT(DISTINCT device_hash) as device_count
        FROM aegis_device_logs
        WHERE user_id = ${context.userId}
        AND created_at > NOW() - INTERVAL '7 days'
      `);

      const deviceCount = parseInt(String((deviceChangeResult.rows[0] as any)?.device_count || 1));
      const deviceChangeScore = deviceCount > 3 ? Math.min((deviceCount - 3) * 10, 30) : 0;
      factors.push({
        name: 'device_variety',
        value: deviceCount,
        contribution: deviceChangeScore,
        isAnomaly: deviceCount > 5
      });
      score += deviceChangeScore;

      // 3. User-Agent异常检测
      if (context.userAgent) {
        const uaRisk = this.analyzeUserAgent(context.userAgent);
        factors.push({
          name: 'user_agent_risk',
          value: uaRisk,
          contribution: uaRisk,
          isAnomaly: uaRisk > 20
        });
        score += uaRisk;
      }

      // 4. 保存设备日志
      if (context.fingerprint?.hash) {
        await this.logDevice(context);
      }

    } catch (error) {
      console.error('Device assessment error:', error);
      score = 10;
    }

    return {
      score: Math.min(score, 100),
      weight: DIMENSION_WEIGHTS.device,
      factors
    };
  }

  /**
   * 内容维度评估
   */
  private async assessContentDimension(userId: number, content?: string): Promise<DimensionScore> {
    const factors: ScoreFactor[] = [];
    let score = 0;

    try {
      // 1. 内容质量分析（如果有新内容）
      if (content) {
        const contentAnalysis = this.analyzeContent(content);
        factors.push({
          name: 'content_quality',
          value: contentAnalysis.qualityScore,
          contribution: contentAnalysis.riskScore,
          isAnomaly: contentAnalysis.riskScore > 30
        });
        score += contentAnalysis.riskScore;

        // 2. 重复内容检测
        const duplicateScore = await this.detectDuplicateContent(userId, content);
        factors.push({
          name: 'content_duplicate',
          value: duplicateScore,
          contribution: duplicateScore,
          isAnomaly: duplicateScore > 25
        });
        score += duplicateScore;
      }

      // 3. 历史内容质量统计
      const contentStatsResult = await this.db.execute(`
        SELECT 
          COUNT(CASE WHEN status = 'rejected' THEN 1 END) as rejected_count,
          COUNT(CASE WHEN status = 'deleted' THEN 1 END) as deleted_count,
          COUNT(*) as total_count
        FROM posts 
        WHERE user_id = ${userId}
        AND created_at > NOW() - INTERVAL '30 days'
      `);

      const contentStats = contentStatsResult.rows[0] as any;
      if (contentStats && parseInt(contentStats.total_count) > 0) {
        const rejectRate = parseInt(contentStats.rejected_count) / parseInt(contentStats.total_count);
        const deleteRate = parseInt(contentStats.deleted_count) / parseInt(contentStats.total_count);
        
        const historyScore = Math.round((rejectRate + deleteRate) * 50);
        factors.push({
          name: 'content_history',
          value: historyScore,
          contribution: historyScore,
          isAnomaly: rejectRate > 0.3 || deleteRate > 0.5
        });
        score += historyScore;
      }

      // 4. 被举报统计
      const reportResult = await this.db.execute(`
        SELECT COUNT(*) as report_count
        FROM post_reports
        WHERE post_id IN (SELECT id FROM posts WHERE user_id = ${userId})
        AND created_at > NOW() - INTERVAL '30 days'
      `);

      const reportCount = parseInt(String((reportResult.rows[0] as any)?.report_count || 0));
      const reportScore = Math.min(reportCount * 8, 40);
      factors.push({
        name: 'report_history',
        value: reportCount,
        contribution: reportScore,
        isAnomaly: reportCount >= 3
      });
      score += reportScore;

    } catch (error) {
      console.error('Content assessment error:', error);
      score = 10;
    }

    return {
      score: Math.min(score, 100),
      weight: DIMENSION_WEIGHTS.content,
      factors
    };
  }

  /**
   * 网络维度评估
   */
  private async assessNetworkDimension(ipAddress: string, userId: number): Promise<DimensionScore> {
    const factors: ScoreFactor[] = [];
    let score = 0;

    try {
      // 1. IP风险检测
      const ipRisk = await this.analyzeIPRisk(ipAddress);
      factors.push({
        name: 'ip_risk',
        value: ipRisk.score,
        contribution: ipRisk.score,
        isAnomaly: ipRisk.score > 30
      });
      score += ipRisk.score;

      // 2. 同IP多账户检测
      const sameIpResult = await this.db.execute(`
        SELECT COUNT(DISTINCT user_id) as user_count
        FROM aegis_behavior_logs
        WHERE ip_address = '${ipAddress.replace(/'/g, "''")}'
        AND user_id != ${userId}
        AND created_at > NOW() - INTERVAL '7 days'
      `);

      const sameIpUsers = parseInt(String((sameIpResult.rows[0] as any)?.user_count || 0));
      const multiAccountIpScore = sameIpUsers > 0 ? Math.min(sameIpUsers * 12, 35) : 0;
      factors.push({
        name: 'multi_account_ip',
        value: sameIpUsers,
        contribution: multiAccountIpScore,
        isAnomaly: sameIpUsers >= 3
      });
      score += multiAccountIpScore;

      // 3. IP地理位置异常
      if (ipRisk.isVPN || ipRisk.isProxy || ipRisk.isTor) {
        const proxyScore = 25;
        factors.push({
          name: 'proxy_usage',
          value: 1,
          contribution: proxyScore,
          isAnomaly: true
        });
        score += proxyScore;
      }

      // 4. IP变化频率
      const ipChangeResult = await this.db.execute(`
        SELECT COUNT(DISTINCT ip_address) as ip_count
        FROM aegis_behavior_logs
        WHERE user_id = ${userId}
        AND created_at > NOW() - INTERVAL '24 hours'
      `);

      const ipCount = parseInt(String((ipChangeResult.rows[0] as any)?.ip_count || 1));
      const ipChangeScore = ipCount > 5 ? Math.min((ipCount - 5) * 8, 30) : 0;
      factors.push({
        name: 'ip_variety',
        value: ipCount,
        contribution: ipChangeScore,
        isAnomaly: ipCount > 10
      });
      score += ipChangeScore;

    } catch (error) {
      console.error('Network assessment error:', error);
      score = 10;
    }

    return {
      score: Math.min(score, 100),
      weight: DIMENSION_WEIGHTS.network,
      factors
    };
  }

  // ==================== 辅助方法 ====================

  private calculateAgeScore(days: number): number {
    if (days < 1) return 25;
    if (days < 7) return 15;
    if (days < 30) return 8;
    if (days < 90) return 3;
    return 0;
  }

  private detectDisposableEmail(email: string): boolean {
    const disposableDomains = [
      'tempmail', 'guerrillamail', '10minutemail', 'mailinator',
      'throwaway', 'fakeinbox', 'temp-mail', 'dispostable',
      'mailnesia', 'getairmail', 'yopmail', 'maildrop'
    ];
    const domain = email.split('@')[1]?.toLowerCase() || '';
    return disposableDomains.some(d => domain.includes(d));
  }

  private calculateFrequencyScore(value: number, thresholds: { normal: number; warning: number; critical: number }): number {
    if (value <= thresholds.normal) return 0;
    if (value <= thresholds.warning) return Math.round((value - thresholds.normal) / (thresholds.warning - thresholds.normal) * 15);
    if (value <= thresholds.critical) return Math.round(15 + (value - thresholds.warning) / (thresholds.critical - thresholds.warning) * 20);
    return Math.round(35 + Math.min((value - thresholds.critical) / thresholds.critical * 15, 15));
  }

  private async analyzeTimePattern(userId: number): Promise<number> {
    try {
      const result = await this.db.execute(`
        SELECT EXTRACT(HOUR FROM created_at) as hour, COUNT(*) as count
        FROM posts
        WHERE user_id = ${userId}
        AND created_at > NOW() - INTERVAL '7 days'
        GROUP BY hour
        ORDER BY count DESC
      `);

      if (result.rows.length < 3) return 0;

      const hours = result.rows.map((r: any) => parseInt(r.hour));
      // 检测是否只在特定时段活跃（可能是自动化脚本）
      const hourRange = Math.max(...hours) - Math.min(...hours);
      if (hourRange < 4 && result.rows.length === 1) {
        return 20; // 只在很短的时间窗口内活动
      }
      return 0;
    } catch {
      return 0;
    }
  }

  private async analyzeInteractionDispersion(userId: number): Promise<number> {
    try {
      const result = await this.db.execute(`
        SELECT COUNT(DISTINCT target_user_id) as unique_users
        FROM (
          SELECT user_id as target_user_id FROM comments WHERE post_id IN (SELECT id FROM posts WHERE user_id = ${userId})
          UNION
          SELECT user_id as target_user_id FROM post_likes WHERE post_id IN (SELECT id FROM posts WHERE user_id = ${userId})
        ) interactions
      `);

      const uniqueUsers = parseInt(String((result.rows[0] as any)?.unique_users || 0));
      // 如果互动用户数过少，可能是小号互刷
      if (uniqueUsers < 3) return 20;
      if (uniqueUsers < 5) return 10;
      return 0;
    } catch {
      return 0;
    }
  }

  private analyzeUserAgent(ua: string): number {
    let score = 0;
    
    // 检测无头浏览器
    if (ua.toLowerCase().includes('headless')) score += 30;
    
    // 检测自动化工具
    if (/selenium|phantomjs|puppeteer|playwright/i.test(ua)) score += 25;
    
    // 检测脚本工具
    if (/python|curl|wget|httpclient/i.test(ua)) score += 35;
    
    // 检测可疑的UA格式
    if (ua.length < 20 || ua.length > 500) score += 15;
    
    return Math.min(score, 40);
  }

  private analyzeContent(content: string): { qualityScore: number; riskScore: number } {
    if (!content || content.trim().length === 0) {
      return { qualityScore: 0, riskScore: 20 };
    }

    let riskScore = 0;
    const trimmed = content.trim();

    // 1. 垃圾内容检测
    if (/^[\p{Emoji}\s\p{P}]+$/u.test(trimmed)) riskScore += 15;
    if (/^(.)\1{4,}$/.test(trimmed)) riskScore += 20;
    if (trimmed.replace(/[\s\p{P}]/gu, '').length < 3) riskScore += 15;

    // 2. 广告关键词
    const adKeywords = ['加微信', '加QQ', '私聊', '代练', '代打', '刷钻', '外挂', 
      '代充', '便宜卖', '出售账号', '买号', '卖号', '兼职', '日赚', '月入', '点击链接'];
    if (adKeywords.some(kw => content.includes(kw))) riskScore += 30;

    // 3. 外链过多
    const linkCount = (content.match(/https?:\/\//g) || []).length;
    if (linkCount > 3) riskScore += linkCount * 5;

    // 4. 敏感词检测
    const sensitiveWords = ['傻逼', '操你', '妈的', '草泥马', '婊子', '强奸', '杀人'];
    for (const word of sensitiveWords) {
      if (content.includes(word)) riskScore += 25;
    }

    // 5. 质量分数（内容长度、多样性等）
    const qualityScore = Math.min(
      100,
      Math.floor(trimmed.length / 10) + 
      (trimmed.length > 50 ? 20 : 0) +
      (/[。！？，、；：""'']/.test(content) ? 10 : 0)
    );

    return { qualityScore, riskScore: Math.min(riskScore, 50) };
  }

  private async detectDuplicateContent(userId: number, content: string): Promise<number> {
    try {
      const contentHash = this.simpleHash(content);
      const result = await this.db.execute(`
        SELECT COUNT(*) as count
        FROM posts
        WHERE user_id = ${userId}
        AND created_at > NOW() - INTERVAL '24 hours'
        AND LENGTH(content) > 10
      `);

      const recentCount = parseInt(String((result.rows[0] as any)?.count || 0));
      if (recentCount < 3) return 0;

      // 简单的相似度检测：检查是否与最近的内容高度相似
      const recentResult = await this.db.execute(`
        SELECT content FROM posts
        WHERE user_id = ${userId}
        AND created_at > NOW() - INTERVAL '24 hours'
        ORDER BY created_at DESC
        LIMIT 5
      `);

      let duplicateCount = 0;
      for (const row of recentResult.rows) {
        const existingContent = (row as any).content || '';
        if (this.calculateSimilarity(content, existingContent) > 0.8) {
          duplicateCount++;
        }
      }

      return duplicateCount > 0 ? Math.min(duplicateCount * 15, 40) : 0;
    } catch {
      return 0;
    }
  }

  private simpleHash(str: string): string {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash;
    }
    return Math.abs(hash).toString(36);
  }

  private calculateSimilarity(str1: string, str2: string): number {
    if (!str1 || !str2) return 0;
    const s1 = str1.toLowerCase().trim();
    const s2 = str2.toLowerCase().trim();
    
    if (s1 === s2) return 1;
    if (s1.includes(s2) || s2.includes(s1)) return 0.9;
    
    // 简单的字符集相似度
    const set1 = new Set(s1.split(''));
    const set2 = new Set(s2.split(''));
    const intersection = new Set([...set1].filter(x => set2.has(x)));
    const union = new Set([...set1, ...set2]);
    
    return intersection.size / union.size;
  }

  private async analyzeIPRisk(ip: string): Promise<{
    score: number;
    isVPN: boolean;
    isProxy: boolean;
    isTor: boolean;
  }> {
    // 简化的IP风险评估（实际生产中可接入专业IP情报服务）
    let score = 0;
    let isVPN = false;
    let isProxy = false;
    let isTor = false;

    try {
      // 检查IP是否在黑名单中
      const blacklistResult = await this.db.execute(`
        SELECT reason FROM aegis_blacklist
        WHERE list_type = 'ip'
        AND target_value = '${ip.replace(/'/g, "''")}'
      `);
      
      if (blacklistResult.rows.length > 0) {
        score += 50;
      }

      // 检查IP是否在白名单中
      const whitelistResult = await this.db.execute(`
        SELECT 1 FROM aegis_whitelist
        WHERE list_type = 'ip'
        AND target_value = '${ip.replace(/'/g, "''")}'
      `);
      
      if (whitelistResult.rows.length > 0) {
        return { score: 0, isVPN: false, isProxy: false, isTor: false };
      }

      // 简化的VPN/代理检测（基于IP特征）
      // 内网IP
      if (ip.startsWith('10.') || ip.startsWith('192.168.') || ip.startsWith('172.')) {
        score = 0;
      }
    } catch {
      // 默认评分
      score = 10;
    }

    return { score: Math.min(score, 60), isVPN, isProxy, isTor };
  }

  private calculateConfidence(scores: DimensionScore[]): number {
    // 基于数据完整性和因子数量计算置信度
    const totalFactors = scores.reduce((sum, s) => sum + s.factors.length, 0);
    const avgFactorsPerDimension = totalFactors / scores.length;
    
    // 因子越多，置信度越高
    let confidence = Math.min(avgFactorsPerDimension / 5, 1) * 0.7;
    
    // 如果有高异常因子，提高置信度
    const anomalyCount = scores.reduce((sum, s) => 
      sum + s.factors.filter(f => f.isAnomaly).length, 0);
    if (anomalyCount > 0) {
      confidence += Math.min(anomalyCount * 0.1, 0.3);
    }

    return Math.round(confidence * 100) / 100;
  }

  private determineRiskLevel(score: number): RiskLevel {
    if (score < RISK_THRESHOLDS.low.min) return 'safe';
    if (score < RISK_THRESHOLDS.medium.min) return 'low';
    if (score < RISK_THRESHOLDS.high.min) return 'medium';
    if (score < RISK_THRESHOLDS.critical.min) return 'high';
    return 'critical';
  }

  private determineAutoAction(score: number, confidence: number): AutoAction {
    // 高置信度时，严格执行阈值
    const adjustedScore = confidence > 0.8 ? score : score * 0.9;
    
    if (adjustedScore < AUTO_ACTION_THRESHOLDS.monitor.min) return 'allow';
    if (adjustedScore < AUTO_ACTION_THRESHOLDS.challenge.min) return 'monitor';
    if (adjustedScore < AUTO_ACTION_THRESHOLDS.restrict.min) return 'challenge';
    if (adjustedScore < AUTO_ACTION_THRESHOLDS.ban.min) return 'restrict';
    return 'ban';
  }

  private collectReasons(scores: DimensionScore[]): string[] {
    const reasons: string[] = [];
    
    for (const score of scores) {
      for (const factor of score.factors) {
        if (factor.isAnomaly && factor.contribution > 5) {
          reasons.push(`${this.translateFactorName(factor.name)}(+${factor.contribution})`);
        }
      }
    }

    return reasons.slice(0, 10); // 最多返回10个原因
  }

  private translateFactorName(name: string): string {
    const map: Record<string, string> = {
      'account_age': '新注册账户',
      'verification': '未验证账户',
      'ban_history': '历史封禁记录',
      'email_risk': '可疑邮箱',
      'inactivity': '长期未活跃',
      'post_frequency': '发帖频率异常',
      'comment_frequency': '评论频率异常',
      'like_frequency': '点赞频率异常',
      'time_pattern': '时间模式异常',
      'interaction_dispersion': '互动分散度过低',
      'multi_account_device': '同设备多账户',
      'device_variety': '设备变化频繁',
      'user_agent_risk': '可疑User-Agent',
      'content_quality': '内容质量低',
      'content_duplicate': '重复内容',
      'content_history': '历史内容违规',
      'report_history': '被举报记录',
      'ip_risk': 'IP风险',
      'multi_account_ip': '同IP多账户',
      'proxy_usage': '使用代理/VPN',
      'ip_variety': 'IP变化频繁'
    };
    return map[name] || name;
  }

  private requiresHumanReview(score: number, confidence: number, level: RiskLevel): boolean {
    // 低置信度的高风险评分需要人工审核
    if (level === 'high' && confidence < 0.6) return true;
    // 中等风险的临界情况
    if (level === 'medium' && score > 55 && confidence < 0.7) return true;
    return false;
  }

  private async getBehaviorBaseline(userId: number): Promise<BehaviorBaseline | null> {
    try {
      const result = await this.db.execute(`
        SELECT * FROM aegis_behavior_baselines
        WHERE user_id = ${userId}
      `);
      return result.rows[0] as any || null;
    } catch {
      return null;
    }
  }

  private determineRestrictions(assessment: RiskAssessment): string[] {
    const restrictions: string[] = [];
    const factors = Object.values(assessment.dimensions).flatMap(d => d.factors);

    for (const factor of factors) {
      if (factor.name.includes('post') && factor.isAnomaly) restrictions.push('post');
      if (factor.name.includes('comment') && factor.isAnomaly) restrictions.push('comment');
      if (factor.name.includes('like') && factor.isAnomaly) restrictions.push('like');
    }

    return [...new Set(restrictions)];
  }

  private getDateAfterDays(days: number): Date {
    const date = new Date();
    date.setDate(date.getDate() + days);
    return date;
  }

  // ==================== 数据库操作 ====================

  // 表初始化已由 aegis-schema.ts 统一管理

  private async logAssessment(
    context: UserContext,
    action: string,
    score: number,
    level: RiskLevel,
    autoAction: AutoAction
  ): Promise<void> {
    try {
      await this.db.execute(`
        INSERT INTO aegis_behavior_logs (user_id, action, ip_address, risk_score, risk_level, auto_action)
        VALUES (${context.userId}, '${action}', '${context.ipAddress.replace(/'/g, "''")}', ${score}, '${level}', '${autoAction}')
      `);
    } catch (error) {
      console.error('Failed to log assessment:', error);
    }
  }

  private async logDevice(context: UserContext): Promise<void> {
    try {
      await this.db.execute(`
        INSERT INTO aegis_device_logs (user_id, device_hash, ip_address, user_agent, fingerprint_data)
        VALUES (
          ${context.userId},
          '${context.fingerprint?.hash || ''}',
          '${context.ipAddress.replace(/'/g, "''")}',
          ${context.userAgent ? `'${context.userAgent.replace(/'/g, "''")}'` : 'NULL'},
          ${context.fingerprint ? `'${JSON.stringify(context.fingerprint)}'` : 'NULL'}
        )
      `);
    } catch (error) {
      // 忽略重复插入错误
    }
  }

  private async executeBan(userId: number, decision: AutoDecision): Promise<void> {
    const expiresAt = decision.expiresAt ? `'${decision.expiresAt.toISOString()}'` : 'NULL';
    const isPermanent = decision.expiresAt ? false : true;

    await this.db.execute(`
      UPDATE users SET ban_status = 'banned' WHERE id = ${userId}
    `);

    await this.db.execute(`
      INSERT INTO aegis_auto_decisions (user_id, action, reason, risk_score, restrictions, expires_at)
      VALUES (${userId}, 'ban', '${decision.reason.replace(/'/g, "''")}', 0, ARRAY['all'], ${expiresAt})
    `);
  }

  private async executeRestrict(userId: number, decision: AutoDecision): Promise<void> {
    const restrictions = decision.restrictions || [];
    const expiresAt = decision.expiresAt ? `'${decision.expiresAt.toISOString()}'` : 'NULL';

    for (const restriction of restrictions) {
      await this.db.execute(`
        INSERT INTO aegis_user_restrictions (user_id, restriction_type, reason, is_permanent, expires_at, created_by)
        VALUES (${userId}, '${restriction}', '${decision.reason.replace(/'/g, "''")}', false, ${expiresAt}, 0)
      `);
    }

    await this.db.execute(`
      INSERT INTO aegis_auto_decisions (user_id, action, reason, restrictions, expires_at)
      VALUES (${userId}, 'restrict', '${decision.reason.replace(/'/g, "''")}', ARRAY['${restrictions.join("','")}'], ${expiresAt})
    `);
  }

  private async recordChallenge(userId: number, assessment: RiskAssessment): Promise<void> {
    await this.db.execute(`
      INSERT INTO aegis_auto_decisions (user_id, action, reason, risk_score, confidence)
      VALUES (${userId}, 'challenge', '${assessment.reasons.join('; ').replace(/'/g, "''")}', ${assessment.score}, ${assessment.confidence})
    `);
  }

  private async updateMonitorLevel(userId: number, level: string): Promise<void> {
    await this.db.execute(`
      INSERT INTO aegis_risk_profiles (user_id, risk_score, risk_level)
      VALUES (${userId}, 0, 'low')
      ON CONFLICT (user_id) DO UPDATE SET
        risk_level = 'medium',
        last_risk_event = NOW()
    `);
  }

  private async logAutoDecision(
    context: UserContext,
    assessment: RiskAssessment,
    decision: AutoDecision
  ): Promise<void> {
    try {
      const expiresAt = decision.expiresAt ? `'${decision.expiresAt.toISOString()}'` : 'NULL';
      const restrictions = decision.restrictions ? `ARRAY['${decision.restrictions.join("','")}']` : 'NULL';

      await this.db.execute(`
        INSERT INTO aegis_auto_decisions 
        (user_id, action, reason, risk_score, confidence, restrictions, expires_at, auto_processed)
        VALUES (
          ${context.userId},
          '${decision.action}',
          '${decision.reason.replace(/'/g, "''")}',
          ${assessment.score},
          ${assessment.confidence},
          ${restrictions},
          ${expiresAt},
          ${decision.autoProcessed}
        )
      `);
    } catch (error) {
      console.error('Failed to log auto decision:', error);
    }
  }
}

// 导出单例
export const aegisEngine = new AegisAutoEngine();

// ==================== 便捷方法 ====================

/**
 * 快速风险评估（用于API中间件）
 */
export async function quickRiskCheck(
  userId: number,
  action: string,
  ipAddress: string,
  userAgent?: string,
  content?: string
): Promise<{ allowed: boolean; action: AutoAction; message?: string }> {
  const engine = new AegisAutoEngine();
  
  const assessment = await engine.assessRisk(
    { userId, ipAddress, userAgent },
    action,
    content
  );

  // 允许和监控状态可以继续
  if (assessment.autoAction === 'allow' || assessment.autoAction === 'monitor') {
    return { allowed: true, action: assessment.autoAction };
  }

  // 需要验证码
  if (assessment.autoAction === 'challenge') {
    return { 
      allowed: true, 
      action: 'challenge',
      message: '请完成人机验证'
    };
  }

  // 自动限制或封禁
  if (assessment.autoAction === 'restrict' || assessment.autoAction === 'ban') {
    const decision = await engine.executeAutoDecision(
      { userId, ipAddress, userAgent },
      assessment
    );
    
    return { 
      allowed: false, 
      action: assessment.autoAction,
      message: decision.reason
    };
  }

  return { allowed: true, action: 'allow' };
}

/**
 * 批量风险评估
 */
export async function batchRiskAssessment(
  users: Array<{ userId: number; ipAddress: string }>
): Promise<Map<number, RiskAssessment>> {
  const results = new Map<number, RiskAssessment>();
  const engine = new AegisAutoEngine();

  for (const user of users) {
    const assessment = await engine.assessRisk(
      { userId: user.userId, ipAddress: user.ipAddress },
      'batch_check'
    );
    results.set(user.userId, assessment);
  }

  return results;
}
