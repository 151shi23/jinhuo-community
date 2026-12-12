/**
 * AEGIS 水军识别模块
 * Water Army / Astroturfing Detection Module
 * 
 * 核心能力：
 * 1. 批量注册检测 - 识别短时间内大量注册的账户
 * 2. 行为模式识别 - 识别水军特有的行为模式（固定时段活跃、内容模板化）
 * 3. 账户画像分析 - 分析账户特征（头像、昵称、资料完整度）
 * 4. 任务执行检测 - 识别执行特定任务的水军（刷帖、控评、带节奏）
 * 
 * 检测原理：
 * - 特征聚合分析
 * - 行为序列模式挖掘
 * - 时间窗口统计
 * - 多维度交叉验证
 */

import { getDb } from 'coze-coding-dev-sdk';
import { ensureAegisTables } from './aegis-schema';

// ==================== 类型定义 ====================

export interface WaterArmyDetectionResult {
  detected: boolean;
  waterArmyType: WaterArmyType;
  confidence: number;
  riskScore: number;
  features: WaterArmyFeatures;
  evidence: WaterArmyEvidence[];
  verificationLevel: number;
  passedVerification: boolean;
  recommendedAction: 'monitor' | 'restrict' | 'challenge' | 'ban';
}

export type WaterArmyType = 
  | 'batch_register'     // 批量注册
  | 'task_executor'      // 任务执行者
  | 'content_farmer'     // 内容农场
  | 'opinion_manipulator' // 舆论操控
  | 'follow_bot'         // 僵尸粉
  | 'engagement_bot';    // 互动机器人

export interface WaterArmyFeatures {
  // 账户特征
  accountAge: number;           // 账户年龄（天）
  profileCompleteness: number;  // 资料完整度
  avatarType: 'default' | 'custom' | 'stock';
  nicknamePattern: 'normal' | 'random' | 'template' | 'suspicious';
  
  // 行为特征
  activeHoursPattern: number[]; // 活跃时段分布
  actionFrequency: number;       // 行为频率
  actionDiversity: number;       // 行为多样性
  targetDiversity: number;       // 目标多样性
  
  // 内容特征
  avgContentLength: number;
  contentSimilarity: number;
  emojiUsageRate: number;
  linkUsageRate: number;
  
  // 社交特征
  followerCount: number;
  followingCount: number;
  followerFollowingRatio: number;
  interactionReciprocity: number; // 互动互惠度
  
  // 异常指标
  burstActivityScore: number;   // 突发活跃分数
  regularityScore: number;       // 规律性分数
  automationScore: number;       // 自动化分数
}

export interface WaterArmyEvidence {
  type: 'account' | 'behavior' | 'content' | 'timing' | 'network';
  description: string;
  severity: number;
  timestamp: Date;
  details: Record<string, any>;
}

export interface BatchRegisterCluster {
  clusterId: string;
  userCount: number;
  timeWindow: { start: Date; end: Date };
  commonFeatures: string[];
  ipAddresses: string[];
  deviceFingerprints: string[];
  confidence: number;
}

// ==================== 水军检测器 ====================

export class WaterArmyDetector {
  private db: any;
  private initialized: boolean = false;
  
  // 检测阈值
  private thresholds = {
    minActionFrequency: 50,        // 每日最小行为次数（超过此值可疑）
    maxActionDiversity: 0.3,       // 最大行为多样性（低于此值可疑）
    maxTargetDiversity: 0.2,       // 最大目标多样性（低于此值可疑）
    minContentSimilarity: 0.7,     // 内容相似度阈值
    maxRegularityScore: 0.8,       // 规律性阈值
    maxAutomationScore: 0.7,       // 自动化分数阈值
    confidenceThreshold: 0.85,     // 置信度阈值
    batchRegisterWindowHours: 24,  // 批量注册时间窗口
    batchRegisterMinCount: 5       // 批量注册最小数量
  };

  async initialize(): Promise<void> {
    if (this.initialized) return;
    this.db = await getDb();
    await ensureAegisTables();
    this.initialized = true;
  }

  /**
   * 核心方法：检测用户是否为水军
   */
  async detectWaterArmy(userId: number): Promise<WaterArmyDetectionResult> {
    await this.initialize();
    
    // 1. 提取用户特征
    const features = await this.extractFeatures(userId);
    
    // 2. 检测各类水军类型
    const detectionResults = await Promise.all([
      this.detectBatchRegister(userId, features),
      this.detectTaskExecutor(userId, features),
      this.detectContentFarmer(userId, features),
      this.detectOpinionManipulator(userId, features),
      this.detectFollowBot(userId, features),
      this.detectEngagementBot(userId, features)
    ]);
    
    // 3. 选择最高置信度的检测结果
    let bestResult = detectionResults[0];
    for (const result of detectionResults) {
      if (result.confidence > bestResult.confidence) {
        bestResult = result;
      }
    }
    
    // 4. 多级验证
    const verification = await this.multiLevelVerification(
      userId,
      bestResult.waterArmyType,
      features,
      bestResult.evidence,
      bestResult.confidence
    );
    
    // 5. 确定最终结果
    const detected = verification.passed && 
                     verification.finalConfidence >= this.thresholds.confidenceThreshold;
    
    // 6. 计算风险分数
    const riskScore = this.calculateRiskScore(features, bestResult.evidence);
    
    // 7. 确定推荐操作
    const recommendedAction = this.determineRecommendedAction(riskScore, verification.finalConfidence);
    
    // 8. 记录检测结果
    if (detected) {
      await this.recordDetection(userId, bestResult.waterArmyType, features, bestResult.evidence, verification.finalConfidence);
    }
    
    return {
      detected,
      waterArmyType: bestResult.waterArmyType,
      confidence: verification.finalConfidence,
      riskScore,
      features,
      evidence: bestResult.evidence,
      verificationLevel: verification.level,
      passedVerification: verification.passed,
      recommendedAction
    };
  }

  /**
   * 提取用户特征
   */
  private async extractFeatures(userId: number): Promise<WaterArmyFeatures> {
    // 默认特征值
    const defaultFeatures: WaterArmyFeatures = {
      accountAge: 0,
      profileCompleteness: 0,
      avatarType: 'default',
      nicknamePattern: 'normal',
      activeHoursPattern: new Array(24).fill(0),
      actionFrequency: 0,
      actionDiversity: 0,
      targetDiversity: 0,
      avgContentLength: 0,
      contentSimilarity: 0,
      emojiUsageRate: 0,
      linkUsageRate: 0,
      followerCount: 0,
      followingCount: 0,
      followerFollowingRatio: 0,
      interactionReciprocity: 0,
      burstActivityScore: 0,
      regularityScore: 0,
      automationScore: 0
    };
    
    try {
      // 获取账户基本信息
      const accountInfo = await this.getAccountInfo(userId);
      defaultFeatures.accountAge = accountInfo.age;
      defaultFeatures.profileCompleteness = accountInfo.profileCompleteness;
      defaultFeatures.avatarType = accountInfo.avatarType;
      defaultFeatures.nicknamePattern = accountInfo.nicknamePattern;
      
      // 获取行为统计
      const behaviorStats = await this.getBehaviorStats(userId);
      defaultFeatures.activeHoursPattern = behaviorStats.activeHoursPattern;
      defaultFeatures.actionFrequency = behaviorStats.actionFrequency;
      defaultFeatures.actionDiversity = behaviorStats.actionDiversity;
      defaultFeatures.targetDiversity = behaviorStats.targetDiversity;
      
      // 获取内容特征
      const contentFeatures = await this.getContentFeatures(userId);
      defaultFeatures.avgContentLength = contentFeatures.avgLength;
      defaultFeatures.contentSimilarity = contentFeatures.similarity;
      defaultFeatures.emojiUsageRate = contentFeatures.emojiRate;
      defaultFeatures.linkUsageRate = contentFeatures.linkRate;
      
      // 获取社交特征
      const socialFeatures = await this.getSocialFeatures(userId);
      defaultFeatures.followerCount = socialFeatures.followers;
      defaultFeatures.followingCount = socialFeatures.following;
      defaultFeatures.followerFollowingRatio = socialFeatures.ratio;
      defaultFeatures.interactionReciprocity = socialFeatures.reciprocity;
      
      // 计算异常指标
      defaultFeatures.burstActivityScore = this.calculateBurstScore(behaviorStats);
      defaultFeatures.regularityScore = this.calculateRegularityScore(behaviorStats);
      defaultFeatures.automationScore = this.calculateAutomationScore(behaviorStats, contentFeatures);
      
    } catch (error) {
      console.log('[AEGIS] Feature extraction error:', error);
    }
    
    return defaultFeatures;
  }

  /**
   * 检测批量注册
   */
  private async detectBatchRegister(
    userId: number,
    features: WaterArmyFeatures
  ): Promise<{ waterArmyType: WaterArmyType; confidence: number; evidence: WaterArmyEvidence[] }> {
    const evidence: WaterArmyEvidence[] = [];
    let confidence = 0;
    
    try {
      // 查找同一时间窗口内注册的用户
      const result = await this.db.execute(`
        WITH user_reg AS (
          SELECT created_at
          FROM users
          WHERE id = ?
        )
        SELECT 
          u.id,
          u.created_at,
          u.ip_address,
          bl.device_fingerprint
        FROM users u
        LEFT JOIN aegis_behavior_logs bl ON u.id = bl.user_id AND bl.action = 'register'
        WHERE u.created_at BETWEEN (SELECT created_at - INTERVAL '24 hours' FROM user_reg)
                               AND (SELECT created_at + INTERVAL '24 hours' FROM user_reg)
        AND u.id != ?
      `, [userId, userId]);
      
      if (result.rows && result.rows.length >= this.thresholds.batchRegisterMinCount) {
        // 分析共同特征
        const cluster = this.analyzeBatchCluster(result.rows);
        
        if (cluster.confidence > 0.5) {
          confidence = cluster.confidence;
          
          evidence.push({
            type: 'account',
            description: `发现批量注册集群：${result.rows.length + 1}个账户在24小时内注册`,
            severity: 0.8,
            timestamp: new Date(),
            details: { 
              clusterSize: result.rows.length + 1,
              commonIPs: cluster.ipAddresses?.slice(0, 5)
            }
          });
          
          if (cluster.deviceFingerprints && cluster.deviceFingerprints.length > 0) {
            evidence.push({
              type: 'network',
              description: `${cluster.deviceFingerprints.length}个账户共享设备指纹`,
              severity: 0.7,
              timestamp: new Date(),
              details: { deviceCount: cluster.deviceFingerprints.length }
            });
          }
        }
      }
      
      // 检查账户年龄与活跃度不匹配
      if (features.accountAge < 7 && features.actionFrequency > 100) {
        confidence += 0.3;
        evidence.push({
          type: 'behavior',
          description: `新账户异常活跃：${features.accountAge}天账户日活跃${Math.round(features.actionFrequency)}次`,
          severity: 0.6,
          timestamp: new Date(),
          details: { accountAge: features.accountAge, frequency: features.actionFrequency }
        });
      }
      
    } catch (error) {
      console.log('[AEGIS] Batch register detection error:', error);
    }
    
    return {
      waterArmyType: 'batch_register',
      confidence: Math.min(1, confidence),
      evidence
    };
  }

  /**
   * 检测任务执行者
   */
  private async detectTaskExecutor(
    userId: number,
    features: WaterArmyFeatures
  ): Promise<{ waterArmyType: WaterArmyType; confidence: number; evidence: WaterArmyEvidence[] }> {
    const evidence: WaterArmyEvidence[] = [];
    let confidence = 0;
    
    // 任务执行者特征：
    // 1. 行为多样性低（只做特定任务）
    // 2. 目标多样性低（只针对特定内容）
    // 3. 规律性高（固定时间执行）
    
    if (features.actionDiversity < this.thresholds.maxActionDiversity) {
      confidence += 0.3;
      evidence.push({
        type: 'behavior',
        description: `行为多样性异常低：${features.actionDiversity.toFixed(2)}（正常应>0.3）`,
        severity: 0.5,
        timestamp: new Date(),
        details: { actionDiversity: features.actionDiversity }
      });
    }
    
    if (features.targetDiversity < this.thresholds.maxTargetDiversity) {
      confidence += 0.3;
      evidence.push({
        type: 'behavior',
        description: `目标多样性异常低：${features.targetDiversity.toFixed(2)}（正常应>0.2）`,
        severity: 0.5,
        timestamp: new Date(),
        details: { targetDiversity: features.targetDiversity }
      });
    }
    
    if (features.regularityScore > this.thresholds.maxRegularityScore) {
      confidence += 0.3;
      evidence.push({
        type: 'timing',
        description: `行为规律性异常高：${features.regularityScore.toFixed(2)}（疑似自动化）`,
        severity: 0.6,
        timestamp: new Date(),
        details: { regularityScore: features.regularityScore }
      });
    }
    
    // 检查特定任务模式
    const taskPattern = await this.detectTaskPattern(userId);
    if (taskPattern.detected) {
      confidence += 0.2;
      evidence.push({
        type: 'behavior',
        description: `检测到任务执行模式：${taskPattern.pattern}`,
        severity: 0.7,
        timestamp: new Date(),
        details: taskPattern.details
      });
    }
    
    return {
      waterArmyType: 'task_executor',
      confidence: Math.min(1, confidence),
      evidence
    };
  }

  /**
   * 检测内容农场
   */
  private async detectContentFarmer(
    userId: number,
    features: WaterArmyFeatures
  ): Promise<{ waterArmyType: WaterArmyType; confidence: number; evidence: WaterArmyEvidence[] }> {
    const evidence: WaterArmyEvidence[] = [];
    let confidence = 0;
    
    // 内容农场特征：
    // 1. 高发帖频率
    // 2. 内容相似度高
    // 3. 平均内容长度短
    
    if (features.actionFrequency > this.thresholds.minActionFrequency) {
      confidence += 0.2;
      evidence.push({
        type: 'behavior',
        description: `发帖频率异常高：日发${Math.round(features.actionFrequency)}次`,
        severity: 0.5,
        timestamp: new Date(),
        details: { frequency: features.actionFrequency }
      });
    }
    
    if (features.contentSimilarity > this.thresholds.minContentSimilarity) {
      confidence += 0.4;
      evidence.push({
        type: 'content',
        description: `内容相似度异常高：${(features.contentSimilarity * 100).toFixed(1)}%`,
        severity: 0.7,
        timestamp: new Date(),
        details: { similarity: features.contentSimilarity }
      });
    }
    
    if (features.avgContentLength < 20 && features.actionFrequency > 20) {
      confidence += 0.2;
      evidence.push({
        type: 'content',
        description: `内容过短且高频：平均${features.avgContentLength}字符`,
        severity: 0.4,
        timestamp: new Date(),
        details: { avgLength: features.avgContentLength }
      });
    }
    
    return {
      waterArmyType: 'content_farmer',
      confidence: Math.min(1, confidence),
      evidence
    };
  }

  /**
   * 检测舆论操控
   */
  private async detectOpinionManipulator(
    userId: number,
    features: WaterArmyFeatures
  ): Promise<{ waterArmyType: WaterArmyType; confidence: number; evidence: WaterArmyEvidence[] }> {
    const evidence: WaterArmyEvidence[] = [];
    let confidence = 0;
    
    // 舆论操控特征：
    // 1. 针对特定话题高频评论
    // 2. 立场高度一致
    // 3. 与其他水军协同
    
    try {
      // 检查是否针对特定帖子高频操作
      const targetResult = await this.db.execute(`
        SELECT 
          target_id,
          COUNT(*) as count
        FROM aegis_behavior_logs
        WHERE user_id = ?
        AND action IN ('comment_create', 'like')
        AND created_at > NOW() - INTERVAL '7 days'
        GROUP BY target_id
        ORDER BY count DESC
        LIMIT 5
      `, [userId]);
      
      if (targetResult.rows && targetResult.rows.length > 0) {
        const topTarget = targetResult.rows[0] as any;
        if (parseInt(topTarget.count) > 20) {
          confidence += 0.3;
          evidence.push({
            type: 'behavior',
            description: `对单一目标高频操作：${topTarget.count}次`,
            severity: 0.6,
            timestamp: new Date(),
            details: { targetId: topTarget.target_id, count: topTarget.count }
          });
        }
      }
      
      // 检查评论情感一致性
      const sentimentResult = await this.db.execute(`
        SELECT 
          content
        FROM aegis_behavior_logs
        WHERE user_id = ?
        AND action = 'comment_create'
        AND content IS NOT NULL
        AND created_at > NOW() - INTERVAL '30 days'
        LIMIT 50
      `, [userId]);
      
      if (sentimentResult.rows && sentimentResult.rows.length >= 5) {
        const sentimentScore = this.analyzeSentimentConsistency(
          sentimentResult.rows.map((r: any) => r.content)
        );
        
        if (sentimentScore > 0.8) {
          confidence += 0.3;
          evidence.push({
            type: 'content',
            description: `评论立场高度一致：${(sentimentScore * 100).toFixed(1)}%`,
            severity: 0.5,
            timestamp: new Date(),
            details: { sentimentScore }
          });
        }
      }
      
    } catch (error) {
      console.log('[AEGIS] Opinion manipulator detection error:', error);
    }
    
    return {
      waterArmyType: 'opinion_manipulator',
      confidence: Math.min(1, confidence),
      evidence
    };
  }

  /**
   * 检测僵尸粉
   */
  private async detectFollowBot(
    userId: number,
    features: WaterArmyFeatures
  ): Promise<{ waterArmyType: WaterArmyType; confidence: number; evidence: WaterArmyEvidence[] }> {
    const evidence: WaterArmyEvidence[] = [];
    let confidence = 0;
    
    // 僵尸粉特征：
    // 1. 关注数远大于粉丝数
    // 2. 无实际互动
    // 3. 资料不完整
    
    if (features.followerFollowingRatio < 0.1 && features.followingCount > 50) {
      confidence += 0.4;
      evidence.push({
        type: 'account',
        description: `关注/粉丝比例异常：${features.followerFollowingRatio.toFixed(2)}`,
        severity: 0.6,
        timestamp: new Date(),
        details: { 
          followers: features.followerCount,
          following: features.followingCount,
          ratio: features.followerFollowingRatio
        }
      });
    }
    
    if (features.profileCompleteness < 0.3) {
      confidence += 0.2;
      evidence.push({
        type: 'account',
        description: `资料完整度过低：${(features.profileCompleteness * 100).toFixed(1)}%`,
        severity: 0.4,
        timestamp: new Date(),
        details: { completeness: features.profileCompleteness }
      });
    }
    
    if (features.avatarType === 'default') {
      confidence += 0.1;
      evidence.push({
        type: 'account',
        description: '使用默认头像',
        severity: 0.2,
        timestamp: new Date(),
        details: {}
      });
    }
    
    if (features.actionFrequency < 1 && features.accountAge > 30) {
      confidence += 0.3;
      evidence.push({
        type: 'behavior',
        description: '长期无活跃行为',
        severity: 0.5,
        timestamp: new Date(),
        details: { accountAge: features.accountAge, frequency: features.actionFrequency }
      });
    }
    
    return {
      waterArmyType: 'follow_bot',
      confidence: Math.min(1, confidence),
      evidence
    };
  }

  /**
   * 检测互动机器人
   */
  private async detectEngagementBot(
    userId: number,
    features: WaterArmyFeatures
  ): Promise<{ waterArmyType: WaterArmyType; confidence: number; evidence: WaterArmyEvidence[] }> {
    const evidence: WaterArmyEvidence[] = [];
    let confidence = 0;
    
    // 互动机器人特征：
    // 1. 自动化分数高
    // 2. 互动时间规律
    // 3. 互动间隔固定
    
    if (features.automationScore > this.thresholds.maxAutomationScore) {
      confidence += 0.4;
      evidence.push({
        type: 'timing',
        description: `自动化特征明显：分数${features.automationScore.toFixed(2)}`,
        severity: 0.7,
        timestamp: new Date(),
        details: { automationScore: features.automationScore }
      });
    }
    
    // 检查互动间隔规律性
    const intervalRegularity = await this.checkIntervalRegularity(userId);
    if (intervalRegularity.score > 0.8) {
      confidence += 0.3;
      evidence.push({
        type: 'timing',
        description: `互动间隔高度规律：${(intervalRegularity.score * 100).toFixed(1)}%`,
        severity: 0.6,
        timestamp: new Date(),
        details: { 
          regularity: intervalRegularity.score,
          avgInterval: intervalRegularity.avgInterval
        }
      });
    }
    
    return {
      waterArmyType: 'engagement_bot',
      confidence: Math.min(1, confidence),
      evidence
    };
  }

  /**
   * 多级验证
   */
  private async multiLevelVerification(
    userId: number,
    waterArmyType: WaterArmyType,
    features: WaterArmyFeatures,
    evidence: WaterArmyEvidence[],
    confidence: number
  ): Promise<{ passed: boolean; level: number; finalConfidence: number }> {
    let level = 0;
    let finalConfidence = confidence;
    
    // Level 1: 基础特征验证
    if (evidence.length >= 2) {
      level = 1;
      
      // Level 2: 行为历史验证
      const historyValid = await this.verifyBehaviorHistory(userId);
      if (historyValid) {
        level = 2;
        
        // Level 3: 社交关系验证
        const socialValid = await this.verifySocialRelations(userId, features);
        if (socialValid) {
          level = 3;
          
          // Level 4: 内容质量验证
          const contentValid = await this.verifyContentQuality(userId);
          if (contentValid) {
            level = 4;
            finalConfidence = Math.min(1, confidence * 1.1);
          } else {
            finalConfidence = confidence * 0.9;
          }
        } else {
          finalConfidence = confidence * 0.8;
        }
      } else {
        finalConfidence = confidence * 0.7;
      }
    }
    
    // 需要至少3级验证通过
    const passed = level >= 3 && finalConfidence >= this.thresholds.confidenceThreshold;
    
    return { passed, level, finalConfidence };
  }

  // ==================== 辅助方法 ====================

  private async getAccountInfo(userId: number): Promise<{
    age: number;
    profileCompleteness: number;
    avatarType: 'default' | 'custom' | 'stock';
    nicknamePattern: 'normal' | 'random' | 'template' | 'suspicious';
  }> {
    try {
      const result = await this.db.execute(`
        SELECT 
          id, username, avatar, created_at,
          CASE WHEN bio IS NULL THEN 0 ELSE 1 END as has_bio,
          CASE WHEN email IS NULL THEN 0 ELSE 1 END as has_email
        FROM users
        WHERE id = ?
      `, [userId]);
      
      if (result.rows && result.rows.length > 0) {
        const user = result.rows[0] as any;
        const age = Math.floor((Date.now() - new Date(user.created_at).getTime()) / (1000 * 60 * 60 * 24));
        
        // 计算资料完整度
        let completeness = 0;
        if (user.avatar) completeness += 0.3;
        if (user.has_bio) completeness += 0.3;
        if (user.has_email) completeness += 0.2;
        if (user.username && user.username.length > 2) completeness += 0.2;
        
        // 分析头像类型
        let avatarType: 'default' | 'custom' | 'stock' = 'default';
        if (user.avatar) {
          avatarType = 'custom';
          // 可以添加更多判断逻辑检测是否为网络头像
        }
        
        // 分析昵称模式
        let nicknamePattern: 'normal' | 'random' | 'template' | 'suspicious' = 'normal';
        if (user.username) {
          if (/^[a-zA-Z0-9]{8,}$/.test(user.username)) {
            nicknamePattern = 'random';
          } else if (/用户\d+|user\d+|会员\d+/.test(user.username)) {
            nicknamePattern = 'template';
          }
        }
        
        return {
          age,
          profileCompleteness: completeness,
          avatarType,
          nicknamePattern
        };
      }
    } catch (error) {
      console.log('[AEGIS] Get account info error:', error);
    }
    
    return {
      age: 0,
      profileCompleteness: 0,
      avatarType: 'default',
      nicknamePattern: 'normal'
    };
  }

  private async getBehaviorStats(userId: number): Promise<{
    activeHoursPattern: number[];
    actionFrequency: number;
    actionDiversity: number;
    targetDiversity: number;
    rawActions: any[];
  }> {
    const activeHoursPattern = new Array(24).fill(0);
    const actionTypes = new Map<string, number>();
    const targets = new Set<number>();
    let totalActions = 0;
    const rawActions: any[] = [];
    
    try {
      const result = await this.db.execute(`
        SELECT 
          action,
          target_id,
          EXTRACT(HOUR FROM created_at) as hour,
          created_at
        FROM aegis_behavior_logs
        WHERE user_id = ?
        AND created_at > NOW() - INTERVAL '7 days'
        ORDER BY created_at
      `, [userId]);
      
      if (result.rows) {
        totalActions = result.rows.length;
        
        for (const row of result.rows) {
          const hour = parseInt((row as any).hour);
          activeHoursPattern[hour]++;
          
          const action = (row as any).action;
          actionTypes.set(action, (actionTypes.get(action) || 0) + 1);
          
          if ((row as any).target_id) {
            targets.add((row as any).target_id);
          }
          
          rawActions.push(row);
        }
      }
    } catch (error) {
      console.log('[AEGIS] Get behavior stats error:', error);
    }
    
    // 计算行为多样性（熵）
    const actionDiversity = this.calculateDiversity(actionTypes);
    
    // 计算目标多样性
    const targetDiversity = totalActions > 0 ? targets.size / totalActions : 0;
    
    // 计算日频率
    const actionFrequency = totalActions / 7;
    
    return {
      activeHoursPattern,
      actionFrequency,
      actionDiversity,
      targetDiversity,
      rawActions
    };
  }

  private async getContentFeatures(userId: number): Promise<{
    avgLength: number;
    similarity: number;
    emojiRate: number;
    linkRate: number;
  }> {
    try {
      const result = await this.db.execute(`
        SELECT content
        FROM aegis_behavior_logs
        WHERE user_id = ?
        AND action IN ('post_create', 'comment_create')
        AND content IS NOT NULL
        AND created_at > NOW() - INTERVAL '30 days'
        LIMIT 100
      `, [userId]);
      
      if (result.rows && result.rows.length > 0) {
        const contents = result.rows.map((r: any) => r.content || '');
        
        // 平均长度
        const avgLength = contents.reduce((sum: number, c: string) => sum + c.length, 0) / contents.length;
        
        // 内容相似度
        const similarity = this.calculateContentSimilarity(contents);
        
        // 表情使用率
        const emojiPattern = /[\u{1F600}-\u{1F64F}]|[\u{1F300}-\u{1F5FF}]|[\u{1F680}-\u{1F6FF}]|[\u{1F1E0}-\u{1F1FF}]/gu;
        const contentWithEmoji = contents.filter((c: string) => emojiPattern.test(c)).length;
        const emojiRate = contentWithEmoji / contents.length;
        
        // 链接使用率
        const linkPattern = /https?:\/\/[^\s]+/g;
        const contentWithLink = contents.filter((c: string) => linkPattern.test(c)).length;
        const linkRate = contentWithLink / contents.length;
        
        return { avgLength, similarity, emojiRate, linkRate };
      }
    } catch (error) {
      console.log('[AEGIS] Get content features error:', error);
    }
    
    return { avgLength: 0, similarity: 0, emojiRate: 0, linkRate: 0 };
  }

  private async getSocialFeatures(userId: number): Promise<{
    followers: number;
    following: number;
    ratio: number;
    reciprocity: number;
  }> {
    try {
      const result = await this.db.execute(`
        SELECT 
          (SELECT COUNT(*) FROM user_follows WHERE following_id = ?) as followers,
          (SELECT COUNT(*) FROM user_follows WHERE follower_id = ?) as following
      `, [userId, userId]);
      
      if (result.rows && result.rows.length > 0) {
        const followers = parseInt((result.rows[0] as any).followers || 0);
        const following = parseInt((result.rows[0] as any).following || 0);
        const ratio = following > 0 ? followers / following : followers > 0 ? 1 : 0;
        
        return { followers, following, ratio, reciprocity: 0 };
      }
    } catch (error) {
      console.log('[AEGIS] Get social features error:', error);
    }
    
    return { followers: 0, following: 0, ratio: 0, reciprocity: 0 };
  }

  private calculateDiversity(counts: Map<string, number>): number {
    const total = Array.from(counts.values()).reduce((a, b) => a + b, 0);
    if (total === 0) return 0;
    
    let entropy = 0;
    counts.forEach(count => {
      const p = count / total;
      if (p > 0) {
        entropy -= p * Math.log2(p);
      }
    });
    
    // 归一化到0-1
    const maxEntropy = Math.log2(counts.size);
    return maxEntropy > 0 ? entropy / maxEntropy : 0;
  }

  private calculateBurstScore(stats: { actionFrequency: number; activeHoursPattern: number[] }): number {
    // 计算活跃时段的集中度
    const maxHour = Math.max(...stats.activeHoursPattern);
    const total = stats.activeHoursPattern.reduce((a, b) => a + b, 0);
    
    if (total === 0) return 0;
    
    // 如果大部分活动集中在少数时段，分数高
    return maxHour / total;
  }

  private calculateRegularityScore(stats: { activeHoursPattern: number[] }): number {
    // 计算活跃时段的标准差
    const pattern = stats.activeHoursPattern;
    const total = pattern.reduce((a, b) => a + b, 0);
    
    if (total === 0) return 0;
    
    // 归一化
    const normalized = pattern.map(p => p / total);
    
    // 计算熵（越低越规律）
    let entropy = 0;
    normalized.forEach(p => {
      if (p > 0) {
        entropy -= p * Math.log2(p);
      }
    });
    
    // 反转：熵越低，规律性越高
    const maxEntropy = Math.log2(24);
    return maxEntropy > 0 ? 1 - (entropy / maxEntropy) : 0;
  }

  private calculateAutomationScore(
    stats: { actionFrequency: number; actionDiversity: number },
    content: { similarity: number }
  ): number {
    // 综合评估自动化可能性
    let score = 0;
    
    // 高频率 + 低多样性 = 高自动化可能
    if (stats.actionFrequency > 50) score += 0.3;
    if (stats.actionDiversity < 0.3) score += 0.3;
    if (content.similarity > 0.7) score += 0.4;
    
    return score;
  }

  private analyzeBatchCluster(rows: any[]): BatchRegisterCluster {
    const ipAddresses: string[] = [];
    const deviceFingerprints: string[] = [];
    
    rows.forEach(row => {
      if (row.ip_address) ipAddresses.push(row.ip_address);
      if (row.device_fingerprint) deviceFingerprints.push(row.device_fingerprint);
    });
    
    // 检查IP聚集
    const ipCounts = new Map<string, number>();
    ipAddresses.forEach(ip => {
      ipCounts.set(ip, (ipCounts.get(ip) || 0) + 1);
    });
    
    const maxIpCount = Math.max(...Array.from(ipCounts.values()), 0);
    const ipConcentration = ipAddresses.length > 0 ? maxIpCount / ipAddresses.length : 0;
    
    // 检查设备聚集
    const deviceCounts = new Map<string, number>();
    deviceFingerprints.forEach(df => {
      deviceCounts.set(df, (deviceCounts.get(df) || 0) + 1);
    });
    
    const maxDeviceCount = Math.max(...Array.from(deviceCounts.values()), 0);
    const deviceConcentration = deviceFingerprints.length > 0 ? maxDeviceCount / deviceFingerprints.length : 0;
    
    // 计算置信度
    const confidence = Math.max(ipConcentration, deviceConcentration);
    
    return {
      clusterId: `cluster_${Date.now()}`,
      userCount: rows.length,
      timeWindow: { start: new Date(), end: new Date() },
      commonFeatures: [],
      ipAddresses: Array.from(new Set(ipAddresses)),
      deviceFingerprints: Array.from(new Set(deviceFingerprints)),
      confidence
    };
  }

  private async detectTaskPattern(userId: number): Promise<{ detected: boolean; pattern: string; details: any }> {
    try {
      const result = await this.db.execute(`
        SELECT 
          action,
          target_id,
          DATE(created_at) as date,
          COUNT(*) as count
        FROM aegis_behavior_logs
        WHERE user_id = ?
        AND created_at > NOW() - INTERVAL '7 days'
        GROUP BY action, target_id, DATE(created_at)
        ORDER BY date, count DESC
      `, [userId]);
      
      if (result.rows && result.rows.length > 0) {
        // 检查是否有重复的任务模式
        const patterns = new Map<string, number>();
        
        result.rows.forEach((row: any) => {
          const key = `${row.action}_${row.target_id || 'none'}`;
          patterns.set(key, (patterns.get(key) || 0) + 1);
        });
        
        // 如果某个模式重复多次
        for (const [pattern, count] of patterns) {
          if (count >= 3) {
            return {
              detected: true,
              pattern: `重复执行: ${pattern}`,
              details: { pattern, repeatCount: count }
            };
          }
        }
      }
    } catch (error) {
      console.log('[AEGIS] Task pattern detection error:', error);
    }
    
    return { detected: false, pattern: '', details: {} };
  }

  private calculateContentSimilarity(contents: string[]): number {
    if (contents.length < 2) return 0;
    
    let totalSimilarity = 0;
    let comparisons = 0;
    
    // 采样比较（避免O(n²)复杂度）
    const sampleSize = Math.min(contents.length, 20);
    for (let i = 0; i < sampleSize; i++) {
      for (let j = i + 1; j < sampleSize; j++) {
        const sim = this.textSimilarity(contents[i], contents[j]);
        totalSimilarity += sim;
        comparisons++;
      }
    }
    
    return comparisons > 0 ? totalSimilarity / comparisons : 0;
  }

  private textSimilarity(text1: string, text2: string): number {
    if (!text1 || !text2) return 0;
    
    const words1 = new Set(text1.toLowerCase().split(/\s+/));
    const words2 = new Set(text2.toLowerCase().split(/\s+/));
    
    const intersection = new Set([...words1].filter(x => words2.has(x)));
    const union = new Set([...words1, ...words2]);
    
    return union.size > 0 ? intersection.size / union.size : 0;
  }

  private analyzeSentimentConsistency(contents: string[]): number {
    // 简化的情感一致性分析
    // 实际应用中可以使用NLP模型
    const positiveWords = ['好', '棒', '支持', '赞', '优秀', '厉害'];
    const negativeWords = ['差', '烂', '反对', '垃圾', '垃圾', '恶心'];
    
    let positiveCount = 0;
    let negativeCount = 0;
    
    contents.forEach(content => {
      const hasPositive = positiveWords.some(w => content.includes(w));
      const hasNegative = negativeWords.some(w => content.includes(w));
      
      if (hasPositive) positiveCount++;
      if (hasNegative) negativeCount++;
    });
    
    const total = positiveCount + negativeCount;
    if (total === 0) return 0;
    
    // 如果情感高度一致
    return Math.max(positiveCount, negativeCount) / total;
  }

  private async checkIntervalRegularity(userId: number): Promise<{ score: number; avgInterval: number }> {
    try {
      const result = await this.db.execute(`
        SELECT 
          created_at,
          LAG(created_at) OVER (ORDER BY created_at) as prev_created
        FROM aegis_behavior_logs
        WHERE user_id = ?
        AND created_at > NOW() - INTERVAL '24 hours'
        ORDER BY created_at
      `, [userId]);
      
      if (result.rows && result.rows.length > 2) {
        const intervals: number[] = [];
        
        result.rows.forEach((row: any, index: number) => {
          if (row.prev_created) {
            const interval = new Date(row.created_at).getTime() - new Date(row.prev_created).getTime();
            intervals.push(interval / 1000); // 秒
          }
        });
        
        if (intervals.length > 0) {
          // 计算间隔的变异系数
          const avg = intervals.reduce((a, b) => a + b, 0) / intervals.length;
          const variance = intervals.reduce((sum, i) => sum + Math.pow(i - avg, 2), 0) / intervals.length;
          const stdDev = Math.sqrt(variance);
          
          // 变异系数越低，规律性越高
          const cv = avg > 0 ? stdDev / avg : 1;
          const score = Math.max(0, 1 - cv);
          
          return { score, avgInterval: avg };
        }
      }
    } catch (error) {
      console.log('[AEGIS] Interval regularity check error:', error);
    }
    
    return { score: 0, avgInterval: 0 };
  }

  private async verifyBehaviorHistory(userId: number): Promise<boolean> {
    // 验证用户是否有正常的非作弊行为历史
    try {
      const result = await this.db.execute(`
        SELECT 
          COUNT(DISTINCT action) as action_types,
          COUNT(DISTINCT target_id) as unique_targets
        FROM aegis_behavior_logs
        WHERE user_id = ?
        AND created_at > NOW() - INTERVAL '30 days'
      `, [userId]);
      
      if (result.rows && result.rows.length > 0) {
        const row = result.rows[0] as any;
        // 如果行为类型和目标都很少，可能是水军
        return parseInt(row.action_types) >= 3 || parseInt(row.unique_targets) >= 5;
      }
    } catch (error) {
      console.log('[AEGIS] Behavior history verification error:', error);
    }
    
    return true;
  }

  private async verifySocialRelations(userId: number, features: WaterArmyFeatures): Promise<boolean> {
    // 验证社交关系是否正常
    // 正常用户应该有一些真实的社交互动
    if (features.followerCount > 0 && features.followingCount > 0) {
      return true;
    }
    
    // 检查是否有真实的互动记录
    try {
      const result = await this.db.execute(`
        SELECT COUNT(DISTINCT target_user_id) as unique_interactions
        FROM aegis_behavior_logs
        WHERE user_id = ?
        AND action IN ('like', 'comment_create', 'reward')
        AND target_user_id IS NOT NULL
        AND created_at > NOW() - INTERVAL '30 days'
      `, [userId]);
      
      if (result.rows && result.rows.length > 0) {
        return parseInt((result.rows[0] as any).unique_interactions || 0) >= 3;
      }
    } catch (error) {
      console.log('[AEGIS] Social relations verification error:', error);
    }
    
    return false;
  }

  private async verifyContentQuality(userId: number): Promise<boolean> {
    // 验证内容质量
    try {
      const result = await this.db.execute(`
        SELECT 
          AVG(LENGTH(content)) as avg_length,
          COUNT(*) as total
        FROM aegis_behavior_logs
        WHERE user_id = ?
        AND action IN ('post_create', 'comment_create')
        AND content IS NOT NULL
        AND created_at > NOW() - INTERVAL '30 days'
      `, [userId]);
      
      if (result.rows && result.rows.length > 0) {
        const row = result.rows[0] as any;
        const avgLength = parseFloat(row.avg_length || 0);
        const total = parseInt(row.total || 0);
        
        // 如果平均内容长度过短，可能是低质量内容
        return avgLength >= 10 || total < 5;
      }
    } catch (error) {
      console.log('[AEGIS] Content quality verification error:', error);
    }
    
    return true;
  }

  private calculateRiskScore(features: WaterArmyFeatures, evidence: WaterArmyEvidence[]): number {
    let score = 0;
    
    // 基于特征计算
    score += Math.min(30, features.automationScore * 30);
    score += Math.min(20, (1 - features.actionDiversity) * 20);
    score += Math.min(20, features.contentSimilarity * 20);
    score += Math.min(15, (1 - features.profileCompleteness) * 15);
    score += Math.min(15, features.regularityScore * 15);
    
    // 基于证据计算
    score += Math.min(20, evidence.length * 5);
    
    return Math.min(100, score);
  }

  private determineRecommendedAction(
    riskScore: number,
    confidence: number
  ): 'monitor' | 'restrict' | 'challenge' | 'ban' {
    if (riskScore >= 80 && confidence >= 0.9) return 'ban';
    if (riskScore >= 60 && confidence >= 0.85) return 'restrict';
    if (riskScore >= 40 && confidence >= 0.8) return 'challenge';
    return 'monitor';
  }

  private async recordDetection(
    userId: number,
    waterArmyType: WaterArmyType,
    features: WaterArmyFeatures,
    evidence: WaterArmyEvidence[],
    confidence: number
  ): Promise<void> {
    try {
      await this.db.execute(`
        INSERT INTO aegis_water_army_detections (
          user_id, water_army_type, confidence, features, evidence, created_at
        ) VALUES (?, ?, ?, ?, ?, NOW())
      `, [
        userId,
        waterArmyType,
        confidence,
        JSON.stringify(features),
        JSON.stringify(evidence)
      ]);
    } catch (error) {
      console.log('[AEGIS] Detection record error:', error);
    }
  }
}

// ==================== 批量注册扫描器 ====================

export class BatchRegisterScanner {
  private db: any;
  private initialized: boolean = false;

  async initialize(): Promise<void> {
    if (this.initialized) return;
    this.db = await getDb();
    this.initialized = true;
  }

  /**
   * 扫描最近的批量注册
   */
  async scanRecent(options?: {
    hours?: number;
    minClusterSize?: number;
  }): Promise<BatchRegisterCluster[]> {
    await this.initialize();
    
    const hours = options?.hours || 24;
    const minSize = options?.minClusterSize || 5;
    
    const clusters: BatchRegisterCluster[] = [];
    
    try {
      // 按IP分组
      const ipResult = await this.db.execute(`
        SELECT 
          ip_address,
          ARRAY_AGG(id) as user_ids,
          COUNT(*) as count
        FROM users
        WHERE created_at > NOW() - INTERVAL '${hours} hours'
        AND ip_address IS NOT NULL
        GROUP BY ip_address
        HAVING COUNT(*) >= ${minSize}
        ORDER BY count DESC
      `);
      
      if (ipResult.rows) {
        for (const row of ipResult.rows) {
          clusters.push({
            clusterId: `ip_${(row as any).ip_address?.replace(/\./g, '_')}`,
            userCount: (row as any).user_ids?.length || 0,
            timeWindow: { start: new Date(Date.now() - hours * 3600000), end: new Date() },
            commonFeatures: ['相同IP'],
            ipAddresses: [(row as any).ip_address],
            deviceFingerprints: [],
            confidence: 0.8
          });
        }
      }
      
      // 按设备指纹分组
      const deviceResult = await this.db.execute(`
        SELECT 
          bl.device_fingerprint,
          ARRAY_AGG(DISTINCT bl.user_id) as user_ids,
          COUNT(DISTINCT bl.user_id) as count
        FROM aegis_behavior_logs bl
        JOIN users u ON bl.user_id = u.id
        WHERE u.created_at > NOW() - INTERVAL '${hours} hours'
        AND bl.device_fingerprint IS NOT NULL
        AND bl.action = 'register'
        GROUP BY bl.device_fingerprint
        HAVING COUNT(DISTINCT bl.user_id) >= ${minSize}
        ORDER BY count DESC
      `);
      
      if (deviceResult.rows) {
        for (const row of deviceResult.rows) {
          clusters.push({
            clusterId: `device_${(row as any).device_fingerprint?.substring(0, 8)}`,
            userCount: (row as any).user_ids?.length || 0,
            timeWindow: { start: new Date(Date.now() - hours * 3600000), end: new Date() },
            commonFeatures: ['相同设备'],
            ipAddresses: [],
            deviceFingerprints: [(row as any).device_fingerprint],
            confidence: 0.9
          });
        }
      }
      
    } catch (error) {
      console.log('[AEGIS] Batch register scan error:', error);
    }
    
    return clusters;
  }
}

// ==================== 导出单例 ====================

export const waterArmyDetector = new WaterArmyDetector();
export const batchRegisterScanner = new BatchRegisterScanner();

// 导出便捷方法
export async function detectWaterArmy(userId: number): Promise<WaterArmyDetectionResult> {
  return waterArmyDetector.detectWaterArmy(userId);
}
