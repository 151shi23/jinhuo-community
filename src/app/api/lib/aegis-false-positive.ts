/**
 * AEGIS 误报检测与纠正系统
 * False Positive Detection and Correction System
 * 
 * 目标：将误报率控制在1%以下
 * 
 * 核心机制：
 * 1. 用户申诉系统
 * 2. 行为回溯分析
 * 3. 自动纠正触发条件
 * 4. 白名单学习
 * 5. 模型自优化
 */

import { getDb } from 'coze-coding-dev-sdk';
import { ensureAegisTables } from './aegis-schema';

// ==================== 类型定义 ====================

export interface Appeal {
  id: number;
  userId: number;
  decisionId: number;
  reason: string;
  evidence?: string;
  status: 'pending' | 'approved' | 'rejected' | 'auto_approved';
  reviewedBy?: number;
  reviewNote?: string;
  createdAt: Date;
  processedAt?: Date;
}

export interface FalsePositiveIndicator {
  userId: number;
  indicatorType: 'behavior_correction' | 'appeal_approved' | 'manual_whitelist' | 'time_proof';
  details: Record<string, any>;
  confidence: number;
  createdAt: Date;
}

export interface CorrectionAction {
  type: 'unban' | 'unrestrict' | 'whitelist' | 'reduce_score' | 'compensate';
  targetUserId: number;
  reason: string;
  autoTriggered: boolean;
  details: Record<string, any>;
}

export interface ModelFeedback {
  featureName: string;
  falsePositiveRate: number;
  suggestedWeightAdjustment: number;
  sampleSize: number;
  lastUpdated: Date;
}

// ==================== 误报检测器 ====================

export class FalsePositiveDetector {
  private db: any;

  async initialize(): Promise<void> {
    this.db = await getDb();
    await ensureAegisTables();
  }

  /**
   * 分析潜在的误报情况
   */
  async detectPotentialFalsePositives(): Promise<FalsePositiveIndicator[]> {
    const indicators: FalsePositiveIndicator[] = [];

    // 1. 行为纠正检测：被封禁后仍保持正常行为模式
    const behaviorCorrections = await this.detectBehaviorCorrections();
    indicators.push(...behaviorCorrections);

    // 2. 时间证明：账户经过足够长的时间证明其正常
    const timeProofs = await this.detectTimeProofs();
    indicators.push(...timeProofs);

    // 3. 异常评分回溯：识别评分系统的异常波动
    const scoreAnomalies = await this.detectScoreAnomalies();
    indicators.push(...scoreAnomalies);

    return indicators;
  }

  /**
   * 自动纠正误判
   */
  async autoCorrect(indicators: FalsePositiveIndicator[]): Promise<CorrectionAction[]> {
    const actions: CorrectionAction[] = [];

    for (const indicator of indicators) {
      if (indicator.confidence >= 0.85) {
        // 高置信度误报，自动纠正
        const action = await this.executeCorrection(indicator);
        if (action) {
          actions.push(action);
          await this.recordCorrection(action, indicator);
        }
      }
    }

    return actions;
  }

  /**
   * 处理用户申诉
   */
  async processAppeal(appealData: {
    userId: number;
    decisionId: number;
    reason: string;
    evidence?: string;
  }): Promise<{ success: boolean; appealId?: number; message: string }> {
    await this.initialize();

    // 检查是否已有待处理的申诉
    const existingResult = await this.db.execute(`
      SELECT id FROM aegis_appeals
      WHERE user_id = ${appealData.userId}
      AND decision_id = ${appealData.decisionId}
      AND status = 'pending'
    `);

    if (existingResult.rows.length > 0) {
      return { success: false, message: '该决定已有待处理的申诉' };
    }

    // 获取原决定详情
    const decisionResult = await this.db.execute(`
      SELECT * FROM aegis_auto_decisions
      WHERE id = ${appealData.decisionId}
      AND user_id = ${appealData.userId}
    `);

    if (decisionResult.rows.length === 0) {
      return { success: false, message: '未找到相关决定' };
    }

    const decision = decisionResult.rows[0] as any;

    // 自动审核逻辑
    const autoReview = await this.autoReviewAppeal(appealData, decision);
    
    const status = autoReview.autoApprove ? 'auto_approved' : 'pending';

    // 创建申诉记录
    const insertResult = await this.db.execute(`
      INSERT INTO aegis_appeals (user_id, decision_id, reason, evidence, status)
      VALUES (${appealData.userId}, ${appealData.decisionId}, 
        '${appealData.reason.replace(/'/g, "''")}',
        ${appealData.evidence ? `'${appealData.evidence.replace(/'/g, "''")}'` : 'NULL'},
        '${status}')
      RETURNING id
    `);

    const appealId = (insertResult.rows[0] as any)?.id;

    // 如果自动审核通过，立即执行纠正
    if (autoReview.autoApprove) {
      await this.executeAppealCorrection(appealId, appealData.userId, decision);
    }

    return {
      success: true,
      appealId,
      message: autoReview.autoApprove 
        ? '申诉已自动审核通过，正在恢复您的账户' 
        : '申诉已提交，将在24小时内审核'
    };
  }

  /**
   * 人工审核申诉
   */
  async reviewAppeal(data: {
    appealId: number;
    reviewerId: number;
    approved: boolean;
    note: string;
  }): Promise<{ success: boolean; message: string }> {
    await this.initialize();

    const status = data.approved ? 'approved' : 'rejected';

    // 更新申诉状态
    await this.db.execute(`
      UPDATE aegis_appeals
      SET status = '${status}',
        reviewed_by = ${data.reviewerId},
        review_note = '${data.note.replace(/'/g, "''")}',
        processed_at = NOW()
      WHERE id = ${data.appealId}
    `);

    if (data.approved) {
      // 获取申诉详情
      const appealResult = await this.db.execute(`
        SELECT a.*, d.action, d.restrictions
        FROM aegis_appeals a
        JOIN aegis_auto_decisions d ON a.decision_id = d.id
        WHERE a.id = ${data.appealId}
      `);

      if (appealResult.rows.length > 0) {
        const appeal = appealResult.rows[0] as any;
        await this.executeAppealCorrection(data.appealId, appeal.user_id, appeal);
      }

      // 将此案例加入反例学习
      await this.recordFalsePositiveCase(data.appealId);
    }

    return {
      success: true,
      message: data.approved ? '申诉已通过，账户已恢复' : '申诉已驳回'
    };
  }

  /**
   * 获取模型反馈用于优化
   */
  async getModelFeedback(): Promise<ModelFeedback[]> {
    await this.initialize();

    const feedback: ModelFeedback[] = [];

    // 分析各特征的误报率
    const result = await this.db.execute(`
      SELECT 
        jsonb_object_keys(details->'factors') as feature_name,
        COUNT(*) as total_decisions,
        SUM(CASE WHEN a.status IN ('approved', 'auto_approved') THEN 1 ELSE 0 END) as fp_count
      FROM aegis_auto_decisions d
      LEFT JOIN aegis_appeals a ON d.id = a.decision_id
      WHERE d.created_at > NOW() - INTERVAL '30 days'
      AND d.details IS NOT NULL
      GROUP BY feature_name
      HAVING COUNT(*) >= 10
    `);

    for (const row of result.rows) {
      const data = row as any;
      const fpr = data.total_decisions > 0 
        ? data.fp_count / data.total_decisions 
        : 0;

      if (fpr > 0.01) { // 超过1%误报率的特征需要调整
        feedback.push({
          featureName: data.feature_name,
          falsePositiveRate: fpr,
          suggestedWeightAdjustment: -fpr * 0.5, // 降低权重
          sampleSize: data.total_decisions,
          lastUpdated: new Date()
        });
      }
    }

    return feedback;
  }

  /**
   * 计算当前系统的误报率
   */
  async calculateFalsePositiveRate(): Promise<{
    overall: number;
    byAction: Record<string, number>;
    trend: number[];
  }> {
    await this.initialize();

    try {
      // 整体误报率
      const overallResult = await this.db.execute(`
        SELECT 
          COUNT(d.id) as total,
          COUNT(a.id) as appealed,
          SUM(CASE WHEN a.status IN ('approved', 'auto_approved') THEN 1 ELSE 0 END) as fp_count
        FROM aegis_auto_decisions d
        LEFT JOIN aegis_appeals a ON d.id = a.decision_id
        WHERE d.created_at > NOW() - INTERVAL '30 days'
      `);

      const overallData = overallResult.rows[0] as any;
      const total = parseInt(overallData?.total || '0');
      const fpCount = parseInt(overallData?.fp_count || '0');
      const overall = total > 0 ? fpCount / total : 0;

      // 按动作类型的误报率
      const byActionResult = await this.db.execute(`
        SELECT 
          d.action,
          COUNT(d.id) as total,
          SUM(CASE WHEN a.status IN ('approved', 'auto_approved') THEN 1 ELSE 0 END) as fp_count
        FROM aegis_auto_decisions d
        LEFT JOIN aegis_appeals a ON d.id = a.decision_id
        WHERE d.created_at > NOW() - INTERVAL '30 days'
        GROUP BY d.action
      `);

      const byAction: Record<string, number> = {};
      for (const row of byActionResult.rows) {
        const data = row as any;
        const actionTotal = parseInt(data.total);
        const actionFp = parseInt(data.fp_count);
        byAction[data.action] = actionTotal > 0 ? actionFp / actionTotal : 0;
      }

      // 误报率趋势（过去7天）
      const trendResult = await this.db.execute(`
        SELECT 
          DATE(created_at) as date,
          COUNT(*) as total,
          SUM(CASE WHEN status IN ('approved', 'auto_approved') THEN 1 ELSE 0 END) as fp_count
        FROM aegis_appeals
        WHERE created_at > NOW() - INTERVAL '7 days'
        GROUP BY DATE(created_at)
        ORDER BY date
      `);

      const trend = trendResult.rows.map((row: any) => {
        const dayTotal = parseInt(row.total);
        const dayFp = parseInt(row.fp_count);
        return dayTotal > 0 ? dayFp / dayTotal : 0;
      });

      return { overall, byAction, trend };
    } catch (error) {
      // 表不存在或其他错误，返回默认值
      console.error('Calculate false positive rate error:', error);
      return { overall: 0, byAction: {}, trend: [] };
    }
  }

  // ==================== 私有方法 ====================

  // 表初始化已由 aegis-schema.ts 统一管理

  private async detectBehaviorCorrections(): Promise<FalsePositiveIndicator[]> {
    const indicators: FalsePositiveIndicator[] = [];

    // 查找被封禁后仍有正常行为的用户（可能是误判）
    const result = await this.db.execute(`
      SELECT 
        u.id as user_id,
        u.ban_status,
        d.id as decision_id,
        d.action,
        d.risk_score,
        d.created_at as decision_time,
        COUNT(bl.id) as normal_actions
      FROM users u
      JOIN aegis_auto_decisions d ON u.id = d.user_id
      LEFT JOIN aegis_behavior_logs bl ON u.id = bl.user_id 
        AND bl.created_at > d.created_at
        AND bl.risk_level IN ('safe', 'low')
      WHERE u.ban_status = 'banned'
      AND d.action IN ('restrict', 'ban')
      AND d.created_at > NOW() - INTERVAL '7 days'
      GROUP BY u.id, u.ban_status, d.id, d.action, d.risk_score, d.created_at
      HAVING COUNT(bl.id) >= 5
    `);

    for (const row of result.rows) {
      const data = row as any;
      // 如果被封禁后仍有多次正常行为，可能是误判
      indicators.push({
        userId: data.user_id,
        indicatorType: 'behavior_correction',
        details: {
          decisionId: data.decision_id,
          normalActionsAfterBan: data.normal_actions,
          originalRiskScore: data.risk_score
        },
        confidence: Math.min(data.normal_actions / 10, 0.9),
        createdAt: new Date()
      });
    }

    return indicators;
  }

  private async detectTimeProofs(): Promise<FalsePositiveIndicator[]> {
    const indicators: FalsePositiveIndicator[] = [];

    // 查找被限制后经过足够时间且无新违规的用户
    const result = await this.db.execute(`
      SELECT 
        r.user_id,
        r.restriction_type,
        r.created_at as restriction_time,
        COUNT(e.id) as new_events
      FROM aegis_user_restrictions r
      LEFT JOIN aegis_risk_events e ON r.user_id = e.user_id
        AND e.created_at > r.created_at
        AND e.event_level IN ('danger', 'critical')
      WHERE r.is_permanent = false
      AND r.expires_at IS NULL OR r.expires_at > NOW()
      AND r.created_at < NOW() - INTERVAL '14 days'
      GROUP BY r.user_id, r.restriction_type, r.created_at
      HAVING COUNT(e.id) = 0
    `);

    for (const row of result.rows) {
      const data = row as any;
      const daysSinceRestriction = Math.floor(
        (Date.now() - new Date(data.restriction_time).getTime()) / (1000 * 60 * 60 * 24)
      );

      if (daysSinceRestriction >= 14) {
        indicators.push({
          userId: data.user_id,
          indicatorType: 'time_proof',
          details: {
            restrictionType: data.restriction_type,
            daysClean: daysSinceRestriction,
            newEvents: data.new_events
          },
          confidence: Math.min(daysSinceRestriction / 30, 0.85),
          createdAt: new Date()
        });
      }
    }

    return indicators;
  }

  private async detectScoreAnomalies(): Promise<FalsePositiveIndicator[]> {
    const indicators: FalsePositiveIndicator[] = [];

    // 检测评分剧烈波动（可能是系统误判）
    const result = await this.db.execute(`
      WITH recent_scores AS (
        SELECT 
          user_id,
          risk_score,
          LAG(risk_score) OVER (PARTITION BY user_id ORDER BY created_at) as prev_score,
          created_at
        FROM aegis_behavior_logs
        WHERE created_at > NOW() - INTERVAL '24 hours'
        AND risk_score IS NOT NULL
      )
      SELECT 
        user_id,
        risk_score,
        prev_score,
        ABS(risk_score - prev_score) as score_change
      FROM recent_scores
      WHERE prev_score IS NOT NULL
      AND ABS(risk_score - prev_score) > 50
      AND risk_score > 70
    `);

    for (const row of result.rows) {
      const data = row as any;
      // 短时间内风险分数剧烈上升，可能是误判
      indicators.push({
        userId: data.user_id,
        indicatorType: 'behavior_correction',
        details: {
          currentScore: data.risk_score,
          previousScore: data.prev_score,
          change: data.score_change
        },
        confidence: 0.6, // 中等置信度，需要更多验证
        createdAt: new Date()
      });
    }

    return indicators;
  }

  private async executeCorrection(indicator: FalsePositiveIndicator): Promise<CorrectionAction | null> {
    const userId = indicator.userId;

    switch (indicator.indicatorType) {
      case 'behavior_correction':
        // 如果是误判，解封/解除限制
        if (indicator.confidence >= 0.85) {
          await this.db.execute(`
            UPDATE users SET ban_status = 'active' WHERE id = ${userId}
          `);
          
          await this.db.execute(`
            DELETE FROM aegis_user_restrictions 
            WHERE user_id = ${userId} AND is_permanent = false
          `);

          return {
            type: 'unban',
            targetUserId: userId,
            reason: `自动纠正：检测到误判指标 (${indicator.details.normalActionsAfterBan}次正常行为)`,
            autoTriggered: true,
            details: indicator.details
          };
        }
        break;

      case 'time_proof':
        // 时间证明，解除限制
        await this.db.execute(`
          UPDATE aegis_user_restrictions
          SET expires_at = NOW()
          WHERE user_id = ${userId}
          AND restriction_type = '${indicator.details.restrictionType}'
        `);

        return {
          type: 'unrestrict',
          targetUserId: userId,
          reason: `自动解除限制：${indicator.details.daysClean}天无违规记录`,
          autoTriggered: true,
          details: indicator.details
        };

      case 'appeal_approved':
        // 申诉已通过的处理在申诉流程中完成
        break;
    }

    return null;
  }

  private async recordCorrection(action: CorrectionAction, indicator: FalsePositiveIndicator): Promise<void> {
    await this.db.execute(`
      INSERT INTO aegis_correction_logs (user_id, action_type, reason, auto_triggered, details)
      VALUES (
        ${action.targetUserId},
        '${action.type}',
        '${action.reason.replace(/'/g, "''")}',
        ${action.autoTriggered},
        '${JSON.stringify({ action: action.details, indicator: indicator.details })}'
      )
    `);

    // 标记误报指标已处理
    await this.db.execute(`
      INSERT INTO aegis_false_positives (user_id, indicator_type, details, confidence, corrected)
      VALUES (
        ${indicator.userId},
        '${indicator.indicatorType}',
        '${JSON.stringify(indicator.details)}',
        ${indicator.confidence},
        true
      )
    `);
  }

  private async autoReviewAppeal(
    appealData: { userId: number; decisionId: number; reason: string; evidence?: string },
    decision: any
  ): Promise<{ autoApprove: boolean; reason: string }> {
    // 自动审核条件检查

    // 1. 检查用户历史申诉成功率
    const historyResult = await this.db.execute(`
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN status IN ('approved', 'auto_approved') THEN 1 ELSE 0 END) as approved
      FROM aegis_appeals
      WHERE user_id = ${appealData.userId}
      AND status != 'rejected'
    `);

    const history = historyResult.rows[0] as any;
    const successRate = history.total > 0 ? history.approved / history.total : 0;

    // 如果历史申诉成功率很高，增加自动通过概率
    if (successRate >= 0.8 && history.total >= 3) {
      return { autoApprove: true, reason: '历史申诉记录良好' };
    }

    // 2. 检查原决定的置信度
    if (decision.confidence && decision.confidence < 0.6) {
      return { autoApprove: true, reason: '原决定置信度较低' };
    }

    // 3. 检查风险分数是否在临界值
    if (decision.risk_score && decision.risk_score < 75) {
      return { autoApprove: true, reason: '风险分数接近临界值' };
    }

    // 4. 检查是否有证据支持
    if (appealData.evidence && appealData.evidence.length > 50) {
      // 有充分证据，给予自动审核
      return { autoApprove: true, reason: '提供了充分证据' };
    }

    // 5. 检查是否是首次违规
    const violationResult = await this.db.execute(`
      SELECT COUNT(*) as count FROM aegis_auto_decisions
      WHERE user_id = ${appealData.userId}
      AND action IN ('restrict', 'ban')
    `);

    const violationCount = parseInt((violationResult.rows[0] as any)?.count || '0');
    if (violationCount === 1) {
      return { autoApprove: true, reason: '首次违规，给予改正机会' };
    }

    // 不满足自动审核条件，需要人工审核
    return { autoApprove: false, reason: '需要人工审核' };
  }

  private async executeAppealCorrection(appealId: number, userId: number, decision: any): Promise<void> {
    // 解封
    if (decision.action === 'ban') {
      await this.db.execute(`
        UPDATE users SET ban_status = 'active' WHERE id = ${userId}
      `);
    }

    // 解除限制
    if (decision.action === 'restrict') {
      await this.db.execute(`
        DELETE FROM aegis_user_restrictions WHERE user_id = ${userId}
      `);
    }

    // 更新风险档案
    await this.db.execute(`
      UPDATE aegis_risk_profiles
      SET risk_score = GREATEST(risk_score - 20, 0),
        risk_level = CASE 
          WHEN risk_score - 20 < 35 THEN 'low'
          WHEN risk_score - 20 < 60 THEN 'medium'
          ELSE risk_level
        END
      WHERE user_id = ${userId}
    `);
  }

  private async recordFalsePositiveCase(appealId: number): Promise<void> {
    // 获取申诉详情用于学习
    const result = await this.db.execute(`
      SELECT 
        a.*,
        d.risk_score,
        d.confidence,
        d.details as decision_details
      FROM aegis_appeals a
      JOIN aegis_auto_decisions d ON a.decision_id = d.id
      WHERE a.id = ${appealId}
    `);

    if (result.rows.length > 0) {
      const caseData = result.rows[0] as any;
      
      // 记录为误报案例，用于模型优化
      await this.db.execute(`
        INSERT INTO aegis_false_positives (user_id, indicator_type, details, confidence)
        VALUES (
          ${caseData.user_id},
          'appeal_approved',
          '${JSON.stringify({
            appealId: caseData.id,
            decisionId: caseData.decision_id,
            originalRiskScore: caseData.risk_score,
            originalConfidence: caseData.confidence,
            appealReason: caseData.reason
          })}',
          0.95
        )
      `);
    }
  }
}

// ==================== 白名单学习系统 ====================

export class WhitelistLearner {
  private db: any;

  async initialize(): Promise<void> {
    this.db = await getDb();
    await ensureAegisTables();
  }

  /**
   * 从正常用户行为中学习，识别可信任模式
   */
  async learnFromNormalUsers(): Promise<{
    learnedPatterns: number;
    newWhitelistEntries: number;
  }> {
    await this.initialize();

    let learnedPatterns = 0;
    let newWhitelistEntries = 0;

    // 识别长期正常行为的用户，将其加入白名单候选
    const normalUsersResult = await this.db.execute(`
      SELECT 
        u.id,
        u.email,
        u.created_at,
        COUNT(DISTINCT p.id) as post_count,
        COUNT(DISTINCT c.id) as comment_count,
        COUNT(DISTINCT bl.id) as behavior_logs,
        MAX(bl.created_at) as last_activity
      FROM users u
      LEFT JOIN posts p ON u.id = p.user_id
      LEFT JOIN comments c ON u.id = c.user_id
      LEFT JOIN aegis_behavior_logs bl ON u.id = bl.user_id
      WHERE u.ban_status != 'banned'
      AND u.created_at < NOW() - INTERVAL '90 days'
      AND NOT EXISTS (
        SELECT 1 FROM aegis_risk_events e 
        WHERE e.user_id = u.id 
        AND e.event_level IN ('danger', 'critical')
        AND e.created_at > NOW() - INTERVAL '90 days'
      )
      GROUP BY u.id
      HAVING COUNT(DISTINCT bl.id) >= 10
      AND COUNT(DISTINCT bl.id) = SUM(CASE WHEN bl.risk_level IN ('safe', 'low') THEN 1 ELSE 0 END)
    `);

    for (const user of normalUsersResult.rows) {
      const userData = user as any;
      
      // 检查是否已在白名单
      const existingResult = await this.db.execute(`
        SELECT 1 FROM aegis_whitelist
        WHERE list_type = 'user' AND target_value = '${userData.id}'
      `);

      if (existingResult.rows.length === 0) {
        // 加入白名单
        await this.db.execute(`
          INSERT INTO aegis_whitelist (list_type, target_value, reason, created_by)
          VALUES ('user', '${userData.id}', '系统学习：90天正常行为模式', 0)
        `);
        newWhitelistEntries++;
      }

      learnedPatterns++;
    }

    // 学习正常IP模式
    const ipPatternsResult = await this.db.execute(`
      SELECT 
        bl.ip_address,
        COUNT(DISTINCT bl.user_id) as user_count,
        COUNT(*) as total_requests,
        SUM(CASE WHEN bl.risk_level IN ('safe', 'low') THEN 1 ELSE 0 END) as safe_requests
      FROM aegis_behavior_logs bl
      JOIN users u ON bl.user_id = u.id
      WHERE u.ban_status != 'banned'
      AND bl.created_at > NOW() - INTERVAL '30 days'
      GROUP BY bl.ip_address
      HAVING COUNT(DISTINCT bl.user_id) = 1
      AND COUNT(*) >= 100
      AND COUNT(*) = SUM(CASE WHEN bl.risk_level IN ('safe', 'low') THEN 1 ELSE 0 END)
    `);

    for (const ip of ipPatternsResult.rows) {
      const ipData = ip as any;
      
      const existingResult = await this.db.execute(`
        SELECT 1 FROM aegis_whitelist
        WHERE list_type = 'ip' AND target_value = '${ipData.ip_address}'
      `);

      if (existingResult.rows.length === 0) {
        await this.db.execute(`
          INSERT INTO aegis_whitelist (list_type, target_value, reason, created_by)
          VALUES ('ip', '${ipData.ip_address}', '系统学习：单一用户长期正常使用', 0)
        `);
        newWhitelistEntries++;
      }
    }

    return { learnedPatterns, newWhitelistEntries };
  }
}

// 导出单例
export const falsePositiveDetector = new FalsePositiveDetector();
export const whitelistLearner = new WhitelistLearner();
