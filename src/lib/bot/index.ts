/**
 * AstrBot 机器人联动模块 - 共享工具
 *
 * 表：
 * - bot_bindings     平台账号 <-> 论坛账号 绑定关系
 * - bot_bind_tokens  一次性绑定令牌（15 分钟有效）
 * - bot_unlock_logs  功能解锁/使用审计日志
 * - bot_feedbacks    机器人代收的用户反馈
 *
 * 鉴权：插件请求带 Authorization: Bearer {BOT_API_KEY}（服务端 env 配置）
 */

import { NextResponse } from 'next/server';
import crypto from 'crypto';
import type { AppDatabase } from '@/lib/activation/core';

// ==================== 平台白名单 ====================

export const BOT_PLATFORMS = ['qq', 'wechat', 'telegram', 'discord', 'dingtalk', 'feishu'] as const;
export type BotPlatform = (typeof BOT_PLATFORMS)[number];

export function isValidBotPlatform(p: string): p is BotPlatform {
  return (BOT_PLATFORMS as readonly string[]).includes(p);
}

// ==================== 反馈分类 ====================

export const BOT_FEEDBACK_CATEGORIES = ['bug', 'suggestion', 'complaint', 'other'] as const;
export type BotFeedbackCategory = (typeof BOT_FEEDBACK_CATEGORIES)[number];

export function isValidFeedbackCategory(c: string): c is BotFeedbackCategory {
  return (BOT_FEEDBACK_CATEGORIES as readonly string[]).includes(c);
}

// ==================== 数据表 ====================

let ensureInFlight: Promise<void> | null = null;
let lastVerifiedAt = 0;
const VERIFY_INTERVAL_MS = 10_000;

export async function ensureBotTables(): Promise<void> {
  if (ensureInFlight) return ensureInFlight;
  if (lastVerifiedAt > 0 && Date.now() - lastVerifiedAt < VERIFY_INTERVAL_MS) return;
  ensureInFlight = doEnsure().finally(() => { ensureInFlight = null; });
  return ensureInFlight;
}

async function doEnsure(): Promise<void> {
  const { getDb } = await import('@/lib/db');
  const db = await getDb();

  await db.execute(`
    CREATE TABLE IF NOT EXISTS bot_bindings (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL,
      provider VARCHAR(64) NOT NULL DEFAULT 'astrbot',
      platform VARCHAR(32) NOT NULL,
      platform_user_id VARCHAR(128) NOT NULL,
      platform_user_name VARCHAR(128),
      bound_at TIMESTAMP,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      UNIQUE(platform, platform_user_id)
    )
  `);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_bot_bindings_user ON bot_bindings(user_id)`);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS bot_bind_tokens (
      id SERIAL PRIMARY KEY,
      token VARCHAR(64) UNIQUE NOT NULL,
      email VARCHAR(255) NOT NULL,
      provider VARCHAR(64) NOT NULL DEFAULT 'astrbot',
      platform VARCHAR(32) NOT NULL,
      platform_user_id VARCHAR(128) NOT NULL,
      platform_user_name VARCHAR(128),
      status VARCHAR(16) NOT NULL DEFAULT 'pending',
      expires_at TIMESTAMP NOT NULL,
      confirmed_at TIMESTAMP,
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    )
  `);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS bot_unlock_logs (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL,
      provider VARCHAR(64) NOT NULL DEFAULT 'astrbot',
      platform VARCHAR(32) NOT NULL,
      platform_user_id VARCHAR(128) NOT NULL,
      feature VARCHAR(64) NOT NULL,
      detail VARCHAR(500),
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    )
  `);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_bot_unlock_logs_user ON bot_unlock_logs(user_id)`);

  await db.execute(`
    CREATE TABLE IF NOT EXISTS bot_feedbacks (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL DEFAULT 0,
      provider VARCHAR(64) NOT NULL DEFAULT 'astrbot',
      platform VARCHAR(32) NOT NULL,
      platform_user_id VARCHAR(128) NOT NULL,
      category VARCHAR(32) NOT NULL DEFAULT 'other',
      content TEXT NOT NULL,
      contact VARCHAR(255),
      status VARCHAR(16) NOT NULL DEFAULT 'open',
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    )
  `);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_bot_feedbacks_user ON bot_feedbacks(user_id)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_bot_feedbacks_status ON bot_feedbacks(status, created_at)`);

  lastVerifiedAt = Date.now();
}

// ==================== 绑定解析（bot 代用户操作的前置） ====================

export interface ResolvedBinding {
  bound: boolean;
  userId: number;
  username: string;
  email: string;
}

/**
 * 解析平台账号对应的论坛用户。未绑定 / 数据异常时返回 null。
 */
export async function resolveBinding(
  db: AppDatabase,
  platform: string,
  platformUserId: string
): Promise<ResolvedBinding | null> {
  const { toRows } = await import('@/lib/db/rows');
  const rows = toRows(
    await db.execute(`
      SELECT b.user_id, COALESCE(u.username, '') AS username, COALESCE(u.email, '') AS email
      FROM bot_bindings b
      LEFT JOIN users u ON u.id = b.user_id
      WHERE b.platform = '${platform.replace(/'/g, "''")}'
        AND b.platform_user_id = '${platformUserId.replace(/'/g, "''")}'
      LIMIT 1
    `)
  );
  const row = rows[0];
  if (!row || !row.user_id) return null;
  return {
    bound: true,
    userId: Number(row.user_id),
    username: String(row.username || ''),
    email: String(row.email || ''),
  };
}

/** 给论坛用户发站内通知（notifications 表无 title/link 列，标题并入 content） */
export async function notifyUser(db: AppDatabase, userId: number, content: string): Promise<void> {
  const safe = content.replace(/'/g, "''").slice(0, 480);
  await db.execute(`
    INSERT INTO notifications (user_id, type, content, is_read, created_at)
    VALUES (${userId}, 'system', '${safe}', FALSE, NOW())
  `);
}

// ==================== 插件鉴权 ====================

export interface BotAuthResult {
  ok: boolean;
  provider?: string;
  error?: string;
  status?: number;
}

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

/**
 * 校验插件请求的 Bearer Key。
 * BOT_API_KEY 未配置时接口直接 503（禁用 bot 联动）。
 */
export function verifyBotKey(request: Request): BotAuthResult {
  const expected = process.env.BOT_API_KEY || '';
  if (!expected) {
    return { ok: false, error: '机器人联动功能未配置', status: 503 };
  }
  const auth = request.headers.get('authorization') || '';
  const m = auth.match(/^Bearer\s+(.+)$/i);
  if (!m) {
    return { ok: false, error: '缺少鉴权凭证', status: 401 };
  }
  if (!safeEqual(m[1].trim(), expected)) {
    return { ok: false, error: '鉴权凭证无效', status: 401 };
  }
  return { ok: true, provider: 'astrbot' };
}

/** 插件接口标准失败响应 */
export function botFail(code: string, message: string, status: number): NextResponse {
  return NextResponse.json({ success: false, code, message }, { status });
}

/** 插件接口标准成功响应 */
export function botOk<T extends object>(data: T): NextResponse {
  return NextResponse.json({ success: true, data });
}

// ==================== 限流（内存，按 key） ====================

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

/** 插件接口限流：每 key 每分钟 60 次 */
export function checkBotRate(key: string, maxPerMin = 60): boolean {
  const now = Date.now();
  const bucket = rateBuckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + 60_000 });
    if (rateBuckets.size > 500) {
      for (const [k, v] of rateBuckets) if (now > v.resetAt) rateBuckets.delete(k);
    }
    return true;
  }
  bucket.count += 1;
  return bucket.count <= maxPerMin;
}

// ==================== 工具函数 ====================

/** 邮箱脱敏：user@example.com -> u***@example.com */
export function maskEmail(email: string): string {
  const at = email.indexOf('@');
  if (at <= 0) return '***';
  const name = email.slice(0, at);
  const domain = email.slice(at);
  return `${name.slice(0, 1)}***${domain}`;
}

/** 平台账号脱敏：123456789 -> 123***789 */
export function maskPlatformId(id: string): string {
  if (id.length <= 6) return id.slice(0, 1) + '***';
  return `${id.slice(0, 3)}***${id.slice(-3)}`;
}

/** 生成一次性绑定令牌（URL 安全，32 字符） */
export function generateBindToken(): string {
  // 20 字符 base64url：长度控制以避免 QQ 等聊天软件对长 URL 的自动识别截断；
  // 一次性 + 15 分钟过期的前提下熵仍足够（120 bit）
  return crypto.randomBytes(15).toString('base64url');
}

/** 站点对外地址（绑定链接用） */
export function siteOrigin(): string {
  return (process.env.COZE_PROJECT_DOMAIN_DEFAULT || '').replace(/\/+$/, '');
}

/** 邮箱格式校验（宽松） */
export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 255;
}

/** 平台账号 ID 校验 */
export function isValidPlatformUserId(id: string): boolean {
  return id.length >= 3 && id.length <= 128 && /^[A-Za-z0-9_@.:\-]+$/.test(id);
}
