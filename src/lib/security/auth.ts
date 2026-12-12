/**
 * 安全工具模块
 * 提供 JWT 认证、输入验证、权限验证等安全功能
 * 
 * 注意：由于 coze-coding-dev-sdk 的 execute 方法使用模板字符串，
 * 所有用户输入必须通过验证和清理来防止 SQL 注入
 */

import { ADMIN_EMAILS, MODERATOR_EMAILS } from '@/app/config/admin-emails';

// JWT 密钥（生产环境应从环境变量读取）
const JWT_SECRET = process.env.JWT_SECRET || 'your-super-secret-jwt-key-change-in-production';
const JWT_EXPIRES_IN = '7d';

/**
 * JWT 工具类
 */
export class JWT {
  /**
   * 生成 JWT token
   */
  static async sign(payload: Record<string, any>): Promise<string> {
    const { SignJWT } = await import('jose');
    const secret = new TextEncoder().encode(JWT_SECRET);
    
    return await new SignJWT(payload)
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt()
      .setExpirationTime(JWT_EXPIRES_IN)
      .sign(secret);
  }

  /**
   * 验证并解码 JWT token
   */
  static async verify(token: string): Promise<Record<string, any> | null> {
    try {
      const { jwtVerify } = await import('jose');
      const secret = new TextEncoder().encode(JWT_SECRET);
      const { payload } = await jwtVerify(token, secret);
      return payload as Record<string, any>;
    } catch {
      return null;
    }
  }

  /**
   * 从请求头提取 token
   */
  static extractFromHeader(authHeader: string | null): string | null {
    if (!authHeader) return null;
    if (authHeader.startsWith('Bearer ')) {
      return authHeader.slice(7);
    }
    return null;
  }
}

/**
 * 认证用户信息
 */
export interface AuthUser {
  id: number;
  email: string;
  role: 'user' | 'admin' | 'moderator';
  username?: string;
}

/**
 * 验证用户并返回认证信息
 */
export async function authenticateUser(
  db: any,
  authHeader: string | null
): Promise<{ user: AuthUser | null; error: string | null }> {
  // 提取 token
  const token = JWT.extractFromHeader(authHeader);
  if (!token) {
    return { user: null, error: '未提供认证令牌' };
  }

  // 验证 token
  const payload = await JWT.verify(token);
  if (!payload) {
    return { user: null, error: '无效或过期的令牌' };
  }

  // 验证用户是否存在
  const userId = payload.userId;
  if (!userId) {
    return { user: null, error: '令牌格式错误' };
  }

  // 使用验证后的 ID（强制转换为数字）
  const safeUserId = parseInt(String(userId), 10);
  if (isNaN(safeUserId) || safeUserId <= 0) {
    return { user: null, error: '无效的用户ID' };
  }

  const result = await db.execute(`SELECT id, email, username FROM users WHERE id = ${safeUserId}`);

  if (!result.rows || result.rows.length === 0) {
    return { user: null, error: '用户不存在' };
  }

  const userRow = result.rows[0] as any;
  // 根据 admin-emails 配置判断角色（users 表无 role 字段）
  const email = userRow.email as string;
  let role: 'user' | 'admin' | 'moderator' = 'user';
  if (ADMIN_EMAILS.includes(email)) {
    role = 'admin';
  } else if (MODERATOR_EMAILS.includes(email)) {
    role = 'moderator';
  }

  return {
    user: {
      id: userRow.id,
      email: userRow.email,
      role,
      username: userRow.username
    },
    error: null
  };
}

/**
 * 验证管理员权限
 */
export async function requireAdmin(
  db: any,
  authHeader: string | null
): Promise<{ user: AuthUser | null; error: string | null }> {
  const result = await authenticateUser(db, authHeader);
  
  if (result.error || !result.user) {
    return result;
  }

  if (result.user.role !== 'admin') {
    return { user: null, error: '需要管理员权限' };
  }

  return result;
}

/**
 * 验证版主或管理员权限
 */
export async function requireModerator(
  db: any,
  authHeader: string | null
): Promise<{ user: AuthUser | null; error: string | null }> {
  const result = await authenticateUser(db, authHeader);
  
  if (result.error || !result.user) {
    return result;
  }

  if (result.user.role !== 'admin' && result.user.role !== 'moderator') {
    return { user: null, error: '需要版主或管理员权限' };
  }

  return result;
}

/**
 * 输入验证工具
 */
export class Validator {
  /**
   * 验证是否为正整数
   */
  static isPositiveInteger(value: any): boolean {
    const num = parseInt(String(value), 10);
    return Number.isInteger(num) && num > 0;
  }

  /**
   * 安全解析正整数
   */
  static parsePositiveInt(value: any, defaultValue?: number): number {
    const num = parseInt(String(value), 10);
    return Number.isInteger(num) && num > 0 ? num : (defaultValue ?? 0);
  }

  /**
   * 验证是否为非空字符串
   */
  static isNonEmptyString(value: any): boolean {
    return typeof value === 'string' && value.trim().length > 0;
  }

  /**
   * 验证字符串长度
   */
  static isValidLength(value: any, min: number, max: number): boolean {
    if (typeof value !== 'string') return false;
    const len = value.length;
    return len >= min && len <= max;
  }

  /**
   * 验证邮箱格式
   */
  static isEmail(value: any): boolean {
    if (typeof value !== 'string') return false;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(value);
  }

  /**
   * 清理字符串输入（防止 SQL 注入）
   * 使用单引号转义
   */
  static escapeString(value: string): string {
    if (typeof value !== 'string') return '';
    return value.replace(/'/g, "''");
  }

  /**
   * 安全构建 SQL 字符串值
   */
  static sqlString(value: any): string {
    if (value === null || value === undefined) {
      return 'NULL';
    }
    return `'${this.escapeString(String(value))}'`;
  }

  /**
   * 安全构建 SQL 数字值
   */
  static sqlNumber(value: any): string {
    const num = parseFloat(String(value));
    if (isNaN(num)) {
      throw new Error('无效的数字值');
    }
    return String(num);
  }

  /**
   * 安全构建 SQL 标识符（表名、列名）
   */
  static sqlIdentifier(value: string): string {
    // 只允许字母、数字和下划线
    if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(value)) {
      throw new Error('无效的标识符');
    }
    return value;
  }

  /**
   * 清理字符串输入（防止 XSS）
   */
  static sanitizeString(value: string): string {
    return value
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#x27;')
      .replace(/\//g, '&#x2F;');
  }

  /**
   * 验证枚举值
   */
  static isEnum(value: any, allowedValues: string[]): boolean {
    return allowedValues.includes(value);
  }
}

/**
 * 安全执行 SQL 查询（使用验证后的输入）
 * 
 * 注意：由于 coze-coding-dev-sdk 使用模板字符串，
 * 所有用户输入必须先通过 Validator 验证和清理
 */
export async function safeQuery(
  db: any,
  text: string
): Promise<any> {
  return await db.execute(text);
}

/**
 * 安全响应辅助函数
 */
export function unauthorized(message = '未授权访问'): Response {
  return new Response(JSON.stringify({ error: message }), {
    status: 401,
    headers: { 'Content-Type': 'application/json' }
  });
}

export function forbidden(message = '权限不足'): Response {
  return new Response(JSON.stringify({ error: message }), {
    status: 403,
    headers: { 'Content-Type': 'application/json' }
  });
}

export function badRequest(message = '请求参数错误'): Response {
  return new Response(JSON.stringify({ error: message }), {
    status: 400,
    headers: { 'Content-Type': 'application/json' }
  });
}

export function notFound(message = '资源不存在'): Response {
  return new Response(JSON.stringify({ error: message }), {
    status: 404,
    headers: { 'Content-Type': 'application/json' }
  });
}

export function jsonResponse(data: any, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' }
  });
}
