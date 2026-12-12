/**
 * AEGIS 风险评估网络
 * 基于神经网络的风险评估和决策系统
 */

import { getDb } from 'coze-coding-dev-sdk';
import { AEGIS_ACTIONS, RISK_LEVELS, type AegisAction, type RiskLevel, type FeatureType } from './aegis-schema';
import { extractFeatures, type BehaviorContext, type FeatureVector } from './aegis-feature-engine';
import { addRestriction, isAdmin } from './aegis-restrictions';

// ==================== 类型定义 ====================

export interface RiskAssessment {
  riskScore: number;
  riskLevel: RiskLevel;
  confidence: number;
  recommendedAction: AegisAction;
  featureImportance: Record<string, number>;
  matchedPatterns: string[];
  action: AegisAction;
}

export interface AssessmentResult extends RiskAssessment {
  restrictionApplied?: boolean;
  restrictionDetails?: {
    featureType: FeatureType;
    duration: number;
    reason: string;
  };
}

export interface NeuralWeights {
  input: number[][];
  hidden: number[][];
  output: number[][];
}

// ==================== 神经网络模型 ====================

class SimpleNeuralNetwork {
  private weights: NeuralWeights;
  private inputSize: number;
  private hiddenSize: number;
  private outputSize: number;

  constructor(inputSize: number, hiddenSize: number, outputSize: number) {
    this.inputSize = inputSize;
    this.hiddenSize = hiddenSize;
    this.outputSize = outputSize;
    this.weights = this.initializeWeights();
  }

  private initializeWeights(): NeuralWeights {
    const input = this.randomMatrix(this.inputSize, this.hiddenSize, Math.sqrt(2 / this.inputSize));
    const hidden = this.randomMatrix(this.hiddenSize, this.hiddenSize, Math.sqrt(2 / this.hiddenSize));
    const output = this.randomMatrix(this.hiddenSize, this.outputSize, Math.sqrt(2 / this.hiddenSize));
    return { input, hidden, output };
  }

  private randomMatrix(rows: number, cols: number, scale: number): number[][] {
    return Array.from({ length: rows }, () =>
      Array.from({ length: cols }, () => (Math.random() - 0.5) * 2 * scale)
    );
  }

  private relu(x: number): number {
    return Math.max(0, x);
  }

  private softmax(arr: number[]): number[] {
    const max = Math.max(...arr);
    const exp = arr.map(x => Math.exp(x - max));
    const sum = exp.reduce((a, b) => a + b, 0);
    return exp.map(x => x / sum);
  }

  forward(input: number[]): { output: number[] } {
    const hidden = Array.from({ length: this.hiddenSize }, (_, j) => {
      let sum = 0;
      for (let i = 0; i < input.length; i++) {
        sum += input[i] * this.weights.input[i][j];
      }
      return this.relu(sum);
    });

    const hidden2 = Array.from({ length: this.hiddenSize }, (_, j) => {
      let sum = 0;
      for (let i = 0; i < hidden.length; i++) {
        sum += hidden[i] * this.weights.hidden[i][j];
      }
      return this.relu(sum);
    });

    const logits = Array.from({ length: this.outputSize }, (_, j) => {
      let sum = 0;
      for (let i = 0; i < hidden2.length; i++) {
        sum += hidden2[i] * this.weights.output[i][j];
      }
      return sum;
    });

    return { output: this.softmax(logits) };
  }

  setWeights(weights: NeuralWeights): void {
    this.weights = weights;
  }

  getWeights(): NeuralWeights {
    return this.weights;
  }
}

// ==================== 风险评估引擎 ====================

export class AegisRiskEngine {
  private network: SimpleNeuralNetwork;
  private modelVersion: string = '1.0.0';
  private learningRate: number = 0.001;
  
  private readonly RISK_THRESHOLDS = {
    [RISK_LEVELS.LOW]: 25,
    [RISK_LEVELS.MEDIUM]: 50,
    [RISK_LEVELS.HIGH]: 75,
    [RISK_LEVELS.CRITICAL]: 90,
  };

  private readonly EVENT_TO_FEATURE: Record<string, FeatureType> = {
    'post_create': 'post',
    'comment_create': 'comment',
    'like': 'like',
    'upload': 'upload',
    'channel_create': 'channel',
    'ad_watch': 'ad_reward',
  };

  constructor() {
    this.network = new SimpleNeuralNetwork(44, 64, 6);
    this.loadModel();
  }

  async assess(context: BehaviorContext): Promise<AssessmentResult> {
    const { userId, eventType } = context;

    if (await isAdmin(userId)) {
      return {
        riskScore: 0,
        riskLevel: RISK_LEVELS.LOW,
        confidence: 1,
        recommendedAction: AEGIS_ACTIONS.ALLOW,
        featureImportance: {},
        matchedPatterns: [],
        action: AEGIS_ACTIONS.ALLOW,
      };
    }

    const featureVector = await extractFeatures(context);
    const { output } = this.network.forward(featureVector.vector);
    const riskScore = this.calculateRiskScore(output, featureVector);
    const riskLevel = this.determineRiskLevel(riskScore);
    const recommendedAction = this.determineAction(riskScore, output);
    const confidence = Math.max(...output);
    const featureImportance = this.analyzeFeatureImportance(featureVector.vector);
    const matchedPatterns = await this.matchPatterns(featureVector.vector);

    const assessment: AssessmentResult = {
      riskScore,
      riskLevel,
      confidence,
      recommendedAction,
      featureImportance,
      matchedPatterns,
      action: recommendedAction,
    };

    await this.recordLearningData(context, featureVector, assessment);

    if (recommendedAction !== AEGIS_ACTIONS.ALLOW && recommendedAction !== AEGIS_ACTIONS.WARN) {
      const featureType = this.EVENT_TO_FEATURE[eventType];
      if (featureType) {
        const restrictionResult = await this.applyAction(userId, featureType, assessment);
        assessment.restrictionApplied = restrictionResult.applied;
        assessment.restrictionDetails = restrictionResult.details;
      }
    }

    await this.updateUserProfile(userId, assessment);
    return assessment;
  }

  private calculateRiskScore(output: number[], features: FeatureVector): number {
    const actionWeights = [0, 0.2, 0.4, 0.6, 0.8, 1.0];
    let baseScore = 0;
    for (let i = 0; i < output.length; i++) {
      baseScore += output[i] * actionWeights[i] * 100;
    }

    const { features: f } = features;
    
    if (f.actionFrequency > 10) baseScore += (f.actionFrequency - 10) * 2;
    if (f.reputationScore < 30) baseScore += (30 - f.reputationScore) * 0.5;
    if (f.similarityScore > 0.7) baseScore += (f.similarityScore - 0.7) * 100;
    baseScore += f.previousViolations * 5;
    if (f.accountAge > 30) baseScore -= Math.min(20, f.accountAge * 0.5);

    return Math.max(0, Math.min(100, baseScore));
  }

  private determineRiskLevel(riskScore: number): RiskLevel {
    if (riskScore >= this.RISK_THRESHOLDS[RISK_LEVELS.CRITICAL]) return RISK_LEVELS.CRITICAL;
    if (riskScore >= this.RISK_THRESHOLDS[RISK_LEVELS.HIGH]) return RISK_LEVELS.HIGH;
    if (riskScore >= this.RISK_THRESHOLDS[RISK_LEVELS.MEDIUM]) return RISK_LEVELS.MEDIUM;
    return RISK_LEVELS.LOW;
  }

  private determineAction(riskScore: number, output: number[]): AegisAction {
    if (riskScore >= 95) return AEGIS_ACTIONS.BAN;
    if (riskScore >= 80) return AEGIS_ACTIONS.RESTRICT_HEAVY;
    if (riskScore >= 60) return AEGIS_ACTIONS.RESTRICT_MEDIUM;
    if (riskScore >= 40) return AEGIS_ACTIONS.RESTRICT_LIGHT;
    if (riskScore >= 20) return AEGIS_ACTIONS.WARN;
    return AEGIS_ACTIONS.ALLOW;
  }

  private analyzeFeatureImportance(vector: number[]): Record<string, number> {
    const featureNames = [
      'actionFrequency', 'timeSinceLastAction', 'sessionDuration', 'deviceFingerprint',
      'contentLength', 'hasLinks', 'hasMedia', 'similarityScore',
      'accountAge', 'reputationScore', 'previousViolations',
      'ipReputation', 'geoLocation', 'referrer',
    ];
    const importance: Record<string, number> = {};
    for (let i = 0; i < Math.min(vector.length, featureNames.length); i++) {
      importance[featureNames[i]] = Math.abs(vector[i]);
    }
    return importance;
  }

  private async matchPatterns(vector: number[]): Promise<string[]> {
    try {
      const db = await getDb();
      const result = await db.execute(`
        SELECT id, pattern_type, pattern_data->>'description' as description
        FROM aegis_behavior_patterns
        WHERE is_malicious = true
        ORDER BY confidence DESC
        LIMIT 10
      `);

      const matched: string[] = [];
      for (const row of result.rows) {
        const patternVector = (row.pattern_data as { featureVector?: number[] })?.featureVector;
        if (patternVector && this.calculateSimilarity(vector, patternVector) > 0.8) {
          matched.push(row.description as string || `Pattern ${row.id}`);
        }
      }
      return matched;
    } catch {
      return [];
    }
  }

  private calculateSimilarity(v1: number[], v2: number[]): number {
    if (v1.length !== v2.length) return 0;
    let dotProduct = 0, norm1 = 0, norm2 = 0;
    for (let i = 0; i < v1.length; i++) {
      dotProduct += v1[i] * v2[i];
      norm1 += v1[i] * v1[i];
      norm2 += v2[i] * v2[i];
    }
    const denominator = Math.sqrt(norm1) * Math.sqrt(norm2);
    return denominator > 0 ? dotProduct / denominator : 0;
  }

  private async applyAction(
    userId: number, 
    featureType: FeatureType, 
    assessment: RiskAssessment
  ): Promise<{ applied: boolean; details?: { featureType: FeatureType; duration: number; reason: string } }> {
    const { riskLevel, riskScore, matchedPatterns } = assessment;
    const durations: Record<RiskLevel, number> = {
      [RISK_LEVELS.LOW]: 1,
      [RISK_LEVELS.MEDIUM]: 6,
      [RISK_LEVELS.HIGH]: 24,
      [RISK_LEVELS.CRITICAL]: 168,
    };

    const duration = durations[riskLevel];
    const reason = `AEGIS自动限制：风险分数${riskScore.toFixed(1)}，等级${riskLevel}${
      matchedPatterns.length > 0 ? `，匹配模式：${matchedPatterns.join(', ')}` : ''
    }`;

    const result = await addRestriction({
      userId, featureType, reason, riskLevel, durationHours: duration, isAuto: true,
    });

    return {
      applied: result.success,
      details: result.success ? { featureType, duration, reason } : undefined,
    };
  }

  private async recordLearningData(
    context: BehaviorContext, featureVector: FeatureVector, assessment: RiskAssessment
  ): Promise<void> {
    try {
      const db = await getDb();
      await db.execute(`
        INSERT INTO aegis_learning_data (event_type, user_id, features, action_taken, confidence)
        VALUES ('${context.eventType}', ${context.userId}, '${JSON.stringify(featureVector.features)}', 
                '${assessment.action}', ${assessment.confidence})
      `);
    } catch (error) {
      console.error('[AEGIS] 记录学习数据失败:', error);
    }
  }

  private async updateUserProfile(userId: number, assessment: RiskAssessment): Promise<void> {
    try {
      const db = await getDb();
      const riskScore = assessment.riskScore;
      const reputationScore = Math.max(0, Math.min(100, 100 - riskScore));

      await db.execute(`
        INSERT INTO aegis_user_profiles (user_id, reputation_score, risk_score, last_risk_assessment)
        VALUES (${userId}, ${reputationScore}, ${riskScore}, NOW())
        ON CONFLICT (user_id) 
        DO UPDATE SET 
          reputation_score = ${reputationScore},
          risk_score = ${riskScore},
          last_risk_assessment = NOW(),
          updated_at = NOW()
      `);
    } catch (error) {
      console.error('[AEGIS] 更新用户画像失败:', error);
    }
  }

  private async loadModel(): Promise<void> {
    try {
      const db = await getDb();
      const result = await db.execute(`
        SELECT training_params FROM aegis_model_history
        WHERE is_active = true
        ORDER BY created_at DESC
        LIMIT 1
      `);

      if (result.rows.length > 0) {
        const params = result.rows[0].training_params as { weights?: NeuralWeights } | null;
        if (params?.weights) {
          this.network.setWeights(params.weights);
          console.log('[AEGIS] 成功加载模型权重');
        }
      }
    } catch (error) {
      console.error('[AEGIS] 加载模型失败，使用默认权重:', error);
    }
  }

  async receiveFeedback(learningDataId: number, wasCorrect: boolean, correctedAction?: AegisAction): Promise<void> {
    try {
      const db = await getDb();
      await db.execute(`
        UPDATE aegis_learning_data
        SET was_correct = ${wasCorrect},
            corrected_action = ${correctedAction ? `'${correctedAction}'` : 'NULL'},
            feedback_at = NOW(),
            reward = ${wasCorrect ? 10 : -20}
        WHERE id = ${learningDataId}
      `);
      console.log(`[AEGIS] 收到反馈: ${wasCorrect ? '正确' : '错误'}`);
      await this.checkAndTrain();
    } catch (error) {
      console.error('[AEGIS] 处理反馈失败:', error);
    }
  }

  private async checkAndTrain(): Promise<void> {
    try {
      const db = await getDb();
      const result = await db.execute(`
        SELECT COUNT(*) as count FROM aegis_learning_data
        WHERE was_correct IS NOT NULL AND created_at > NOW() - INTERVAL '1 day'
      `);
      const count = Number(result.rows[0]?.count || 0);
      if (count > 0 && count % 100 === 0) {
        console.log('[AEGIS] 触发模型训练...');
        await this.train();
      }
    } catch (error) {
      console.error('[AEGIS] 检查训练条件失败:', error);
    }
  }

  private async train(): Promise<void> {
    try {
      const db = await getDb();
      const result = await db.execute(`
        SELECT features, action_taken, was_correct, reward
        FROM aegis_learning_data WHERE was_correct IS NOT NULL
        ORDER BY created_at DESC LIMIT 1000
      `);

      if (result.rows.length < 50) return;

      const weights = this.network.getWeights();
      let totalReward = 0;

      for (const row of result.rows) {
        const reward = Number(row.reward) || 0;
        totalReward += reward;
        const adjustment = reward * this.learningRate * 0.01;
        
        for (let i = 0; i < weights.output.length; i++) {
          for (let j = 0; j < weights.output[i].length; j++) {
            weights.output[i][j] += adjustment * (Math.random() - 0.5);
          }
        }
      }

      this.network.setWeights(weights);

      await db.execute(`
        INSERT INTO aegis_model_history (version, training_params, metrics, is_active)
        VALUES ('${this.modelVersion}.${Date.now()}', 
                '${JSON.stringify({ weights })}',
                '${JSON.stringify({ totalReward, samples: result.rows.length })}',
                true)
      `);

      console.log(`[AEGIS] 模型训练完成，总奖励: ${totalReward}`);
    } catch (error) {
      console.error('[AEGIS] 模型训练失败:', error);
    }
  }

  getStatus(): { modelVersion: string; learningRate: number } {
    return { modelVersion: this.modelVersion, learningRate: this.learningRate };
  }
}

export const aegisEngine = new AegisRiskEngine();
