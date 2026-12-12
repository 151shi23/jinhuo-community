/**
 * AEGIS 反作弊系统 - 权限管理模块
 * 提供封禁用户、限制功能等最高权限操作
 * 
 * 安全措施：
 * 1. 所有操作必须验证管理员身份
 * 2. 记录完整的操作日志
 * 3. 防止对管理员账号的操作
 * 4. 防止系统自我破坏
 */

import { getDb } from 'coze-coding-dev-sdk';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';
import { ensureAegisTables } from './aegis-schema';

// 用户限制类型
export type RestrictionType = 
  | 'post'      // 禁止发帖
  | 'comment'   // 禁止评论
  | 'like'      // 禁止点赞
  | 'tip'       // 禁止打赏
  | 'message'   // 禁止私信
  | 'all';      // 全部限制

// 用户限制记录接口
export interface UserRestriction {
  id: number;
  user_id: number;
  restriction_type: RestrictionType;
  reason: string;
  restricted_by: number;
  expires_at: string | null;
  is_permanent: boolean;
  created_at: string;
}

// 操作日志接口
export interface AegisOperationLog {
  id: number;
  operator_id: number;
  operator_email: string;
  operation_type: string;
  target_type: string;
  target_id: string;
  target_value: string;
  reason: string;
  details: string;
  ip_address: string;
  created_at: string;
}

// ==================== 安全验证 ====================

/**
 * 验证操作者是否为管理员
 */
export async function validateAdminAccess(operatorId: number): Promise<{ 
  isAdmin: boolean; 
  email?: string; 
  error?: string 
}> {
  const db = await getDb();
  
  const result = await db.execute(`
    SELECT email FROM users WHERE id = ${operatorId}
  `);
  
  if (result.rows.length === 0) {
    return { isAdmin: false, error: '用户不存在' };
  }
  
  const email = (result.rows[0] as any).email;
  
  if (!ADMIN_EMAILS.includes(email)) {
    return { isAdmin: false, error: '无权限执行此操作' };
  }
  
  return { isAdmin: true, email };
}

/**
 * 验证目标用户是否可被操作（不能操作管理员）
 */
export async function validateTargetUser(targetUserId: number): Promise<{ 
  canOperate: boolean; 
  error?: string;
  email?: string;
}> {
  const db = await getDb();
  
  const result = await db.execute(`
    SELECT email FROM users WHERE id = ${targetUserId}
  `);
  
  if (result.rows.length === 0) {
    return { canOperate: false, error: '目标用户不存在' };
  }
  
  const email = (result.rows[0] as any).email;
  
  // 不允许对管理员执行操作
  if (ADMIN_EMAILS.includes(email)) {
    return { canOperate: false, error: '不能对管理员账号执行此操作' };
  }
  
  return { canOperate: true, email };
}

/**
 * 记录操作日志
 */
export async function logAegisOperation(params: {
  operatorId: number;
  operatorEmail: string;
  operationType: string;
  targetType: string;
  targetId: string;
  targetValue: string;
  reason: string;
  details?: string;
  ipAddress?: string;
}): Promise<void> {
  const db = await getDb();
  
  await ensureOperationLogsTable();
  
  const escapedReason = params.reason.replace(/'/g, "''");
  const escapedDetails = (params.details || '').replace(/'/g, "''");
  const escapedTargetValue = params.targetValue.replace(/'/g, "''");
  
  await db.execute(`
    INSERT INTO aegis_operation_logs 
    (operator_id, operator_email, operation_type, target_type, target_id, target_value, reason, details, ip_address)
    VALUES (
      ${params.operatorId},
      '${params.operatorEmail}',
      '${params.operationType}',
      '${params.targetType}',
      '${params.targetId}',
      '${escapedTargetValue}',
      '${escapedReason}',
      '${escapedDetails}',
      '${params.ipAddress || 'unknown'}'
    )
  `);
}

// ==================== 用户封禁管理 ====================

/**
 * 封禁用户账号
 */
export async function banUserAccount(params: {
  targetUserId: number;
  reason: string;
  operatorId: number;
  operatorEmail: string;
  isPermanent?: boolean;
  durationDays?: number;
  ipAddress?: string;
}): Promise<{ success: boolean; error?: string }> {
  const db = await getDb();
  
  // 确保AEGIS表存在
  await ensureAegisTables();
  
  // 验证目标用户
  const targetValidation = await validateTargetUser(params.targetUserId);
  if (!targetValidation.canOperate) {
    return { success: false, error: targetValidation.error };
  }
  
  const now = new Date();
  const expiresAt = params.isPermanent 
    ? null 
    : new Date(now.getTime() + (params.durationDays || 7) * 24 * 60 * 60 * 1000);
  
  const expiresAtStr = expiresAt ? `'${expiresAt.toISOString()}'` : 'NULL';
  
  // 更新用户状态
  await db.execute(`
    UPDATE users 
    SET 
      ban_status = 'banned',
      ban_reason = '${params.reason.replace(/'/g, "''")}',
      banned_at = '${now.toISOString()}',
      banned_until = ${expiresAtStr},
      updated_at = '${now.toISOString()}'
    WHERE id = ${params.targetUserId}
  `);
  
  // 更新风险档案
  await db.execute(`
    UPDATE aegis_risk_profiles
    SET 
      total_bans = total_bans + 1,
      last_risk_event = '${now.toISOString()}',
      updated_at = '${now.toISOString()}'
    WHERE user_id = ${params.targetUserId}
  `);
  
  // 创建风险事件
  await db.execute(`
    INSERT INTO aegis_risk_events 
    (user_id, event_type, event_level, event_source, title, description, status, score_impact)
    VALUES (
      ${params.targetUserId},
      'account_banned',
      'critical',
      'admin_action',
      '账号已被封禁',
      '${params.reason.replace(/'/g, "''")}',
      'processed',
      50
    )
  `);
  
  // 记录操作日志
  await logAegisOperation({
    operatorId: params.operatorId,
    operatorEmail: params.operatorEmail,
    operationType: 'ban_user',
    targetType: 'user',
    targetId: String(params.targetUserId),
    targetValue: targetValidation.email || '',
    reason: params.reason,
    details: params.isPermanent ? '永久封禁' : `封禁${params.durationDays || 7}天`,
    ipAddress: params.ipAddress
  });
  
  return { success: true };
}

/**
 * 解封用户账号
 */
export async function unbanUserAccount(params: {
  targetUserId: number;
  reason: string;
  operatorId: number;
  operatorEmail: string;
  ipAddress?: string;
}): Promise<{ success: boolean; error?: string }> {
  const db = await getDb();
  
  // 确保AEGIS表存在
  await ensureAegisTables();
  
  // 验证目标用户
  const targetValidation = await validateTargetUser(params.targetUserId);
  if (!targetValidation.canOperate) {
    return { success: false, error: targetValidation.error };
  }
  
  const now = new Date();
  
  // 更新用户状态
  await db.execute(`
    UPDATE users 
    SET 
      ban_status = 'active',
      ban_reason = NULL,
      banned_at = NULL,
      banned_until = NULL,
      updated_at = '${now.toISOString()}'
    WHERE id = ${params.targetUserId}
  `);
  
  // 创建风险事件
  await db.execute(`
    INSERT INTO aegis_risk_events 
    (user_id, event_type, event_level, event_source, title, description, status, score_impact)
    VALUES (
      ${params.targetUserId},
      'account_unbanned',
      'info',
      'admin_action',
      '账号已解封',
      '${params.reason.replace(/'/g, "''")}',
      'processed',
      -20
    )
  `);
  
  // 更新风险档案（降低风险分数）
  await db.execute(`
    UPDATE aegis_risk_profiles
    SET 
      risk_score = GREATEST(0, risk_score - 20),
      last_risk_event = '${now.toISOString()}',
      updated_at = '${now.toISOString()}'
    WHERE user_id = ${params.targetUserId}
  `);
  
  // 记录操作日志
  await logAegisOperation({
    operatorId: params.operatorId,
    operatorEmail: params.operatorEmail,
    operationType: 'unban_user',
    targetType: 'user',
    targetId: String(params.targetUserId),
    targetValue: targetValidation.email || '',
    reason: params.reason,
    ipAddress: params.ipAddress
  });
  
  return { success: true };
}

// ==================== 用户功能限制 ====================

/**
 * 限制用户功能
 */
export async function restrictUserFunction(params: {
  targetUserId: number;
  restrictionType: RestrictionType;
  reason: string;
  operatorId: number;
  operatorEmail: string;
  isPermanent?: boolean;
  durationDays?: number;
  ipAddress?: string;
}): Promise<{ success: boolean; error?: string }> {
  const db = await getDb();
  
  // 确保AEGIS表存在
  await ensureAegisTables();
  
  // 验证目标用户
  const targetValidation = await validateTargetUser(params.targetUserId);
  if (!targetValidation.canOperate) {
    return { success: false, error: targetValidation.error };
  }
  
  await ensureUserRestrictionsTable();
  
  const now = new Date();
  const expiresAt = params.isPermanent 
    ? null 
    : new Date(now.getTime() + (params.durationDays || 7) * 24 * 60 * 60 * 1000);
  
  const expiresAtStr = expiresAt ? `'${expiresAt.toISOString()}'` : 'NULL';
  
  // 先删除现有的相同类型限制（包括过期的）
  await db.execute(`
    DELETE FROM aegis_user_restrictions 
    WHERE user_id = ${params.targetUserId}
    AND restriction_type = '${params.restrictionType}'
  `);
  
  // 添加限制记录
  await db.execute(`
    INSERT INTO aegis_user_restrictions 
    (user_id, restriction_type, reason, restricted_by, expires_at, is_permanent)
    VALUES (
      ${params.targetUserId},
      '${params.restrictionType}',
      '${params.reason.replace(/'/g, "''")}',
      ${params.operatorId},
      ${expiresAtStr},
      ${params.isPermanent || false}
    )
  `);
  
  // 更新风险档案
  await db.execute(`
    UPDATE aegis_risk_profiles
    SET 
      total_warnings = total_warnings + 1,
      last_risk_event = '${now.toISOString()}',
      updated_at = '${now.toISOString()}'
    WHERE user_id = ${params.targetUserId}
  `);
  
  // 记录操作日志
  await logAegisOperation({
    operatorId: params.operatorId,
    operatorEmail: params.operatorEmail,
    operationType: 'restrict_user',
    targetType: 'user',
    targetId: String(params.targetUserId),
    targetValue: targetValidation.email || '',
    reason: params.reason,
    details: `限制类型: ${params.restrictionType}, ${params.isPermanent ? '永久' : `${params.durationDays || 7}天`}`,
    ipAddress: params.ipAddress
  });
  
  return { success: true };
}

/**
 * 解除用户功能限制
 */
export async function unrestrictUserFunction(params: {
  targetUserId: number;
  restrictionType: RestrictionType | 'all';
  reason: string;
  operatorId: number;
  operatorEmail: string;
  ipAddress?: string;
}): Promise<{ success: boolean; error?: string }> {
  const db = await getDb();
  
  // 确保AEGIS表存在
  await ensureAegisTables();
  
  // 验证目标用户
  const targetValidation = await validateTargetUser(params.targetUserId);
  if (!targetValidation.canOperate) {
    return { success: false, error: targetValidation.error };
  }
  
  await ensureUserRestrictionsTable();
  
  if (params.restrictionType === 'all') {
    // 解除所有限制
    await db.execute(`
      DELETE FROM aegis_user_restrictions 
      WHERE user_id = ${params.targetUserId}
    `);
  } else {
    // 解除特定限制
    await db.execute(`
      DELETE FROM aegis_user_restrictions 
      WHERE user_id = ${params.targetUserId} 
      AND restriction_type = '${params.restrictionType}'
    `);
  }
  
  // 记录操作日志
  await logAegisOperation({
    operatorId: params.operatorId,
    operatorEmail: params.operatorEmail,
    operationType: 'unrestrict_user',
    targetType: 'user',
    targetId: String(params.targetUserId),
    targetValue: targetValidation.email || '',
    reason: params.reason,
    details: `解除限制类型: ${params.restrictionType}`,
    ipAddress: params.ipAddress
  });
  
  return { success: true };
}

/**
 * 检查用户是否有功能限制
 */
export async function checkUserRestriction(
  userId: number, 
  restrictionType: RestrictionType
): Promise<{ isRestricted: boolean; reason?: string; expiresAt?: string }> {
  const db = await getDb();
  
  await ensureUserRestrictionsTable();
  
  // 检查特定限制或全部限制
  const result = await db.execute(`
    SELECT * FROM aegis_user_restrictions
    WHERE user_id = ${userId}
    AND (restriction_type = '${restrictionType}' OR restriction_type = 'all')
    AND (is_permanent = true OR expires_at > NOW())
    ORDER BY created_at DESC
    LIMIT 1
  `);
  
  if (result.rows.length > 0) {
    const restriction = result.rows[0] as any;
    return {
      isRestricted: true,
      reason: restriction.reason,
      expiresAt: restriction.is_permanent ? undefined : restriction.expires_at
    };
  }
  
  return { isRestricted: false };
}

/**
 * 获取用户所有限制
 */
export async function getUserRestrictions(userId: number): Promise<UserRestriction[]> {
  const db = await getDb();
  
  await ensureUserRestrictionsTable();
  
  const result = await db.execute(`
    SELECT * FROM aegis_user_restrictions
    WHERE user_id = ${userId}
    AND (is_permanent = true OR expires_at > NOW())
    ORDER BY created_at DESC
  `);
  
  return result.rows as unknown as UserRestriction[];
}

// ==================== 系统状态 ====================

/**
 * 获取AEGIS系统状态
 */
export async function getAegisSystemStatus(): Promise<{
  status: 'operational' | 'degraded' | 'critical';
  tablesStatus: { name: string; exists: boolean; count: number }[];
  lastOperation: string;
  totalOperations: number;
}> {
  const db = await getDb();
  
  // 检查关键表状态
  const tables = [
    'aegis_risk_profiles',
    'aegis_behavior_logs',
    'aegis_risk_events',
    'aegis_blacklist',
    'aegis_whitelist',
    'aegis_risk_rules',
    'aegis_user_restrictions',
    'aegis_operation_logs'
  ];
  
  const tablesStatus = [];
  
  for (const table of tables) {
    try {
      const existsResult = await db.execute(`
        SELECT table_name FROM information_schema.tables 
        WHERE table_name = '${table}'
      `);
      
      let count = 0;
      if (existsResult.rows.length > 0) {
        const countResult = await db.execute(`SELECT COUNT(*) as count FROM ${table}`);
        count = parseInt(String((countResult.rows[0] as any)?.count || 0));
      }
      
      tablesStatus.push({
        name: table,
        exists: existsResult.rows.length > 0,
        count
      });
    } catch {
      tablesStatus.push({
        name: table,
        exists: false,
        count: 0
      });
    }
  }
  
  // 获取最近操作
  let lastOperation = '无记录';
  let totalOperations = 0;
  
  try {
    const lastOpResult = await db.execute(`
      SELECT created_at FROM aegis_operation_logs
      ORDER BY created_at DESC LIMIT 1
    `);
    if (lastOpResult.rows.length > 0) {
      lastOperation = (lastOpResult.rows[0] as any).created_at;
    }
    
    const totalResult = await db.execute(`
      SELECT COUNT(*) as total FROM aegis_operation_logs
    `);
    totalOperations = parseInt(String((totalResult.rows[0] as any)?.total || 0));
  } catch {
    // 表可能不存在
  }
  
  // 判断系统状态
  const missingTables = tablesStatus.filter(t => !t.exists).length;
  let status: 'operational' | 'degraded' | 'critical' = 'operational';
  
  if (missingTables > 0) {
    status = missingTables >= 3 ? 'critical' : 'degraded';
  }
  
  return {
    status,
    tablesStatus,
    lastOperation,
    totalOperations
  };
}

// ==================== 表结构初始化 ====================

async function ensureUserRestrictionsTable() {
  const db = await getDb();
  
  const checkTable = await db.execute(`
    SELECT table_name FROM information_schema.tables 
    WHERE table_name = 'aegis_user_restrictions'
  `);
  
  if (checkTable.rows.length === 0) {
    await db.execute(`
      CREATE TABLE aegis_user_restrictions (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL,
        restriction_type VARCHAR(50) NOT NULL,
        reason TEXT NOT NULL,
        restricted_by INTEGER NOT NULL,
        expires_at TIMESTAMP,
        is_permanent BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT NOW(),
        UNIQUE(user_id, restriction_type)
      )
    `);
    await db.execute(`CREATE INDEX idx_user_restrictions_user ON aegis_user_restrictions(user_id)`);
    await db.execute(`CREATE INDEX idx_user_restrictions_type ON aegis_user_restrictions(restriction_type)`);
    await db.execute(`CREATE INDEX idx_user_restrictions_expires ON aegis_user_restrictions(expires_at)`);
  }
}

async function ensureOperationLogsTable() {
  const db = await getDb();
  
  const checkTable = await db.execute(`
    SELECT table_name FROM information_schema.tables 
    WHERE table_name = 'aegis_operation_logs'
  `);
  
  if (checkTable.rows.length === 0) {
    await db.execute(`
      CREATE TABLE aegis_operation_logs (
        id SERIAL PRIMARY KEY,
        operator_id INTEGER NOT NULL,
        operator_email VARCHAR(255) NOT NULL,
        operation_type VARCHAR(100) NOT NULL,
        target_type VARCHAR(50) NOT NULL,
        target_id VARCHAR(100) NOT NULL,
        target_value TEXT,
        reason TEXT,
        details TEXT,
        ip_address VARCHAR(50),
        created_at TIMESTAMP DEFAULT NOW()
      )
    `);
    await db.execute(`CREATE INDEX idx_operation_logs_operator ON aegis_operation_logs(operator_id)`);
    await db.execute(`CREATE INDEX idx_operation_logs_type ON aegis_operation_logs(operation_type)`);
    await db.execute(`CREATE INDEX idx_operation_logs_target ON aegis_operation_logs(target_type, target_id)`);
    await db.execute(`CREATE INDEX idx_operation_logs_time ON aegis_operation_logs(created_at)`);
  }
}

// 初始化所有权限相关表
export async function ensureAegisPermissionTables() {
  await ensureUserRestrictionsTable();
  await ensureOperationLogsTable();
}
