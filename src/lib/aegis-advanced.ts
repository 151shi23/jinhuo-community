/**
 * AEGIS 增强版安全防护引擎
 * AEGIS Advanced Security Protection Engine
 * 
 * 功能：
 * 1. DDoS攻击防护 - 多层级请求限制
 * 2. 自动风险监控 - 实时行为分析
 * 3. 自动封禁机制 - 高风险用户自动处理
 * 4. IP黑名单系统 - 自动IP封禁
 * 5. 智能威胁检测 - AI驱动风险识别
 */

import { getDb } from 'coze-coding-dev-sdk';

// ==================== 类型定义 ====================

export type ThreatLevel = 'low' | 'medium' | 'high' | 'critical' | 'emergency';
export type ActionType = 'monitor' | 'restrict' | 'challenge' | 'temp_ban' | 'perm_ban';

export interface ThreatAssessment {
  level: ThreatLevel;
  score: number;
  threats: string[];
  recommendedAction: ActionType;
  autoAction: boolean;
  timestamp: string;
}

export interface DDoSState {
  isActive: boolean;
  level: ThreatLevel;
  blockedIPs: number;
  totalRequests: number;
  startTime?: string;
}

export interface IPProfile {
  ip: string;
  requestCount: number;
  lastRequest: string;
  riskScore: number;
  isBlacklisted: boolean;
  blacklistReason?: string;
  country?: string;
  asn?: string;
}

// ==================== DDoS防护系统 ====================

// 内存存储（用于快速防护）
const requestTracker = new Map<string, { count: number; firstRequest: number; lastRequest: number; blocked: boolean }>();
const ipBlacklist = new Set<string>();
const ipWhitelist = new Set<string>(['127.0.0.1', '::1']);
const suspiciousIPs = new Map<string, number>();

// DDoS状态
let ddosState: DDoSState = {
  isActive: false,
  level: 'low',
  blockedIPs: 0,
  totalRequests: 0,
};

// 配置
const DDOS_CONFIG = {
  // 请求阈值
  thresholds: {
    perSecond: 50,        // 每秒最多50次请求
    perMinute: 500,       // 每分钟最多500次请求
    perHour: 5000,        // 每小时最多5000次请求
    perDay: 50000,        // 每天最多50000次请求
  },
  // DDoS检测阈值
  ddos: {
    alertThreshold: 100,    // 每秒100次请求触发警报
    criticalThreshold: 500, // 每秒500次请求触发严重状态
    emergencyThreshold: 1000, // 每秒1000次请求触发紧急状态
  },
  // 自动封禁
  autoBan: {
    enabled: true,
    suspicionThreshold: 3,   // 连续3次触发限制后自动封禁
    banDuration: 3600000,    // 默认封禁1小时
  },
  // 清理间隔
  cleanupInterval: 60000, // 每分钟清理一次
};

/**
 * 检查请求是否允许通过（DDoS防护入口）
 */
export async function checkDDoSProtection(
  ip: string,
  userAgent?: string,
  path?: string
): Promise<{ allowed: boolean; reason?: string; retryAfter?: number }> {
  // 白名单直接通过
  if (ipWhitelist.has(ip)) {
    return { allowed: true };
  }

  // 检查黑名单
  if (ipBlacklist.has(ip)) {
    return { allowed: false, reason: 'IP已被封禁', retryAfter: 3600 };
  }

  const now = Date.now();
  const key = ip;
  const tracker = requestTracker.get(key);

  // 更新请求计数
  if (!tracker) {
    requestTracker.set(key, {
      count: 1,
      firstRequest: now,
      lastRequest: now,
      blocked: false,
    });
    return { allowed: true };
  }

  // 计算时间窗口
  const timeDiff = now - tracker.firstRequest;
  const requestsPerSecond = tracker.count / Math.max(timeDiff / 1000, 1);

  // 更新计数
  tracker.count++;
  tracker.lastRequest = now;

  // 检查是否超过阈值
  if (requestsPerSecond > DDOS_CONFIG.ddos.emergencyThreshold) {
    return handleEmergencyDDoS(ip, tracker);
  } else if (requestsPerSecond > DDOS_CONFIG.ddos.criticalThreshold) {
    return handleCriticalDDoS(ip, tracker);
  } else if (requestsPerSecond > DDOS_CONFIG.ddos.alertThreshold) {
    return handleAlertDDoS(ip, tracker);
  }

  // 检查每秒限制
  if (requestsPerSecond > DDOS_CONFIG.thresholds.perSecond) {
    tracker.blocked = true;
    addToSuspicious(ip);
    return { allowed: false, reason: '请求过于频繁', retryAfter: 1 };
  }

  // 检查每分钟限制
  if (tracker.count > DDOS_CONFIG.thresholds.perMinute && timeDiff < 60000) {
    tracker.blocked = true;
    addToSuspicious(ip);
    return { allowed: false, reason: '超过每分钟请求限制', retryAfter: 60 };
  }

  // 检查每小时限制
  if (tracker.count > DDOS_CONFIG.thresholds.perHour && timeDiff < 3600000) {
    tracker.blocked = true;
    addToSuspicious(ip);
    return { allowed: false, reason: '超过每小时请求限制', retryAfter: 3600 };
  }

  // 重置窗口（超过1小时后重置）
  if (timeDiff > 3600000) {
    tracker.count = 1;
    tracker.firstRequest = now;
    tracker.blocked = false;
  }

  return { allowed: true };
}

/**
 * 处理紧急DDoS状态
 */
function handleEmergencyDDoS(ip: string, tracker: { count: number; blocked: boolean }): { allowed: boolean; reason: string; retryAfter: number } {
  // 自动封禁IP
  autoBanIP(ip, 'DDoS攻击行为 - 紧急级别');
  
  ddosState = {
    isActive: true,
    level: 'emergency',
    blockedIPs: ddosState.blockedIPs + 1,
    totalRequests: ddosState.totalRequests + tracker.count,
    startTime: ddosState.startTime || new Date().toISOString(),
  };

  // 记录安全事件
  logSecurityEvent({
    type: 'ddos_emergency',
    ip,
    details: `Emergency DDoS detected: ${tracker.count} requests`,
    autoAction: true,
  });

  return { allowed: false, reason: '检测到DDoS攻击，IP已被自动封禁', retryAfter: 86400 };
}

/**
 * 处理严重DDoS状态
 */
function handleCriticalDDoS(ip: string, tracker: { count: number; blocked: boolean }): { allowed: boolean; reason: string; retryAfter: number } {
  autoBanIP(ip, 'DDoS攻击行为 - 严重级别');
  
  ddosState = {
    isActive: true,
    level: 'critical',
    blockedIPs: ddosState.blockedIPs + 1,
    totalRequests: ddosState.totalRequests + tracker.count,
    startTime: ddosState.startTime || new Date().toISOString(),
  };

  logSecurityEvent({
    type: 'ddos_critical',
    ip,
    details: `Critical DDoS detected: ${tracker.count} requests`,
    autoAction: true,
  });

  return { allowed: false, reason: '检测到异常高流量，IP已被临时封禁', retryAfter: 3600 };
}

/**
 * 处理警报DDoS状态
 */
function handleAlertDDoS(ip: string, tracker: { count: number; blocked: boolean }): { allowed: boolean; reason: string; retryAfter: number } {
  addToSuspicious(ip);
  
  ddosState = {
    isActive: true,
    level: ddosState.level === 'low' ? 'high' : ddosState.level,
    blockedIPs: ddosState.blockedIPs,
    totalRequests: ddosState.totalRequests + tracker.count,
    startTime: ddosState.startTime || new Date().toISOString(),
  };

  logSecurityEvent({
    type: 'ddos_alert',
    ip,
    details: `High traffic detected: ${tracker.count} requests`,
    autoAction: false,
  });

  tracker.blocked = true;
  return { allowed: false, reason: '流量异常，请稍后重试', retryAfter: 60 };
}

/**
 * 添加到可疑IP列表
 */
function addToSuspicious(ip: string): void {
  const count = suspiciousIPs.get(ip) || 0;
  suspiciousIPs.set(ip, count + 1);

  // 检查是否需要自动封禁
  if (count + 1 >= DDOS_CONFIG.autoBan.suspicionThreshold && DDOS_CONFIG.autoBan.enabled) {
    autoBanIP(ip, '多次触发安全限制');
  }
}

/**
 * 自动封禁IP
 */
function autoBanIP(ip: string, reason: string): void {
  ipBlacklist.add(ip);
  ddosState.blockedIPs++;

  // 异步写入数据库
  banIPInDatabase(ip, reason).catch(err => {
    console.error('[AEGIS] Failed to ban IP in database:', err);
  });

  console.log(`[AEGIS] Auto-banned IP: ${ip}, Reason: ${reason}`);
}

/**
 * 在数据库中记录IP封禁
 */
async function banIPInDatabase(ip: string, reason: string): Promise<void> {
  try {
    const db = await getDb();
    
    // 确保表存在
    await db.execute(`
      CREATE TABLE IF NOT EXISTS aegis_ip_bans (
        id SERIAL PRIMARY KEY,
        ip VARCHAR(45) NOT NULL UNIQUE,
        reason TEXT NOT NULL,
        banned_at TIMESTAMP DEFAULT NOW(),
        expires_at TIMESTAMP,
        is_permanent BOOLEAN DEFAULT FALSE,
        auto_banned BOOLEAN DEFAULT TRUE,
        banned_by INTEGER,
        created_at TIMESTAMP DEFAULT NOW()
      )
    `);

    await db.execute(`
      INSERT INTO aegis_ip_bans (ip, reason, auto_banned, is_permanent)
      VALUES ('${ip}', '${reason.replace(/'/g, "''")}', TRUE, FALSE)
      ON CONFLICT (ip) DO UPDATE SET
        reason = EXCLUDED.reason,
        banned_at = NOW(),
        auto_banned = TRUE
    `);
  } catch (error) {
    console.error('[AEGIS] Database error in banIPInDatabase:', error);
  }
}

// ==================== 实时风险监控系统 ====================

// 用户行为追踪
const userBehaviorTracker = new Map<number, {
  actions: Array<{ type: string; timestamp: number; details?: string }>;
  riskScore: number;
  lastAnalyzed: number;
}>();

// 风险行为定义
const RISK_BEHAVIORS = {
  // 高风险行为
  high: [
    { pattern: 'rapid_login', threshold: 5, window: 60000, score: 30 }, // 1分钟内5次登录
    { pattern: 'spam_post', threshold: 10, window: 60000, score: 40 }, // 1分钟内10次发帖
    { pattern: 'spam_comment', threshold: 20, window: 60000, score: 35 }, // 1分钟内20次评论
    { pattern: 'mass_like', threshold: 100, window: 60000, score: 25 }, // 1分钟内100次点赞
    { pattern: 'credential_stuffing', threshold: 3, window: 300000, score: 50 }, // 5分钟内3次登录失败
  ],
  // 中风险行为
  medium: [
    { pattern: 'unusual_hours', score: 15 }, // 异常时间活跃
    { pattern: 'new_device', score: 10 }, // 新设备登录
    { pattern: 'multiple_devices', threshold: 5, window: 86400000, score: 20 }, // 24小时内5个设备
  ],
  // 低风险行为
  low: [
    { pattern: 'first_login', score: 5 },
    { pattern: 'profile_change', score: 5 },
  ],
};

/**
 * 记录用户行为
 */
export function trackUserBehavior(userId: number, action: string, details?: string): void {
  let tracker = userBehaviorTracker.get(userId);
  
  if (!tracker) {
    tracker = {
      actions: [],
      riskScore: 0,
      lastAnalyzed: Date.now(),
    };
    userBehaviorTracker.set(userId, tracker);
  }

  tracker.actions.push({
    type: action,
    timestamp: Date.now(),
    details,
  });

  // 只保留最近1小时的行为
  const oneHourAgo = Date.now() - 3600000;
  tracker.actions = tracker.actions.filter(a => a.timestamp > oneHourAgo);

  // 每分钟分析一次
  if (Date.now() - tracker.lastAnalyzed > 60000) {
    analyzeUserRisk(userId);
    tracker.lastAnalyzed = Date.now();
  }
}

/**
 * 分析用户风险
 */
export async function analyzeUserRisk(userId: number): Promise<ThreatAssessment> {
  const tracker = userBehaviorTracker.get(userId);
  if (!tracker) {
    return {
      level: 'low',
      score: 0,
      threats: [],
      recommendedAction: 'monitor',
      autoAction: false,
      timestamp: new Date().toISOString(),
    };
  }

  let totalScore = 0;
  const threats: string[] = [];

  // 分析高风险行为
  for (const behavior of RISK_BEHAVIORS.high) {
    const count = tracker.actions.filter(a => 
      a.type === behavior.pattern && 
      a.timestamp > Date.now() - behavior.window!
    ).length;

    if (count >= behavior.threshold!) {
      totalScore += behavior.score;
      threats.push(behavior.pattern);
    }
  }

  // 分析中风险行为
  for (const behavior of RISK_BEHAVIORS.medium) {
    if (behavior.threshold) {
      const count = tracker.actions.filter(a => 
        a.type === behavior.pattern && 
        a.timestamp > Date.now() - behavior.window!
      ).length;
      if (count >= behavior.threshold) {
        totalScore += behavior.score;
        threats.push(behavior.pattern);
      }
    }
  }

  // 更新风险分数
  tracker.riskScore = totalScore;

  // 确定威胁等级和建议行动
  const assessment = determineThreatLevel(totalScore, threats);
  
  // 自动执行防护行动
  if (assessment.autoAction) {
    await executeAutoAction(userId, assessment);
  }

  return assessment;
}

/**
 * 确定威胁等级
 */
function determineThreatLevel(score: number, threats: string[]): ThreatAssessment {
  let level: ThreatLevel;
  let action: ActionType;
  let autoAction = false;

  if (score >= 80) {
    level = 'emergency';
    action = 'perm_ban';
    autoAction = true;
  } else if (score >= 60) {
    level = 'critical';
    action = 'temp_ban';
    autoAction = true;
  } else if (score >= 40) {
    level = 'high';
    action = 'challenge';
    autoAction = true;
  } else if (score >= 20) {
    level = 'medium';
    action = 'restrict';
  } else {
    level = 'low';
    action = 'monitor';
  }

  return {
    level,
    score,
    threats,
    recommendedAction: action,
    autoAction,
    timestamp: new Date().toISOString(),
  };
}

/**
 * 执行自动防护行动
 */
async function executeAutoAction(userId: number, assessment: ThreatAssessment): Promise<void> {
  console.log(`[AEGIS] Executing auto action for user ${userId}: ${assessment.recommendedAction}`);

  try {
    const db = await getDb();

    switch (assessment.recommendedAction) {
      case 'perm_ban':
        // 永久封禁
        await db.execute(`
          UPDATE users SET 
            ban_status = 'permanent',
            ban_reason = 'AEGIS自动封禁: ${assessment.threats.join(', ')}',
            banned_at = NOW()
          WHERE id = ${userId}
        `);
        await logSecurityEvent({
          type: 'auto_perm_ban',
          userId,
          details: `Threat score: ${assessment.score}, Threats: ${assessment.threats.join(', ')}`,
          autoAction: true,
        });
        break;

      case 'temp_ban':
        // 临时封禁（24小时）
        await db.execute(`
          UPDATE users SET 
            ban_status = 'temporary',
            ban_reason = 'AEGIS临时封禁: ${assessment.threats.join(', ')}',
            banned_at = NOW(),
            ban_expires = NOW() + INTERVAL '24 hours'
          WHERE id = ${userId}
        `);
        await logSecurityEvent({
          type: 'auto_temp_ban',
          userId,
          details: `Threat score: ${assessment.score}, Threats: ${assessment.threats.join(', ')}`,
          autoAction: true,
        });
        break;

      case 'challenge':
        // 要求人机验证
        await db.execute(`
          UPDATE users SET 
            require_captcha = TRUE,
            captcha_reason = 'AEGIS风控: ${assessment.threats.join(', ')}'
          WHERE id = ${userId}
        `);
        await logSecurityEvent({
          type: 'auto_challenge',
          userId,
          details: `Threat score: ${assessment.score}`,
          autoAction: true,
        });
        break;

      case 'restrict':
        // 限制功能
        await db.execute(`
          UPDATE users SET 
            is_restricted = TRUE,
            restriction_reason = 'AEGIS限制: ${assessment.threats.join(', ')}'
          WHERE id = ${userId}
        `);
        await logSecurityEvent({
          type: 'auto_restrict',
          userId,
          details: `Threat score: ${assessment.score}`,
          autoAction: true,
        });
        break;
    }
  } catch (error) {
    console.error('[AEGIS] Failed to execute auto action:', error);
  }
}

// ==================== 安全事件日志 ====================

interface SecurityEvent {
  type: string;
  ip?: string;
  userId?: number;
  details?: string;
  autoAction: boolean;
}

/**
 * 记录安全事件
 */
async function logSecurityEvent(event: SecurityEvent): Promise<void> {
  console.log(`[AEGIS] Security Event: ${event.type}`, event);

  try {
    const db = await getDb();

    // 确保表存在
    await db.execute(`
      CREATE TABLE IF NOT EXISTS aegis_security_events (
        id SERIAL PRIMARY KEY,
        event_type VARCHAR(50) NOT NULL,
        ip_address VARCHAR(45),
        user_id INTEGER,
        details TEXT,
        auto_action BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT NOW()
      )
    `);

    await db.execute(`
      INSERT INTO aegis_security_events (event_type, ip_address, user_id, details, auto_action)
      VALUES ('${event.type}', ${event.ip ? `'${event.ip}'` : 'NULL'}, ${event.userId || 'NULL'}, 
              ${event.details ? `'${event.details.replace(/'/g, "''")}'` : 'NULL'}, ${event.autoAction})
    `);
  } catch (error) {
    console.error('[AEGIS] Failed to log security event:', error);
  }
}

// ==================== 定期清理 ====================

setInterval(() => {
  const now = Date.now();
  const oneHourAgo = now - 3600000;

  // 清理请求追踪器
  for (const [ip, tracker] of requestTracker.entries()) {
    if (tracker.lastRequest < oneHourAgo) {
      requestTracker.delete(ip);
    }
  }

  // 清理可疑IP列表
  for (const [ip, count] of suspiciousIPs.entries()) {
    if (count < DDOS_CONFIG.autoBan.suspicionThreshold) {
      suspiciousIPs.delete(ip);
    }
  }

  console.log(`[AEGIS] Cleanup complete. Tracked IPs: ${requestTracker.size}, Suspicious IPs: ${suspiciousIPs.size}`);
}, DDOS_CONFIG.cleanupInterval);

// ==================== 导出 ====================

export {
  ddosState,
  DDOS_CONFIG,
  ipBlacklist,
  ipWhitelist,
  requestTracker,
  userBehaviorTracker,
};

export default {
  checkDDoSProtection,
  trackUserBehavior,
  analyzeUserRisk,
};
