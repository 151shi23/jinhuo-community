/**
 * AEGIS 特征提取引擎
 * 从用户行为中提取多维特征向量，用于风险评估和学习
 */

import { getDb } from 'coze-coding-dev-sdk';
import { AEGIS_ACTIONS } from './aegis-schema';

// ==================== 类型定义 ====================

export interface UserFeatures {
  actionFrequency: number;
  timeSinceLastAction: number;
  sessionDuration: number;
  deviceFingerprint: string;
  contentLength: number;
  hasLinks: boolean;
  hasMedia: boolean;
  similarityScore: number;
  accountAge: number;
  reputationScore: number;
  previousViolations: number;
  hourlyPattern: number[];
  dailyPattern: number[];
  ipReputation: number;
  geoLocation: string;
  referrer: string;
}

export interface BehaviorContext {
  userId: number;
  eventType: string;
  content?: string;
  metadata?: Record<string, unknown>;
  ip?: string;
  userAgent?: string;
  referrer?: string;
}

export interface FeatureVector {
  features: UserFeatures;
  vector: number[];
  timestamp: number;
}

// ==================== 特征缓存 ====================

const userBehaviorCache = new Map<number, {
  lastAction: number;
  actionCount: number;
  windowStart: number;
  hourlyPattern: number[];
  dailyPattern: number[];
  recentContent: string[];
}>();

const ipReputationCache = new Map<string, { score: number; lastUpdate: number }>();

// ==================== 核心函数 ====================

/**
 * 提取用户行为特征
 */
export async function extractFeatures(context: BehaviorContext): Promise<FeatureVector> {
  const { userId, eventType, content, metadata, ip, userAgent, referrer } = context;
  const now = Date.now();

  let cache = userBehaviorCache.get(userId);
  if (!cache) {
    cache = {
      lastAction: now,
      actionCount: 0,
      windowStart: now,
      hourlyPattern: new Array(24).fill(0),
      dailyPattern: new Array(7).fill(0),
      recentContent: [],
    };
    userBehaviorCache.set(userId, cache);
  }

  const timeSinceLastAction = (now - cache.lastAction) / 1000;
  cache.lastAction = now;
  cache.actionCount++;

  const windowDuration = (now - cache.windowStart) / 60000;
  const actionFrequency = windowDuration > 0 ? cache.actionCount / windowDuration : 1;

  if (windowDuration > 1) {
    cache.windowStart = now;
    cache.actionCount = 1;
  }

  const hour = new Date().getHours();
  const day = new Date().getDay();
  cache.hourlyPattern[hour]++;
  cache.dailyPattern[day]++;

  const userProfile = await getUserProfile(userId);

  const contentLength = content?.length ?? 0;
  const hasLinks = /https?:\/\/[^\s]+/i.test(content ?? '');
  const hasMedia = metadata?.hasMedia === true || /\.(jpg|jpeg|png|gif|mp4|webm)/i.test(content ?? '');
  
  const similarityScore = calculateContentSimilarity(content ?? '', cache.recentContent);
  
  if (content && content.length > 10) {
    cache.recentContent.push(content.substring(0, 200));
    if (cache.recentContent.length > 20) {
      cache.recentContent.shift();
    }
  }

  const ipReputation = await getIPReputation(ip ?? 'unknown');

  const features: UserFeatures = {
    actionFrequency: Math.min(actionFrequency, 100),
    timeSinceLastAction: Math.min(timeSinceLastAction, 3600),
    sessionDuration: 0,
    deviceFingerprint: generateDeviceFingerprint(userAgent ?? '', ip ?? ''),
    contentLength: Math.min(contentLength, 10000),
    hasLinks,
    hasMedia,
    similarityScore,
    accountAge: userProfile.accountAge,
    reputationScore: userProfile.reputationScore,
    previousViolations: userProfile.violations,
    hourlyPattern: normalizeArray(cache.hourlyPattern),
    dailyPattern: normalizeArray(cache.dailyPattern),
    ipReputation,
    geoLocation: '',
    referrer: referrer ?? '',
  };

  const vector = featuresToVector(features);

  return { features, vector, timestamp: now };
}

/**
 * 将特征转换为向量
 */
function featuresToVector(features: UserFeatures): number[] {
  return [
    normalizeValue(features.actionFrequency, 0, 100),
    normalizeValue(features.timeSinceLastAction, 0, 3600),
    normalizeValue(features.sessionDuration, 0, 7200),
    stringHash(features.deviceFingerprint, 0, 1),
    normalizeValue(features.contentLength, 0, 10000),
    features.hasLinks ? 1 : 0,
    features.hasMedia ? 1 : 0,
    features.similarityScore,
    normalizeValue(features.accountAge, 0, 365),
    normalizeValue(features.reputationScore, 0, 100),
    normalizeValue(features.previousViolations, 0, 50),
    ...features.hourlyPattern,
    ...features.dailyPattern,
    normalizeValue(features.ipReputation, 0, 100),
    stringHash(features.geoLocation, 0, 1),
    stringHash(features.referrer, 0, 1),
  ];
}

/**
 * 获取用户画像
 */
async function getUserProfile(userId: number): Promise<{
  accountAge: number;
  reputationScore: number;
  violations: number;
}> {
  try {
    const db = await getDb();
    
    const profileResult = await db.execute(`
      SELECT reputation_score, stats FROM aegis_user_profiles WHERE user_id = ${userId}
    `);

    const userResult = await db.execute(`
      SELECT created_at FROM users WHERE id = ${userId}
    `);

    const accountAge = userResult.rows.length > 0
      ? Math.floor((Date.now() - new Date(userResult.rows[0].created_at as Date).getTime()) / 86400000)
      : 0;

    if (profileResult.rows.length > 0) {
      const stats = profileResult.rows[0].stats as { violations?: number } | null;
      return {
        accountAge,
        reputationScore: Number(profileResult.rows[0].reputation_score) || 50,
        violations: stats?.violations || 0,
      };
    }

    await db.execute(`
      INSERT INTO aegis_user_profiles (user_id, reputation_score, stats)
      VALUES (${userId}, 50, '{"violations": 0}')
      ON CONFLICT (user_id) DO NOTHING
    `);

    return { accountAge, reputationScore: 50, violations: 0 };
  } catch (error) {
    console.error('[AEGIS] 获取用户画像失败:', error);
    return { accountAge: 0, reputationScore: 50, violations: 0 };
  }
}

/**
 * 获取IP信誉分数
 */
async function getIPReputation(ip: string): Promise<number> {
  if (!ip || ip === 'unknown') return 70;

  const cached = ipReputationCache.get(ip);
  if (cached && Date.now() - cached.lastUpdate < 3600000) {
    return cached.score;
  }

  try {
    const db = await getDb();
    const result = await db.execute(`
      SELECT COUNT(*) as violations
      FROM aegis_learning_data
      WHERE features->>'ip' = '${ip}'
        AND was_correct = false
    `);

    const violations = Number(result.rows[0]?.violations || 0);
    const score = Math.max(0, 100 - violations * 10);
    
    ipReputationCache.set(ip, { score, lastUpdate: Date.now() });
    return score;
  } catch {
    return 70;
  }
}

/**
 * 计算内容相似度
 */
function calculateContentSimilarity(content: string, recentContent: string[]): number {
  if (!content || content.length < 10 || recentContent.length === 0) return 0;

  const contentLower = content.toLowerCase().substring(0, 200);
  let maxSimilarity = 0;

  for (const recent of recentContent) {
    const similarity = calculateJaccardSimilarity(contentLower, recent.toLowerCase());
    maxSimilarity = Math.max(maxSimilarity, similarity);
  }

  return maxSimilarity;
}

/**
 * 计算Jaccard相似度
 */
function calculateJaccardSimilarity(str1: string, str2: string): number {
  const words1 = new Set(str1.split(/\s+/).filter(w => w.length > 2));
  const words2 = new Set(str2.split(/\s+/).filter(w => w.length > 2));

  if (words1.size === 0 || words2.size === 0) return 0;

  const intersection = new Set([...words1].filter(x => words2.has(x)));
  const union = new Set([...words1, ...words2]);

  return intersection.size / union.size;
}

/**
 * 生成设备指纹
 */
function generateDeviceFingerprint(userAgent: string, ip: string): string {
  const combined = `${userAgent}:${ip}`;
  let hash = 0;
  for (let i = 0; i < combined.length; i++) {
    hash = ((hash << 5) - hash) + combined.charCodeAt(i);
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16);
}

/**
 * 归一化数组
 */
function normalizeArray(arr: number[]): number[] {
  const sum = arr.reduce((a, b) => a + b, 0);
  if (sum === 0) return arr.map(() => 0);
  return arr.map(v => v / sum);
}

/**
 * 归一化值到[0, 1]
 */
function normalizeValue(value: number, min: number, max: number): number {
  if (max === min) return 0.5;
  return Math.max(0, Math.min(1, (value - min) / (max - min)));
}

/**
 * 字符串哈希到指定范围
 */
function stringHash(str: string, min: number, max: number): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash = hash & hash;
  }
  return min + (Math.abs(hash) % 1000) / 1000 * (max - min);
}

/**
 * 清理过期缓存
 */
export function cleanupFeatureCache(): void {
  const now = Date.now();
  const maxAge = 3600000;

  for (const [userId, cache] of userBehaviorCache.entries()) {
    if (now - cache.lastAction > maxAge) {
      userBehaviorCache.delete(userId);
    }
  }

  for (const [ip, data] of ipReputationCache.entries()) {
    if (now - data.lastUpdate > maxAge) {
      ipReputationCache.delete(ip);
    }
  }
}

// 定期清理缓存
if (typeof setInterval !== 'undefined') {
  setInterval(cleanupFeatureCache, 600000);
}

/**
 * 获取特征维度
 */
export function getFeatureDimension(): number {
  return 44;
}
