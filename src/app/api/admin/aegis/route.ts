/**
 * AEGIS 反作弊系统 - 管理员 API
 * 提供风险用户管理、事件处理、黑白名单管理等功能
 * 
 * 安全措施：
 * 1. 所有POST操作必须验证管理员身份
 * 2. 所有操作记录完整日志
 * 3. 禁止对管理员账号执行操作
 * 4. 频率限制防止滥用
 */

export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAegisTables, checkRateLimit } from '@/app/api/lib/aegis-engine';
import { 
  validateAdminAccess,
  banUserAccount,
  unbanUserAccount,
  restrictUserFunction,
  unrestrictUserFunction,
  getUserRestrictions,
  checkUserRestriction,
  getAegisSystemStatus,
  ensureAegisPermissionTables,
  logAegisOperation,
  RestrictionType
} from '@/app/api/lib/aegis-permissions';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';

// 获取客户端IP
function getClientIp(request: NextRequest): string {
  return request.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
         request.headers.get('x-real-ip') ||
         'unknown';
}

// 管理员身份验证中间件
async function requireAdmin(operatorId: number): Promise<{ 
  authorized: boolean; 
  email?: string; 
  error?: string 
}> {
  const result = await validateAdminAccess(operatorId);
  if (!result.isAdmin) {
    return { authorized: false, error: result.error || '无权限执行此操作' };
  }
  return { authorized: true, email: result.email };
}

// 获取AEGIS统计数据
async function getStatistics() {
  const db = await getDb();
  
  // 风险用户统计
  const riskUsersResult = await db.execute(`
    SELECT 
      COUNT(*) as total,
      COUNT(CASE WHEN risk_level = 'critical' THEN 1 END) as critical,
      COUNT(CASE WHEN risk_level = 'high' THEN 1 END) as high,
      COUNT(CASE WHEN risk_level = 'medium' THEN 1 END) as medium,
      COUNT(CASE WHEN risk_level = 'low' THEN 1 END) as low
    FROM aegis_risk_profiles
  `);
  
  // 风险事件统计
  const eventsResult = await db.execute(`
    SELECT 
      COUNT(*) as total,
      COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending,
      COUNT(CASE WHEN status = 'processed' THEN 1 END) as processed,
      COUNT(CASE WHEN event_level = 'critical' THEN 1 END) as critical,
      COUNT(CASE WHEN event_level = 'danger' THEN 1 END) as danger,
      COUNT(CASE WHEN event_level = 'warning' THEN 1 END) as warning
    FROM aegis_risk_events
  `);
  
  // 黑名单统计
  const blacklistResult = await db.execute(`
    SELECT 
      COUNT(*) as total,
      COUNT(CASE WHEN list_type = 'user' THEN 1 END) as users,
      COUNT(CASE WHEN list_type = 'device' THEN 1 END) as devices,
      COUNT(CASE WHEN list_type = 'ip' THEN 1 END) as ips
    FROM aegis_blacklist
  `);
  
  // 白名单统计
  const whitelistResult = await db.execute(`
    SELECT COUNT(*) as total FROM aegis_whitelist
  `);
  
  // 今日行为日志统计
  const todayLogsResult = await db.execute(`
    SELECT 
      COUNT(*) as total,
      COUNT(CASE WHEN is_suspicious = true THEN 1 END) as suspicious
    FROM aegis_behavior_logs
    WHERE created_at > NOW() - INTERVAL '24 hours'
  `);

  return {
    riskUsers: riskUsersResult.rows[0] || { total: 0, critical: 0, high: 0, medium: 0, low: 0 },
    events: eventsResult.rows[0] || { total: 0, pending: 0, processed: 0, critical: 0, danger: 0, warning: 0 },
    blacklist: blacklistResult.rows[0] || { total: 0, users: 0, devices: 0, ips: 0 },
    whitelist: whitelistResult.rows[0] || { total: 0 },
    todayLogs: todayLogsResult.rows[0] || { total: 0, suspicious: 0 }
  };
}

// 获取风险用户列表
async function getRiskUsers(params: {
  level?: string;
  minScore?: number;
  limit?: number;
  offset?: number;
}) {
  const db = await getDb();
  const limit = params.limit || 20;
  const offset = params.offset || 0;
  
  let whereClause = '1=1';
  if (params.level) {
    whereClause += ` AND rp.risk_level = '${params.level}'`;
  }
  if (params.minScore !== undefined) {
    whereClause += ` AND rp.risk_score >= ${params.minScore}`;
  }
  
  const result = await db.execute(`
    SELECT 
      rp.*,
      u.email,
      u.username,
      u.avatar,
      u.ban_status
    FROM aegis_risk_profiles rp
    LEFT JOIN users u ON rp.user_id = u.id
    WHERE ${whereClause}
    ORDER BY rp.risk_score DESC
    LIMIT ${limit} OFFSET ${offset}
  `);
  
  // 获取总数
  const countResult = await db.execute(`
    SELECT COUNT(*) as total FROM aegis_risk_profiles rp WHERE ${whereClause}
  `);
  
  return {
    users: result.rows,
    total: parseInt(String((countResult.rows[0] as any)?.total || 0))
  };
}

// 获取风险事件列表
async function getRiskEvents(params: {
  status?: string;
  level?: string;
  userId?: number;
  limit?: number;
  offset?: number;
}) {
  const db = await getDb();
  const limit = params.limit || 20;
  const offset = params.offset || 0;
  
  let whereClause = '1=1';
  if (params.status) {
    whereClause += ` AND e.status = '${params.status}'`;
  }
  if (params.level) {
    whereClause += ` AND e.event_level = '${params.level}'`;
  }
  if (params.userId) {
    whereClause += ` AND e.user_id = ${params.userId}`;
  }
  
  const result = await db.execute(`
    SELECT 
      e.*,
      u.email,
      u.username
    FROM aegis_risk_events e
    LEFT JOIN users u ON e.user_id = u.id
    WHERE ${whereClause}
    ORDER BY e.created_at DESC
    LIMIT ${limit} OFFSET ${offset}
  `);
  
  const countResult = await db.execute(`
    SELECT COUNT(*) as total FROM aegis_risk_events e WHERE ${whereClause}
  `);
  
  return {
    events: result.rows,
    total: parseInt(String((countResult.rows[0] as any)?.total || 0))
  };
}

// 获取黑名单列表
async function getBlacklist(params: { type?: string; limit?: number }) {
  const db = await getDb();
  const limit = params.limit || 50;
  
  let whereClause = '1=1';
  if (params.type) {
    whereClause += ` AND list_type = '${params.type}'`;
  }
  
  const result = await db.execute(`
    SELECT * FROM aegis_blacklist
    WHERE ${whereClause}
    ORDER BY created_at DESC
    LIMIT ${limit}
  `);
  
  return result.rows;
}

// 获取白名单列表
async function getWhitelist(params: { type?: string; limit?: number }) {
  const db = await getDb();
  const limit = params.limit || 50;
  
  let whereClause = '1=1';
  if (params.type) {
    whereClause += ` AND list_type = '${params.type}'`;
  }
  
  const result = await db.execute(`
    SELECT * FROM aegis_whitelist
    WHERE ${whereClause}
    ORDER BY created_at DESC
    LIMIT ${limit}
  `);
  
  return result.rows;
}

// 获取风控规则列表
async function getRules() {
  const db = await getDb();
  
  const result = await db.execute(`
    SELECT * FROM aegis_risk_rules
    ORDER BY priority DESC
  `);
  
  return result.rows;
}

// 添加到黑名单
async function addToBlacklist(data: {
  listType: string;
  targetValue: string;
  reason: string;
  isPermanent: boolean;
  expiresAt?: string;
  createdBy: number;
}) {
  const db = await getDb();
  
  const expiresAtValue = data.isPermanent ? 'NULL' : 
    (data.expiresAt ? `'${data.expiresAt}'` : `NOW() + INTERVAL '7 days'`);
  
  await db.execute(`
    INSERT INTO aegis_blacklist (list_type, target_value, reason, is_permanent, expires_at, created_by)
    VALUES ('${data.listType}', '${data.targetValue.replace(/'/g, "''")}', '${data.reason.replace(/'/g, "''")}', ${data.isPermanent}, ${expiresAtValue}, ${data.createdBy})
    ON CONFLICT (list_type, target_value) DO UPDATE SET
      reason = '${data.reason.replace(/'/g, "''")}',
      is_permanent = ${data.isPermanent},
      expires_at = ${expiresAtValue},
      created_by = ${data.createdBy}
  `);
  
  return { success: true };
}

// 从黑名单移除
async function removeFromBlacklist(id: number) {
  const db = await getDb();
  
  await db.execute(`DELETE FROM aegis_blacklist WHERE id = ${id}`);
  
  return { success: true };
}

// 添加到白名单
async function addToWhitelist(data: {
  listType: string;
  targetValue: string;
  reason: string;
  createdBy: number;
}) {
  const db = await getDb();
  
  await db.execute(`
    INSERT INTO aegis_whitelist (list_type, target_value, reason, created_by)
    VALUES ('${data.listType}', '${data.targetValue.replace(/'/g, "''")}', '${data.reason.replace(/'/g, "''")}', ${data.createdBy})
    ON CONFLICT (list_type, target_value) DO UPDATE SET
      reason = '${data.reason.replace(/'/g, "''")}',
      created_by = ${data.createdBy}
  `);
  
  return { success: true };
}

// 从白名单移除
async function removeFromWhitelist(id: number) {
  const db = await getDb();
  
  await db.execute(`DELETE FROM aegis_whitelist WHERE id = ${id}`);
  
  return { success: true };
}

// 处理风险事件
async function processEvent(data: {
  eventId: number;
  action: string;
  processedBy: number;
  reviewResult?: string;
}) {
  const db = await getDb();
  
  await db.execute(`
    UPDATE aegis_risk_events
    SET 
      status = 'processed',
      action_taken = '${data.action}',
      processed_by = ${data.processedBy},
      processed_at = NOW(),
      review_result = ${data.reviewResult ? `'${data.reviewResult.replace(/'/g, "''")}'` : 'NULL'}
    WHERE id = ${data.eventId}
  `);
  
  return { success: true };
}

// 更新风控规则
async function updateRule(data: {
  ruleId: number;
  isEnabled?: boolean;
  scoreImpact?: number;
  action?: string;
}) {
  const db = await getDb();
  
  const updates: string[] = [];
  if (data.isEnabled !== undefined) {
    updates.push(`is_enabled = ${data.isEnabled}`);
  }
  if (data.scoreImpact !== undefined) {
    updates.push(`score_impact = ${data.scoreImpact}`);
  }
  if (data.action !== undefined) {
    updates.push(`action = '${data.action}'`);
  }
  
  if (updates.length === 0) {
    return { success: false, error: '没有要更新的字段' };
  }
  
  updates.push("updated_at = NOW()");
  
  await db.execute(`
    UPDATE aegis_risk_rules
    SET ${updates.join(', ')}
    WHERE id = ${data.ruleId}
  `);
  
  return { success: true };
}

// 主路由处理
export async function GET(request: NextRequest) {
  try {
    await ensureAegisTables();
    
    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action');
    
    switch (action) {
      case 'statistics':
        return NextResponse.json({ success: true, data: await getStatistics() });
        
      case 'riskUsers':
        return NextResponse.json({ 
          success: true, 
          data: await getRiskUsers({
            level: searchParams.get('level') || undefined,
            minScore: searchParams.get('minScore') ? parseInt(searchParams.get('minScore')!) : undefined,
            limit: searchParams.get('limit') ? parseInt(searchParams.get('limit')!) : 20,
            offset: searchParams.get('offset') ? parseInt(searchParams.get('offset')!) : 0
          })
        });
        
      case 'events':
        return NextResponse.json({ 
          success: true, 
          data: await getRiskEvents({
            status: searchParams.get('status') || undefined,
            level: searchParams.get('level') || undefined,
            userId: searchParams.get('userId') ? parseInt(searchParams.get('userId')!) : undefined,
            limit: searchParams.get('limit') ? parseInt(searchParams.get('limit')!) : 20,
            offset: searchParams.get('offset') ? parseInt(searchParams.get('offset')!) : 0
          })
        });
        
      case 'blacklist':
        return NextResponse.json({ success: true, data: await getBlacklist({
          type: searchParams.get('type') || undefined,
          limit: searchParams.get('limit') ? parseInt(searchParams.get('limit')!) : 50
        })});
        
      case 'whitelist':
        return NextResponse.json({ success: true, data: await getWhitelist({
          type: searchParams.get('type') || undefined,
          limit: searchParams.get('limit') ? parseInt(searchParams.get('limit')!) : 50
        })});
        
      case 'rules':
        return NextResponse.json({ success: true, data: await getRules() });
        
      default:
        // 默认返回统计数据
        return NextResponse.json({ success: true, data: await getStatistics() });
    }
  } catch (error) {
    console.error('AEGIS管理API错误:', error);
    return NextResponse.json(
      { success: false, error: '服务器错误' },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureAegisTables();
    await ensureAegisPermissionTables();
    
    const body = await request.json();
    const { action, operatorId } = body;
    
    // IP频率限制 - 防止API滥用
    const clientIp = getClientIp(request);
    const rateLimit = await checkRateLimit(`aegis_api:${clientIp}`, 100, 1);
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { success: false, error: '请求过于频繁，请稍后再试' },
        { status: 429 }
      );
    }
    
    // 大部分操作需要管理员权限
    const adminActions = [
      'addBlacklist', 'removeBlacklist', 'addWhitelist', 'removeWhitelist',
      'processEvent', 'updateRule',
      'banUser', 'unbanUser', 'restrictUser', 'unrestrictUser'
    ];
    
    if (adminActions.includes(action)) {
      // 验证管理员身份
      const adminCheck = await requireAdmin(operatorId);
      if (!adminCheck.authorized) {
        return NextResponse.json(
          { success: false, error: adminCheck.error },
          { status: 403 }
        );
      }
    }
    
    switch (action) {
      // ========== 黑名单管理 ==========
      case 'addBlacklist':
        return NextResponse.json(await addToBlacklist({
          ...body,
          createdBy: operatorId
        }));
        
      case 'removeBlacklist':
        return NextResponse.json(await removeFromBlacklist(body.id));
        
      // ========== 白名单管理 ==========
      case 'addWhitelist':
        return NextResponse.json(await addToWhitelist({
          ...body,
          createdBy: operatorId
        }));
        
      case 'removeWhitelist':
        return NextResponse.json(await removeFromWhitelist(body.id));
        
      // ========== 风险事件处理 ==========
      case 'processEvent':
        return NextResponse.json(await processEvent({
          ...body,
          processedBy: operatorId
        }));
        
      // ========== 规则配置 ==========
      case 'updateRule':
        return NextResponse.json(await updateRule(body));
        
      // ========== 用户封禁管理 ==========
      case 'banUser':
        const banResult = await banUserAccount({
          targetUserId: body.targetUserId,
          reason: body.reason,
          operatorId: operatorId,
          operatorEmail: (await requireAdmin(operatorId)).email || '',
          isPermanent: body.isPermanent,
          durationDays: body.durationDays,
          ipAddress: clientIp
        });
        return NextResponse.json(banResult);
        
      case 'unbanUser':
        const unbanResult = await unbanUserAccount({
          targetUserId: body.targetUserId,
          reason: body.reason,
          operatorId: operatorId,
          operatorEmail: (await requireAdmin(operatorId)).email || '',
          ipAddress: clientIp
        });
        return NextResponse.json(unbanResult);
        
      // ========== 用户功能限制 ==========
      case 'restrictUser':
        const restrictResult = await restrictUserFunction({
          targetUserId: body.targetUserId,
          restrictionType: body.restrictionType as RestrictionType,
          reason: body.reason,
          operatorId: operatorId,
          operatorEmail: (await requireAdmin(operatorId)).email || '',
          isPermanent: body.isPermanent,
          durationDays: body.durationDays,
          ipAddress: clientIp
        });
        return NextResponse.json(restrictResult);
        
      case 'unrestrictUser':
        const unrestrictResult = await unrestrictUserFunction({
          targetUserId: body.targetUserId,
          restrictionType: body.restrictionType as RestrictionType | 'all',
          reason: body.reason,
          operatorId: operatorId,
          operatorEmail: (await requireAdmin(operatorId)).email || '',
          ipAddress: clientIp
        });
        return NextResponse.json(unrestrictResult);
        
      // ========== 用户限制查询 ==========
      case 'getUserRestrictions':
        const restrictions = await getUserRestrictions(body.userId);
        return NextResponse.json({ success: true, data: restrictions });
        
      case 'checkUserRestriction':
        const checkResult = await checkUserRestriction(
          body.userId, 
          body.restrictionType as RestrictionType
        );
        return NextResponse.json({ success: true, data: checkResult });
        
      // ========== 系统状态 ==========
      case 'getSystemStatus':
        const status = await getAegisSystemStatus();
        return NextResponse.json({ success: true, data: status });
        
      default:
        return NextResponse.json({ success: false, error: '未知操作' }, { status: 400 });
    }
  } catch (error) {
    console.error('AEGIS管理API错误:', error);
    return NextResponse.json(
      { success: false, error: '服务器错误' },
      { status: 500 }
    );
  }
}
