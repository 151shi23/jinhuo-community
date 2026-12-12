/**
 * AEGIS 智能安全系统 - 数据库Schema
 * 包含：功能限制表、学习数据表、行为模式表
 */

import { pgTable, varchar, boolean, timestamp, serial, integer, text, json, decimal, index } from "drizzle-orm/pg-core";
import { z } from "zod";

// ==================== 功能类型定义 ====================

/** 可限制的功能类型 */
export const FEATURE_TYPES = {
  UPLOAD: 'upload',           // 上传文件
  POST: 'post',               // 发帖
  CHANNEL: 'channel',         // 创建频道
  LIKE: 'like',               // 点赞
  COMMENT: 'comment',         // 评论
  AD_REWARD: 'ad_reward',     // 看广告领🔥币
} as const;

export type FeatureType = typeof FEATURE_TYPES[keyof typeof FEATURE_TYPES];

/** 风险等级 */
export const RISK_LEVELS = {
  LOW: 'low',           // 低风险 - 1-6小时
  MEDIUM: 'medium',     // 中风险 - 6-24小时
  HIGH: 'high',         // 高风险 - 1-7天
  CRITICAL: 'critical', // 严重风险 - 永久或人工审核
} as const;

export type RiskLevel = typeof RISK_LEVELS[keyof typeof RISK_LEVELS];

/** AEGIS动作类型 */
export const AEGIS_ACTIONS = {
  ALLOW: 'allow',                 // 允许操作
  WARN: 'warn',                   // 警告用户
  RESTRICT_LIGHT: 'restrict_light',   // 轻度限制
  RESTRICT_MEDIUM: 'restrict_medium', // 中度限制
  RESTRICT_HEAVY: 'restrict_heavy',   // 重度限制
  BAN: 'ban',                     // 封禁账号
} as const;

export type AegisAction = typeof AEGIS_ACTIONS[keyof typeof AEGIS_ACTIONS];

// ==================== 用户功能限制表 ====================

export const userFeatureRestrictions = pgTable(
  "user_feature_restrictions",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull(),
    featureType: varchar("feature_type", { length: 20 }).notNull(), // upload, post, channel, like, comment, ad_reward
    reason: text("reason").notNull(),
    riskLevel: varchar("risk_level", { length: 20 }).notNull().default('low'), // low, medium, high, critical
    restrictedAt: timestamp("restricted_at", { mode: 'date' }).defaultNow(),
    expiresAt: timestamp("expires_at", { mode: 'date' }), // NULL表示永久
    isAuto: boolean("is_auto").default(true), // 是否系统自动添加
    createdBy: integer("created_by"), // 创建者ID（NULL表示系统）
    createdAt: timestamp("created_at", { mode: 'date' }).defaultNow(),
    removedAt: timestamp("removed_at", { mode: 'date' }), // 移除时间
    removedBy: integer("removed_by"), // 移除者ID
  },
  (table) => ({
    userIdIdx: index("user_feature_restrictions_user_id_idx").on(table.userId),
    featureTypeIdx: index("user_feature_restrictions_feature_type_idx").on(table.featureType),
    expiresAtIdx: index("user_feature_restrictions_expires_at_idx").on(table.expiresAt),
    activeIdx: index("user_feature_restrictions_active_idx").on(table.removedAt),
  })
);

// ==================== AEGIS学习数据表 ====================

export const aegisLearningData = pgTable(
  "aegis_learning_data",
  {
    id: serial("id").primaryKey(),
    eventType: varchar("event_type", { length: 50 }).notNull(), // post_create, comment_create, like, upload, etc.
    userId: integer("user_id"),
    
    // 特征数据（JSON）
    features: json("features").notNull().$type<{
      // 行为特征
      actionFrequency?: number;       // 操作频率
      timeSinceLastAction?: number;   // 距上次操作时间
      sessionDuration?: number;       // 会话时长
      deviceFingerprint?: string;     // 设备指纹
      
      // 内容特征
      contentLength?: number;         // 内容长度
      hasLinks?: boolean;             // 是否包含链接
      hasMedia?: boolean;             // 是否包含媒体
      similarityScore?: number;       // 与历史内容相似度
      
      // 用户特征
      accountAge?: number;            // 账号年龄（天）
      reputationScore?: number;       // 信誉分数
      previousViolations?: number;    // 历史违规次数
      
      // 时序特征
      hourlyPattern?: number[];       // 每小时操作模式
      dailyPattern?: number[];        // 每日操作模式
      
      // 上下文特征
      ipReputation?: number;          // IP信誉分数
      geoLocation?: string;           // 地理位置
      referrer?: string;              // 来源页面
    }>(),
    
    // 采取的行动
    actionTaken: varchar("action_taken", { length: 30 }).notNull(),
    
    // 决策置信度
    confidence: decimal("confidence", { precision: 5, scale: 4 }), // 0-1
    
    // 是否正确判断（人工标注）
    wasCorrect: boolean("was_correct"),
    correctedAction: varchar("corrected_action", { length: 30 }), // 纠正后的动作
    
    // 奖励值（强化学习）
    reward: decimal("reward", { precision: 10, scale: 4 }),
    
    createdAt: timestamp("created_at", { mode: 'date' }).defaultNow(),
    feedbackAt: timestamp("feedback_at", { mode: 'date' }), // 人工反馈时间
  },
  (table) => ({
    eventTypeIdx: index("aegis_learning_data_event_type_idx").on(table.eventType),
    userIdIdx: index("aegis_learning_data_user_id_idx").on(table.userId),
    wasCorrectIdx: index("aegis_learning_data_was_correct_idx").on(table.wasCorrect),
    createdAtIdx: index("aegis_learning_data_created_at_idx").on(table.createdAt),
  })
);

// ==================== 行为模式表 ====================

export const aegisBehaviorPatterns = pgTable(
  "aegis_behavior_patterns",
  {
    id: serial("id").primaryKey(),
    patternType: varchar("pattern_type", { length: 50 }).notNull(), // normal, suspicious, malicious
    
    // 模式数据（JSON）
    patternData: json("pattern_data").notNull().$type<{
      // 模式特征向量
      featureVector?: number[];
      
      // 模式描述
      description?: string;
      
      // 触发条件
      triggers?: {
        minFrequency?: number;
        maxFrequency?: number;
        timeWindow?: number;
        featureThresholds?: Record<string, number>;
      };
      
      // 推荐动作
      recommendedAction?: string;
    }>(),
    
    // 置信度
    confidence: decimal("confidence", { precision: 5, scale: 4 }).default('0.5'),
    
    // 出现次数
    occurrenceCount: integer("occurrence_count").default(1),
    
    // 最后发现时间
    lastSeen: timestamp("last_seen", { mode: 'date' }).defaultNow(),
    
    // 是否恶意模式
    isMalicious: boolean("is_malicious").default(false),
    
    // 模式标签
    tags: json("tags").$type<string[]>(),
    
    // 模型版本
    modelVersion: varchar("model_version", { length: 20 }).default('1.0'),
    
    createdAt: timestamp("created_at", { mode: 'date' }).defaultNow(),
    updatedAt: timestamp("updated_at", { mode: 'date' }).defaultNow(),
  },
  (table) => ({
    patternTypeIdx: index("aegis_behavior_patterns_pattern_type_idx").on(table.patternType),
    isMaliciousIdx: index("aegis_behavior_patterns_is_malicious_idx").on(table.isMalicious),
    confidenceIdx: index("aegis_behavior_patterns_confidence_idx").on(table.confidence),
  })
);

// ==================== 用户行为画像表 ====================

export const aegisUserProfiles = pgTable(
  "aegis_user_profiles",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").notNull().unique(),
    
    // 信誉分数 (0-100)
    reputationScore: integer("reputation_score").default(50),
    
    // 风险评分 (0-100)
    riskScore: integer("risk_score").default(0),
    
    // 行为统计
    stats: json("stats").$type<{
      totalPosts?: number;
      totalComments?: number;
      totalLikes?: number;
      totalUploads?: number;
      totalAdWatches?: number;
      totalChannels?: number;
      
      // 时间分布
      activeHours?: number[];       // 活跃时段分布
      activeDays?: number[];        // 活跃日分布
      
      // 违规记录
      violations?: number;
      warnings?: number;
      restrictions?: number;
    }>(),
    
    // 行为模式ID列表
    matchedPatterns: json("matched_patterns").$type<number[]>(),
    
    // 最后活跃时间
    lastActiveAt: timestamp("last_active_at", { mode: 'date' }),
    
    // 最后风险评估时间
    lastRiskAssessment: timestamp("last_risk_assessment", { mode: 'date' }),
    
    createdAt: timestamp("created_at", { mode: 'date' }).defaultNow(),
    updatedAt: timestamp("updated_at", { mode: 'date' }).defaultNow(),
  },
  (table) => ({
    userIdIdx: index("aegis_user_profiles_user_id_idx").on(table.userId),
    reputationScoreIdx: index("aegis_user_profiles_reputation_score_idx").on(table.reputationScore),
    riskScoreIdx: index("aegis_user_profiles_risk_score_idx").on(table.riskScore),
  })
);

// ==================== 模型训练历史表 ====================

export const aegisModelHistory = pgTable(
  "aegis_model_history",
  {
    id: serial("id").primaryKey(),
    version: varchar("version", { length: 20 }).notNull(),
    
    // 训练参数
    trainingParams: json("training_params").$type<{
      epochs?: number;
      batchSize?: number;
      learningRate?: number;
      samplesUsed?: number;
      validationAccuracy?: number;
      trainingLoss?: number;
    }>(),
    
    // 模型性能指标
    metrics: json("metrics").$type<{
      precision?: number;
      recall?: number;
      f1Score?: number;
      falsePositiveRate?: number;
      falseNegativeRate?: number;
    }>(),
    
    // 模型文件路径
    modelPath: varchar("model_path", { length: 500 }),
    
    // 是否当前使用的模型
    isActive: boolean("is_active").default(false),
    
    // 训练时长（秒）
    trainingDuration: integer("training_duration"),
    
    createdAt: timestamp("created_at", { mode: 'date' }).defaultNow(),
  },
  (table) => ({
    versionIdx: index("aegis_model_history_version_idx").on(table.version),
    isActiveIdx: index("aegis_model_history_is_active_idx").on(table.isActive),
  })
);

// ==================== 类型导出 ====================

export type UserFeatureRestriction = typeof userFeatureRestrictions.$inferSelect;
export type AegisLearningDatum = typeof aegisLearningData.$inferSelect;
export type AegisBehaviorPattern = typeof aegisBehaviorPatterns.$inferSelect;
export type AegisUserProfile = typeof aegisUserProfiles.$inferSelect;
export type AegisModelHistory = typeof aegisModelHistory.$inferSelect;

// ==================== Zod Schemas ====================

export const featureRestrictionSchema = z.object({
  userId: z.number(),
  featureType: z.enum(Object.values(FEATURE_TYPES) as [string, ...string[]]),
  reason: z.string().min(1),
  riskLevel: z.enum(Object.values(RISK_LEVELS) as [string, ...string[]]).default('low'),
  durationHours: z.number().optional(), // 限制时长（小时），不传则根据风险等级自动计算
  isAuto: z.boolean().default(true),
});

export const checkRestrictionSchema = z.object({
  userId: z.number(),
  featureType: z.enum(Object.values(FEATURE_TYPES) as [string, ...string[]]),
});

export const learningFeedbackSchema = z.object({
  learningDataId: z.number(),
  wasCorrect: z.boolean(),
  correctedAction: z.enum(Object.values(AEGIS_ACTIONS) as [string, ...string[]]).optional(),
});
