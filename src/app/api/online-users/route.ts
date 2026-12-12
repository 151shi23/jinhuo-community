/**
 * 在线用户追踪API
 * 
 * 功能：
 * 1. 用户心跳更新（同一账号多设备只记1个）
 * 2. 获取当前在线人数
 * 3. 获取在线用户列表（用于弹窗显示）
 */

export const dynamic = 'force-dynamic';

import { getDb } from 'coze-coding-dev-sdk';
import { NextRequest, NextResponse } from 'next/server';
import { ensureOnlineUsersTables } from '@/lib/db-init-online';
import { JWT, maskEmail } from '@/lib/security';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';

// 心跳超时时间（5分钟无心跳视为离线）
const HEARTBEAT_TIMEOUT_MINUTES = 5;

// 获取客户端IP
function getClientIP(request: NextRequest): string {
  const xff = request.headers.get('x-forwarded-for');
  if (xff) {
    return xff.split(',')[0].trim();
  }
  return 'unknown';
}

// 更新心跳
export async function POST(request: NextRequest) {
  try {
    await ensureOnlineUsersTables();
    
    const body = await request.json();
    const { userId } = body;

    // 心跳必须携带有效登录态，防止伪造在线数据
    const authHeader = request.headers.get('authorization');
    let tokenUserId: number | null = null;
    if (authHeader?.startsWith('Bearer ')) {
      try {
        const payload = (await JWT.verify(authHeader.slice(7))) as { userId: number } | null;
        if (!payload) throw new Error('invalid token');
        tokenUserId = typeof payload.userId === 'number' ? payload.userId : null;
      } catch {
        tokenUserId = null;
      }
    }
    if (!tokenUserId || tokenUserId !== Number(userId)) {
      return NextResponse.json({ success: false, error: '未登录' }, { status: 401 });
    }

    if (!userId) {
      return NextResponse.json({
        success: false,
        error: '缺少用户ID'
      }, { status: 400 });
    }
    
    const db = await getDb();
    const now = new Date().toISOString();
    const userAgent = request.headers.get('user-agent') || '';
    const ipAddress = getClientIP(request);
    
    // 使用 UPSERT 更新或插入心跳记录
    // 同一用户只保留一条记录（多设备只记1个）
    await db.execute(`
      INSERT INTO online_users (user_id, last_heartbeat, user_agent, ip_address)
      VALUES (${userId}, '${now}', '${userAgent.replace(/'/g, "''")}', '${ipAddress}')
      ON CONFLICT (user_id) 
      DO UPDATE SET 
        last_heartbeat = '${now}',
        user_agent = '${userAgent.replace(/'/g, "''")}',
        ip_address = '${ipAddress}'
    `);
    
    // 清理过期的心跳记录（超过5分钟无更新）
    const timeoutThreshold = new Date(Date.now() - HEARTBEAT_TIMEOUT_MINUTES * 60 * 1000).toISOString();
    await db.execute(`
      DELETE FROM online_users 
      WHERE last_heartbeat < '${timeoutThreshold}'
    `);
    
    return NextResponse.json({
      success: true,
      message: '心跳更新成功'
    });
    
  } catch (error) {
    console.error('更新心跳失败:', error);
    return NextResponse.json({
      success: false,
      error: '更新心跳失败'
    }, { status: 500 });
  }
}

// 获取在线人数和在线用户列表
export async function GET(request: NextRequest) {
  try {
    await ensureOnlineUsersTables();
    
    const db = await getDb();
    const { searchParams } = new URL(request.url);
    const withUsers = searchParams.get('withUsers') === 'true';
    
    // 清理过期记录
    const timeoutThreshold = new Date(Date.now() - HEARTBEAT_TIMEOUT_MINUTES * 60 * 1000).toISOString();
    await db.execute(`
      DELETE FROM online_users 
      WHERE last_heartbeat < '${timeoutThreshold}'
    `);
    
    // 统计在线用户数
    const countResult = await db.execute(`
      SELECT COUNT(DISTINCT user_id) as count
      FROM online_users
      WHERE last_heartbeat >= '${timeoutThreshold}'
    `);
    
    const onlineCount = parseInt(countResult.rows[0]?.count as string) || 0;
    
    // 如果需要用户列表
    let onlineUsers: any[] = [];
    if (withUsers) {
      const usersResult = await db.execute(`
        SELECT 
          ou.user_id,
          ou.last_heartbeat,
          u.username,
          u.email,
          u.experience,
          u.avatar
        FROM online_users ou
        LEFT JOIN users u ON ou.user_id = u.id
        WHERE ou.last_heartbeat >= '${timeoutThreshold}'
        ORDER BY ou.last_heartbeat DESC
      `);
      
      onlineUsers = usersResult.rows.map((row: any) => {
        // PG 时间戳转 ISO，避免 Safari 解析 "YYYY-MM-DD HH:mm:ss" 失败
        const hbDate = row.last_heartbeat ? new Date(String(row.last_heartbeat).replace(' ', 'T') + 'Z') : null;
        return {
          id: row.user_id,
          username: row.username || (row.email ? maskEmail(row.email) : '用户'),
          email: row.email ? maskEmail(row.email) : '',
          experience: parseInt(row.experience) || 0,
          avatar: row.avatar || null,
          isAdmin: row.email ? ADMIN_EMAILS.includes(row.email) : false,
          lastActive: hbDate && !isNaN(hbDate.getTime()) ? hbDate.toISOString() : new Date().toISOString()
        };
      });
    }
    
    return NextResponse.json({
      success: true,
      onlineCount,
      onlineUsers,
      lastUpdate: new Date().toISOString()
    });
    
  } catch (error) {
    console.error('获取在线人数失败:', error);
    return NextResponse.json({
      success: false,
      error: '获取在线人数失败'
    }, { status: 500 });
  }
}
