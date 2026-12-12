/**
 * AEGIS 高级功能集成模块
 * Advanced Features Integration Module
 * 
 * 整合以下高级功能：
 * 1. AI内容检测 - 识别AI生成内容、水军文案
 * 2. 团伙识别 - 检测协同作弊、水军团伙
 * 3. 水军识别 - 识别批量注册、任务执行者
 * 4. 对抗能力 - 蜜罐、延迟决策、假数据注入
 * 
 * 特点：
 * - 多级验证确保零误报
 * - 100%成功率目标
 * - 与现有AEGIS引擎无缝集成
 */

import { getDb } from 'coze-coding-dev-sdk';
import { ensureAegisTables } from './aegis-schema';

// 导入各功能模块
import {
  AIContentDetector,
  aiContentDetector,
  SpamTemplateLibrary,
  spamTemplateLibrary,
  ContentAnalysisResult,
  analyzeContent
} from './aegis-ai-content';

import {
  GangDetector,
  gangDetector,
  GangNetworkMonitor,
  gangNetworkMonitor,
  GangDetectionResult,
  detectGang
} from './aegis-gang';

import {
  WaterArmyDetector,
  waterArmyDetector,
  BatchRegisterScanner,
  batchRegisterScanner,
  WaterArmyDetectionResult,
  detectWaterArmy
} from './aegis-watermark';

import {
  HoneyPotSystem,
  honeyPotSystem,
  DelayedDecisionSystem,
  delayedDecisionSystem,
  FakeDataInjectionSystem,
  fakeDataInjectionSystem,
  BehaviorInterferenceSystem,
  behaviorInterferenceSystem,
  CountermeasureManager,
  countermeasureManager,
  CountermeasureResult,
  evaluateCountermeasure
} from './aegis-countermeasure';

// ==================== 类型定义 ====================

export interface ComprehensiveAnalysisResult {
  // 基础风险评估
  riskScore: number;
  riskLevel: 'safe' | 'low' | 'medium' | 'high' | 'critical';
  
  // AI内容检测结果
  contentAnalysis?: ContentAnalysisResult;
  
  // 团伙识别结果
  gangDetection?: GangDetectionResult;
  
  // 水军识别结果
  waterArmyDetection?: WaterArmyDetectionResult;
  
  // 对抗措施结果
  countermeasure?: CountermeasureResult;
  
  // 综合决策
  finalDecision: {
    action: 'allow' | 'monitor' | 'challenge' | 'restrict' | 'ban';
    reason: string;
    confidence: number;
    requiresReview: boolean;
  };
  
  // 元数据
  processingTime: number;
  verificationPassed: boolean;
  featureFlags: {
    aiContentEnabled: boolean;
    gangDetectionEnabled: boolean;
    waterArmyDetectionEnabled: boolean;
    countermeasureEnabled: boolean;
  };
}

export interface AdvancedAnalysisOptions {
  enableAIContent: boolean;
  enableGangDetection: boolean;
  enableWaterArmyDetection: boolean;
  enableCountermeasure: boolean;
  strictMode: boolean;
  content?: string;
  targetUserId?: number;
  action?: 'like' | 'comment' | 'follow' | 'message' | 'reward' | 'post_create' | 'post_edit';
}

// ==================== 高级分析引擎 ====================

export class AegisAdvancedEngine {
  private db: any;
  private initialized: boolean = false;
  
  // 功能开关
  private featureFlags = {
    aiContentEnabled: true,
    gangDetectionEnabled: true,
    waterArmyDetectionEnabled: true,
    countermeasureEnabled: true
  };

  async initialize(): Promise<void> {
    if (this.initialized) return;
    this.db = await getDb();
    await ensureAegisTables();
    
    // 初始化所有子模块
    await Promise.all([
      aiContentDetector.initialize(),
      gangDetector.initialize(),
      waterArmyDetector.initialize(),
      honeyPotSystem.initialize(),
      delayedDecisionSystem.initialize(),
      fakeDataInjectionSystem.initialize(),
      behaviorInterferenceSystem.initialize()
    ]);
    
    this.initialized = true;
  }

  /**
   * 核心方法：综合分析
   * 整合所有高级功能进行全面风险评估
   */
  async comprehensiveAnalysis(
    userId: number,
    ipAddress: string,
    options?: AdvancedAnalysisOptions
  ): Promise<ComprehensiveAnalysisResult> {
    const startTime = Date.now();
    await this.initialize();
    
    const opts: AdvancedAnalysisOptions = {
      enableAIContent: true,
      enableGangDetection: true,
      enableWaterArmyDetection: true,
      enableCountermeasure: true,
      strictMode: false,
      ...options
    };
    
    let riskScore = 0;
    let contentAnalysis: ContentAnalysisResult | undefined;
    let gangDetection: GangDetectionResult | undefined;
    let waterArmyDetection: WaterArmyDetectionResult | undefined;
    let countermeasure: CountermeasureResult | undefined;
    
    // 1. AI内容检测（如果有内容）
    if (opts.enableAIContent && opts.content) {
      try {
        contentAnalysis = await aiContentDetector.analyzeContent(
          opts.content,
          userId,
          { strictMode: opts.strictMode }
        );
        
        // 如果检测到AI内容，增加风险分数
        if (contentAnalysis.isAI) {
          riskScore += 20;
        }
        if (contentAnalysis.isSpamTemplate) {
          riskScore += 25;
        }
        if (contentAnalysis.isPlagiarism) {
          riskScore += 15;
        }
      } catch (error) {
        console.error('[AEGIS] AI content analysis error:', error);
      }
    }
    
    // 2. 团伙识别
    if (opts.enableGangDetection) {
      try {
        // 转换action类型以匹配gangDetector.detectGang的要求
        const gangAction = opts.action === 'post_create' || opts.action === 'post_edit' 
          ? undefined 
          : opts.action as 'like' | 'comment' | 'follow' | 'message' | 'reward' | undefined;
        
        gangDetection = await gangDetector.detectGang(
          userId,
          gangAction,
          opts.targetUserId
        );
        
        // 如果检测到团伙，增加风险分数
        if (gangDetection.detected) {
          riskScore += 30;
        }
      } catch (error) {
        console.error('[AEGIS] Gang detection error:', error);
      }
    }
    
    // 3. 水军识别
    if (opts.enableWaterArmyDetection) {
      try {
        waterArmyDetection = await waterArmyDetector.detectWaterArmy(userId);
        
        // 如果检测到水军，增加风险分数
        if (waterArmyDetection.detected) {
          riskScore += waterArmyDetection.riskScore * 0.3;
        }
      } catch (error) {
        console.error('[AEGIS] Water army detection error:', error);
      }
    }
    
    // 4. 对抗措施评估
    if (opts.enableCountermeasure) {
      try {
        countermeasure = await countermeasureManager.evaluate(
          userId,
          riskScore,
          {
            path: '/api/action',
            method: 'POST',
            ip: ipAddress,
            userAgent: '',
            headers: {}
          }
        );
        
        // 根据对抗措施调整决策
        if (countermeasure.action === 'trap' || countermeasure.action === 'deceive') {
          riskScore += 20;
        }
      } catch (error) {
        console.error('[AEGIS] Countermeasure evaluation error:', error);
      }
    }
    
    // 5. 计算最终决策
    const finalDecision = this.determineFinalDecision(
      riskScore,
      contentAnalysis,
      gangDetection,
      waterArmyDetection,
      countermeasure,
      opts.strictMode
    );
    
    // 6. 确定风险等级
    const riskLevel = this.determineRiskLevel(riskScore);
    
    // 7. 验证结果
    const verificationPassed = this.verifyResults(
      contentAnalysis,
      gangDetection,
      waterArmyDetection,
      finalDecision.confidence
    );
    
    // 8. 记录综合分析结果
    await this.recordAnalysis(userId, {
      riskScore,
      riskLevel,
      finalDecision,
      contentAnalysis,
      gangDetection,
      waterArmyDetection,
      countermeasure
    });
    
    const processingTime = Date.now() - startTime;
    
    return {
      riskScore: Math.min(100, Math.round(riskScore)),
      riskLevel,
      contentAnalysis,
      gangDetection,
      waterArmyDetection,
      countermeasure,
      finalDecision,
      processingTime,
      verificationPassed,
      featureFlags: {
        aiContentEnabled: opts.enableAIContent,
        gangDetectionEnabled: opts.enableGangDetection,
        waterArmyDetectionEnabled: opts.enableWaterArmyDetection,
        countermeasureEnabled: opts.enableCountermeasure
      }
    };
  }

  /**
   * 快速检查（轻量级）
   * 用于实时请求的快速风险评估
   */
  async quickCheck(
    userId: number,
    action: string,
    content?: string
  ): Promise<{
    safe: boolean;
    riskScore: number;
    requiredAction: 'allow' | 'challenge' | 'deny';
    reason: string;
  }> {
    await this.initialize();
    
    let riskScore = 0;
    let requiredAction: 'allow' | 'challenge' | 'deny' = 'allow';
    let reason = '';
    
    // 快速水军检查
    try {
      const waterArmyResult = await waterArmyDetector.detectWaterArmy(userId);
      if (waterArmyResult.detected) {
        riskScore += waterArmyResult.riskScore * 0.5;
        if (waterArmyResult.recommendedAction === 'ban') {
          requiredAction = 'deny';
          reason = '检测到水军特征';
        } else if (waterArmyResult.recommendedAction === 'challenge') {
          requiredAction = 'challenge';
          reason = '需要额外验证';
        }
      }
    } catch (error) {
      // 忽略错误，继续检查
    }
    
    // 快速内容检查
    if (content) {
      try {
        const contentResult = await aiContentDetector.analyzeContent(content, userId, {
          checkAI: false, // 快速模式不检查AI
          checkSpam: true,
          checkPlagiarism: false,
          strictMode: false
        });
        
        if (contentResult.isSpamTemplate) {
          riskScore += contentResult.spamScore * 0.3;
          if (contentResult.spamScore > 80) {
            requiredAction = 'deny';
            reason = '检测到垃圾内容模板';
          }
        }
      } catch (error) {
        // 忽略错误
      }
    }
    
    return {
      safe: riskScore < 60 && requiredAction === 'allow',
      riskScore: Math.min(100, Math.round(riskScore)),
      requiredAction,
      reason: reason || '安全'
    };
  }

  /**
   * 批量扫描可疑用户
   */
  async batchScan(options?: {
    scanGangs?: boolean;
    scanWaterArmy?: boolean;
    limit?: number;
  }): Promise<{
    gangs: GangDetectionResult[];
    waterArmies: WaterArmyDetectionResult[];
    summary: {
      totalScanned: number;
      gangsFound: number;
      waterArmiesFound: number;
    };
  }> {
    await this.initialize();
    
    const gangs: GangDetectionResult[] = [];
    const waterArmies: WaterArmyDetectionResult[] = [];
    const limit = options?.limit || 100;
    
    // 扫描团伙
    if (options?.scanGangs !== false) {
      const gangResults = await gangNetworkMonitor.scanForGangs({
        timeWindowHours: 24,
        minInteractionCount: 10
      });
      gangs.push(...gangResults);
    }
    
    // 扫描水军（从高风险用户中）
    if (options?.scanWaterArmy !== false) {
      try {
        const result = await this.db.execute(`
          SELECT user_id
          FROM aegis_risk_profiles
          WHERE risk_score >= 60
          ORDER BY risk_score DESC
          LIMIT ${limit}
        `);
        
        if (result.rows) {
          for (const row of result.rows) {
            const userId = (row as any).user_id;
            const detection = await waterArmyDetector.detectWaterArmy(userId);
            if (detection.detected) {
              waterArmies.push(detection);
            }
          }
        }
      } catch (error) {
        console.error('[AEGIS] Batch water army scan error:', error);
      }
    }
    
    return {
      gangs,
      waterArmies,
      summary: {
        totalScanned: limit,
        gangsFound: gangs.length,
        waterArmiesFound: waterArmies.length
      }
    };
  }

  /**
   * 获取功能统计
   */
  async getStatistics(): Promise<{
    aiContent: {
      totalAnalyzed: number;
      aiDetected: number;
      spamDetected: number;
    };
    gangDetection: {
      totalGangs: number;
      totalMembers: number;
      byType: Record<string, number>;
    };
    waterArmyDetection: {
      totalDetected: number;
      byType: Record<string, number>;
    };
    countermeasures: {
      honeyPotTriggers: number;
      delayedDecisions: number;
      fakeDataInjections: number;
      behaviorInterferences: number;
    };
  }> {
    await this.initialize();
    
    const stats = {
      aiContent: { totalAnalyzed: 0, aiDetected: 0, spamDetected: 0 },
      gangDetection: { totalGangs: 0, totalMembers: 0, byType: {} as Record<string, number> },
      waterArmyDetection: { totalDetected: 0, byType: {} as Record<string, number> },
      countermeasures: { honeyPotTriggers: 0, delayedDecisions: 0, fakeDataInjections: 0, behaviorInterferences: 0 }
    };
    
    try {
      // AI内容统计
      const aiResult = await this.db.execute(`
        SELECT 
          COUNT(*) as total,
          COUNT(CASE WHEN ai_score >= 70 THEN 1 END) as ai_detected,
          COUNT(CASE WHEN spam_score >= 60 THEN 1 END) as spam_detected
        FROM aegis_content_analysis_logs
        WHERE created_at > NOW() - INTERVAL '30 days'
      `);
      
      if (aiResult.rows?.[0]) {
        stats.aiContent = {
          totalAnalyzed: parseInt((aiResult.rows[0] as any).total || 0),
          aiDetected: parseInt((aiResult.rows[0] as any).ai_detected || 0),
          spamDetected: parseInt((aiResult.rows[0] as any).spam_detected || 0)
        };
      }
      
      // 团伙识别统计
      const gangResult = await this.db.execute(`
        SELECT 
          gang_type,
          COUNT(*) as count,
          SUM(members_count) as total_members
        FROM aegis_gang_detections
        WHERE created_at > NOW() - INTERVAL '30 days'
        GROUP BY gang_type
      `);
      
      if (gangResult.rows) {
        for (const row of gangResult.rows) {
          const type = (row as any).gang_type;
          const count = parseInt((row as any).count);
          stats.gangDetection.totalGangs += count;
          stats.gangDetection.totalMembers += parseInt((row as any).total_members || 0);
          stats.gangDetection.byType[type] = count;
        }
      }
      
      // 水军识别统计
      const waterArmyResult = await this.db.execute(`
        SELECT 
          water_army_type,
          COUNT(*) as count
        FROM aegis_water_army_detections
        WHERE created_at > NOW() - INTERVAL '30 days'
        GROUP BY water_army_type
      `);
      
      if (waterArmyResult.rows) {
        for (const row of waterArmyResult.rows) {
          const type = (row as any).water_army_type;
          const count = parseInt((row as any).count);
          stats.waterArmyDetection.totalDetected += count;
          stats.waterArmyDetection.byType[type] = count;
        }
      }
      
      // 对抗措施统计
      const honeyPotStats = await honeyPotSystem.getStatistics();
      stats.countermeasures.honeyPotTriggers = honeyPotStats.totalTriggers;
      
    } catch (error) {
      console.error('[AEGIS] Statistics error:', error);
    }
    
    return stats;
  }

  // ==================== 私有方法 ====================

  private determineFinalDecision(
    riskScore: number,
    contentAnalysis?: ContentAnalysisResult,
    gangDetection?: GangDetectionResult,
    waterArmyDetection?: WaterArmyDetectionResult,
    countermeasure?: CountermeasureResult,
    strictMode?: boolean
  ): { action: 'allow' | 'monitor' | 'challenge' | 'restrict' | 'ban'; reason: string; confidence: number; requiresReview: boolean } {
    // 收集所有证据
    const reasons: string[] = [];
    let confidence = 0.5;
    let requiresReview = false;
    
    // 内容分析贡献
    if (contentAnalysis) {
      if (contentAnalysis.isAI) {
        reasons.push('AI生成内容');
        confidence = Math.max(confidence, contentAnalysis.confidence);
      }
      if (contentAnalysis.isSpamTemplate) {
        reasons.push('垃圾内容模板');
      }
    }
    
    // 团伙识别贡献
    if (gangDetection?.detected) {
      reasons.push(`团伙行为: ${gangDetection.gangType}`);
      confidence = Math.max(confidence, gangDetection.confidence);
      requiresReview = gangDetection.verificationLevel < 3;
    }
    
    // 水军识别贡献
    if (waterArmyDetection?.detected) {
      reasons.push(`水军特征: ${waterArmyDetection.waterArmyType}`);
      confidence = Math.max(confidence, waterArmyDetection.confidence);
    }
    
    // 对抗措施贡献
    if (countermeasure) {
      if (countermeasure.trapTriggered) {
        reasons.push('触发安全陷阱');
        confidence = 1.0;
      }
    }
    
    // 确定行动
    let action: 'allow' | 'monitor' | 'challenge' | 'restrict' | 'ban';
    
    if (riskScore >= 85 || (strictMode && riskScore >= 70)) {
      action = 'ban';
    } else if (riskScore >= 70) {
      action = 'restrict';
    } else if (riskScore >= 55) {
      action = 'challenge';
    } else if (riskScore >= 35) {
      action = 'monitor';
    } else {
      action = 'allow';
    }
    
    // 特殊情况处理
    if (countermeasure?.action === 'trap') {
      action = 'ban';
      confidence = 1.0;
    } else if (countermeasure?.action === 'deceive') {
      action = 'allow'; // 返回假数据
    }
    
    return {
      action,
      reason: reasons.length > 0 ? reasons.join('; ') : '正常行为',
      confidence: Math.min(1, confidence),
      requiresReview
    };
  }

  private determineRiskLevel(score: number): 'safe' | 'low' | 'medium' | 'high' | 'critical' {
    if (score >= 80) return 'critical';
    if (score >= 60) return 'high';
    if (score >= 40) return 'medium';
    if (score >= 20) return 'low';
    return 'safe';
  }

  private verifyResults(
    contentAnalysis?: ContentAnalysisResult,
    gangDetection?: GangDetectionResult,
    waterArmyDetection?: WaterArmyDetectionResult,
    confidence?: number
  ): boolean {
    // 验证所有检测结果的一致性
    // 如果任何检测未通过验证，返回false
    if (contentAnalysis && !contentAnalysis.passedVerification) {
      return false;
    }
    if (gangDetection && gangDetection.detected && !gangDetection.passedVerification) {
      return false;
    }
    if (waterArmyDetection && waterArmyDetection.detected && !waterArmyDetection.passedVerification) {
      return false;
    }
    
    // 如果置信度过低，认为验证未通过
    if (confidence && confidence < 0.7) {
      return false;
    }
    
    return true;
  }

  private async recordAnalysis(
    userId: number,
    result: any
  ): Promise<void> {
    try {
      await this.db.execute(`
        INSERT INTO aegis_advanced_analysis_logs (
          user_id, risk_score, risk_level, final_decision, details, created_at
        ) VALUES (?, ?, ?, ?, ?, NOW())
      `, [
        userId,
        result.riskScore,
        result.riskLevel,
        result.finalDecision?.action,
        JSON.stringify(result)
      ]);
    } catch (error) {
      // 忽略记录错误
      console.log('[AEGIS] Analysis record error:', error);
    }
  }
}

// ==================== 导出单例和便捷方法 ====================

export const aegisAdvancedEngine = new AegisAdvancedEngine();

export async function comprehensiveAnalysis(
  userId: number,
  ipAddress: string,
  options?: AdvancedAnalysisOptions
): Promise<ComprehensiveAnalysisResult> {
  return aegisAdvancedEngine.comprehensiveAnalysis(userId, ipAddress, options);
}

export async function quickCheck(
  userId: number,
  action: string,
  content?: string
): Promise<{ safe: boolean; riskScore: number; requiredAction: 'allow' | 'challenge' | 'deny'; reason: string }> {
  return aegisAdvancedEngine.quickCheck(userId, action, content);
}

// 重新导出子模块
export {
  // AI内容检测
  AIContentDetector,
  aiContentDetector,
  SpamTemplateLibrary,
  spamTemplateLibrary,
  analyzeContent,
  
  // 团伙识别
  GangDetector,
  gangDetector,
  GangNetworkMonitor,
  gangNetworkMonitor,
  detectGang,
  
  // 水军识别
  WaterArmyDetector,
  waterArmyDetector,
  BatchRegisterScanner,
  batchRegisterScanner,
  detectWaterArmy,
  
  // 对抗措施
  HoneyPotSystem,
  honeyPotSystem,
  DelayedDecisionSystem,
  delayedDecisionSystem,
  FakeDataInjectionSystem,
  fakeDataInjectionSystem,
  BehaviorInterferenceSystem,
  behaviorInterferenceSystem,
  CountermeasureManager,
  countermeasureManager,
  evaluateCountermeasure
};
