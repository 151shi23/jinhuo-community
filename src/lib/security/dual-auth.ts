/**
 * 双轨认证工具
 * 
 * 支持两种认证方式，确保软件端向后兼容：
 * 1. JWT Token（网页端新版认证）
 * 2. Bearer {userId}（软件端旧版认证，向后兼容）
 * 
 * 认证优先级：JWT > userId
 * 软件端识别：通过 x-client-type / x-software-version / x-app-version 头判断
 */

import { NextRequest } from 'next/server';
import { JWT } from './auth';
import { ADMIN_EMAILS, MODERATOR_EMAILS } from '@/app/config/admin-emails';

export interface ResolvedAuth {
  /** 是否通过认证 */
  authenticated: boolean;
  /** 用户 ID */
  userId: number | null;
  /** 用户邮箱（仅 JWT 认证时可获取） */
  email: string | null;
  /** 用户角色 */
  role: 'user' | 'admin' | 'moderator' | null;
  /** 认证方式 */
  method: 'jwt' | 'legacy' | null;
  /** 是否为软件端请求 */
  isSoftware: boolean;
}

/**
 * 检测是否为软件端请求（向后兼容）
 */
export function isSoftwareRequest(request: NextRequest): boolean {
  return !!(
    request.headers.get('x-client-type') === 'software' ||
    request.headers.get('x-client-type') === 'desktop-app' ||
    request.headers.get('x-client-type') === 'mobile-app' ||
    request.headers.get('x-software-version') ||
    request.headers.get('x-app-version')
  );
}

/**
 * 解析请求的认证信息（双轨制）
 * 
 * 优先尝试 JWT 验证，失败后降级为旧版 userId 验证。
 * 软件端请求使用旧版 userId 认证时，仍然有效。
 */
export async function resolveRequestAuth(request: NextRequest): Promise<ResolvedAuth> {
  const authHeader = request.headers.get('authorization');
  const isSoftware = isSoftwareRequest(request);

  // 无认证头
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return {
      authenticated: false,
      userId: null,
      email: null,
      role: null,
      method: null,
      isSoftware,
    };
  }

  const token = authHeader.slice(7);

  // 第一轨：尝试 JWT 验证
  try {
    const payload = await JWT.verify(token);
    if (payload && payload.userId) {
      const userId = Number(payload.userId);
      const email = (payload.email as string) || null;
      let role: 'user' | 'admin' | 'moderator' = 'user';
      
      if (email) {
        if (ADMIN_EMAILS.includes(email)) {
          role = 'admin';
        } else if (MODERATOR_EMAILS.includes(email)) {
          role = 'moderator';
        }
      } else if (payload.role === 'admin') {
        role = 'admin';
      }

      return {
        authenticated: true,
        userId,
        email,
        role,
        method: 'jwt',
        isSoftware,
      };
    }
  } catch {
    // JWT 验证失败，继续尝试旧版认证
  }

  // 第二轨：旧版 userId 认证（向后兼容软件端）
  const parsedId = parseInt(token, 10);
  if (!isNaN(parsedId) && parsedId > 0) {
    return {
      authenticated: true,
      userId: parsedId,
      email: null,
      role: null, // 旧版认证无法确定角色，需要查库
      method: 'legacy',
      isSoftware,
    };
  }

  return {
    authenticated: false,
    userId: null,
    email: null,
    role: null,
    method: null,
    isSoftware,
  };
}

/**
 * 检查是否为管理员（双轨制）
 * 
 * JWT 认证：直接从 payload 中获取角色
 * 旧版认证：需要查库确认用户邮箱是否在管理员列表中
 */
export async function checkAdminAuth(
  request: NextRequest,
  db: any
): Promise<{ isAdmin: boolean; userId: number | null; error?: string }> {
  const auth = await resolveRequestAuth(request);

  if (!auth.authenticated || !auth.userId) {
    return { isAdmin: false, userId: null, error: '未提供认证令牌' };
  }

  // JWT 认证且已确认角色
  if (auth.method === 'jwt' && auth.role === 'admin') {
    return { isAdmin: true, userId: auth.userId };
  }

  // 旧版认证或 JWT 中无角色信息，需要查库
  try {
    const result = await db.execute(
      `SELECT email FROM users WHERE id = ${auth.userId}`
    );
    if (result.rows && result.rows.length > 0) {
      const email = result.rows[0].email as string;
      if (ADMIN_EMAILS.includes(email)) {
        return { isAdmin: true, userId: auth.userId };
      }
    }
  } catch {
    // 查库失败
  }

  return { isAdmin: false, userId: auth.userId, error: '需要管理员权限' };
}

/**
 * 邮箱脱敏：保留首尾字符，中间用 * 替代
 * 例如：superadmin@example.com → 1***********1@163.com
 */
export function maskEmail(email: string): string {
  if (!email || !email.includes('@')) return '***@***.***';
  const [local, domain] = email.split('@');
  if (local.length <= 2) {
    return `${local[0]}***@${domain}`;
  }
  return `${local[0]}${'*'.repeat(Math.min(local.length - 2, 8))}${local[local.length - 1]}@${domain}`;
}
