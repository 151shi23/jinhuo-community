/**
 * 激活码系统核心安全库（签到激活码 + 安卓 App 接入）
 *
 * 安全设计总览：
 * 1. 激活码本体：crypto 安全随机 + 31 字符集（去除易混淆 I/O/0/1）+ 15 位（3x5 分组），
 *    空间约 31^15 ≈ 7.6e21，配合接口限流，暴力枚举不可行
 * 2. 存储/查询均使用 HMAC-SHA256 哈希索引，防时序攻击；数据库泄露也无法直接反推可用码
 * 3. App 接入认证：APP_ID + APP_SECRET 的 HMAC-SHA256 请求签名
 *    （timestamp 窗口 ±5min + nonce 一次性消费防重放 + body 摘要绑定防篡改）
 * 4. 一次性核销状态机：active → locked(10min) → redeemed / released，
 *    全部使用原子条件 UPDATE（RETURNING），并发重复核销不可能
 * 5. 多层限流 + verify 失败锁定，防爆破
 * 6. 全量审计日志
 */

import crypto from 'crypto';
import { getDb } from 'coze-coding-dev-sdk';
import { toRows } from '@/lib/db/rows';
import { checkRateLimit } from '@/lib/security/rate-limit';

/** SDK 数据库客户端类型（db.execute 模板字符串） */
export type AppDatabase = Awaited<ReturnType<typeof getDb>>;

// ==================== 常量 ====================

/** 锁定时长（分钟）：verify 后必须在此窗口内 confirm，超时自动回滚为可用 */
export const ACTIVATION_LOCK_MINUTES = 10;

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 31 字符，去除易混淆 I O 0 1
const CODE_FULL_REGEX = /^[A-HJ-NP-Z2-9]{15}$/;
const APP_ID_REGEX = /^[a-z0-9-]{8,64}$/;
const NONCE_REGEX = /^[A-Za-z0-9_-]{16,64}$/;
const OPERATION_ID_REGEX = /^[A-Za-z0-9_-]{0,128}$/;
const FEATURE_REGEX = /^[A-Za-z0-9_-]{0,64}$/;
const TIMESTAMP_WINDOW_MS = 5 * 60 * 1000;

const ACTIVATION_HMAC_KEY =
  process.env.ACTIVATION_HMAC_KEY ||
  `${process.env.JWT_SECRET || 'community-default-jwt-secret'}::activation-codes-v1`;

// ==================== 激活码生成与哈希 ====================

/** 生成格式 XXXXX-XXXXX-XXXXX 的激活码（密码学安全随机） */
export function generateActivationCode(): string {
  const groups: string[] = [];
  for (let g = 0; g < 3; g++) {
    let s = '';
    for (let i = 0; i < 5; i++) {
      s += CODE_CHARS[crypto.randomInt(CODE_CHARS.length)];
    }
    groups.push(s);
  }
  return groups.join('-');
}

/** 生成 App 接入凭证（app_id / app_secret） */
export function generateAppCredentials(): { appId: string; appSecret: string } {
  return {
    appId: `community-app-${crypto.randomBytes(4).toString('hex')}`,
    appSecret: crypto.randomBytes(32).toString('hex'),
  };
}

/** 激活码 HMAC 哈希（索引与比对用） */
export function hmacActivationCode(code: string): string {
  return crypto.createHmac('sha256', ACTIVATION_HMAC_KEY).update(code, 'utf8').digest('hex');
}

/** operation token HMAC 哈希 */
export function hmacOperationToken(token: string): string {
  return crypto.createHmac('sha256', ACTIVATION_HMAC_KEY).update(token, 'utf8').digest('hex');
}

/** 生成一次性 operation token（仅 verify 成功时返回给 App 明文） */
export function generateOperationToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * 归一化并校验激活码输入：
 * 去空格/横线、转大写、严格字符集校验，通过后重新格式化为标准分组格式。
 * 返回 null 表示格式非法（快速失败，不触达数据库）。
 */
export function normalizeActivationCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toUpperCase().replace(/[\s-]+/g, '');
  if (!CODE_FULL_REGEX.test(cleaned)) return null;
  return `${cleaned.slice(0, 5)}-${cleaned.slice(5, 10)}-${cleaned.slice(10, 15)}`;
}

/** 校验 operation token 格式（64 位 hex） */
export function isValidOperationToken(raw: unknown): raw is string {
  return typeof raw === 'string' && /^[a-f0-9]{64}$/.test(raw);
}

/** 校验 operation_id 格式（App 侧业务幂等键，可选） */
export function sanitizeOperationId(raw: unknown): string | null {
  if (raw === undefined || raw === null || raw === '') return '';
  if (typeof raw !== 'string' || !OPERATION_ID_REGEX.test(raw)) return null;
  return raw.slice(0, 128);
}

/** 校验 feature 标识 */
export function sanitizeFeature(raw: unknown): string | null {
  if (raw === undefined || raw === null || raw === '') return '';
  if (typeof raw !== 'string' || !FEATURE_REGEX.test(raw)) return null;
  return raw.slice(0, 64);
}

// ==================== App 请求签名认证 ====================

export interface AppAuthSuccess {
  ok: true;
  appId: string;
}
export interface AppAuthFailure {
  ok: false;
  status: number;
  code: string;
  error: string;
}
export type AppAuthResult = AppAuthSuccess | AppAuthFailure;

/**
 * 校验 App 端请求签名。
 *
 * 签名算法（App 侧）：
 *   body_hash = SHA256_HEX(原始请求体字节)
 *   canonical = timestamp + "\n" + nonce + "\n" + body_hash
 *   signature = HMAC_SHA256_HEX(app_secret, canonical)
 *
 * 请求头：
 *   X-App-Id / X-Timestamp(毫秒) / X-Nonce(16~64位随机串) / X-Signature
 */
export async function verifyAppSignature(
  db: AppDatabase,
  request: Request,
  rawBody: string
): Promise<AppAuthResult> {
  const appId = request.headers.get('x-app-id') || '';
  const timestamp = request.headers.get('x-timestamp') || '';
  const nonce = request.headers.get('x-nonce') || '';
  const signature = request.headers.get('x-signature') || '';

  if (!appId || !timestamp || !nonce || !signature) {
    return { ok: false, status: 401, code: 'MISSING_SIGNATURE', error: '缺少签名请求头' };
  }
  if (!APP_ID_REGEX.test(appId)) {
    return { ok: false, status: 401, code: 'INVALID_APP_ID', error: 'APP_ID 格式非法' };
  }

  // 1. 校验客户端存在且启用（secret 不经过网络传输）
  const clients = toRows(
    await db.execute(`SELECT app_secret, status FROM app_clients WHERE app_id = '${appId}'`)
  );
  const client = clients[0] as { app_secret: string; status: string } | undefined;
  if (!client) {
    return { ok: false, status: 401, code: 'INVALID_APP_ID', error: 'APP_ID 不存在' };
  }
  if (client.status !== 'active') {
    return { ok: false, status: 403, code: 'APP_DISABLED', error: 'APP 已被禁用' };
  }

  // 2. 时间戳窗口校验（±5 分钟，防陈年请求重放）
  const ts = parseInt(timestamp, 10);
  if (!Number.isFinite(ts) || Math.abs(Date.now() - ts) > TIMESTAMP_WINDOW_MS) {
    return { ok: false, status: 401, code: 'TIMESTAMP_EXPIRED', error: '时间戳超出允许窗口' };
  }

  // 3. nonce 一次性消费（数据库唯一约束保证并发下也只会成功一次）
  if (!NONCE_REGEX.test(nonce)) {
    return { ok: false, status: 401, code: 'INVALID_NONCE', error: 'nonce 格式非法' };
  }
  const insertedNonce = toRows(
    await db.execute(
      `INSERT INTO app_nonce_records (nonce) VALUES ('${nonce}') ON CONFLICT (nonce) DO NOTHING RETURNING nonce`
    )
  );
  if (insertedNonce.length === 0) {
    return { ok: false, status: 401, code: 'REPLAY_DETECTED', error: '请求重放' };
  }

  // 4. HMAC 签名比对（恒定时间比较，防时序攻击）
  const bodyHash = crypto.createHash('sha256').update(rawBody, 'utf8').digest('hex');
  const canonical = `${timestamp}\n${nonce}\n${bodyHash}`;
  const expected = crypto.createHmac('sha256', client.app_secret).update(canonical, 'utf8').digest('hex');
  const sigBuf = Buffer.from(signature, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return { ok: false, status: 401, code: 'SIGNATURE_MISMATCH', error: '签名校验失败' };
  }

  return { ok: true, appId };
}

// ==================== 限流 ====================

/** 提取请求 IP（代理链第一跳） */
export function getRequestIp(request: Request): string {
  const fwd = request.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim().slice(0, 64);
  return (request.headers.get('x-real-ip') || 'unknown').slice(0, 64);
}

/**
 * App 端接口双层限流：IP 维度 + APP 维度。
 * 返回 false 表示触发限流（应返回 429）。
 */
export function checkAppRateLimit(
  request: Request,
  appId: string,
  bucket: string,
  ipMaxPerMin: number,
  appMaxPerMin: number
): boolean {
  const ip = getRequestIp(request);
  const byIp = checkRateLimit(ip, {
    windowMs: 60 * 1000,
    maxRequests: ipMaxPerMin,
    prefix: `act_${bucket}_ip`,
  });
  const byApp = checkRateLimit(appId, {
    windowMs: 60 * 1000,
    maxRequests: appMaxPerMin,
    prefix: `act_${bucket}_app`,
  });
  return byIp.allowed && byApp.allowed;
}

/** 用户端接口限流（按 userId） */
export function checkUserRateLimit(userId: number, bucket: string, maxPerMin: number): boolean {
  return checkRateLimit(String(userId), {
    windowMs: 60 * 1000,
    maxRequests: maxPerMin,
    prefix: `act_user_${bucket}`,
  }).allowed;
}

// ==================== verify 失败锁定（防爆破） ====================

const failureStore = new Map<string, { count: number; windowStart: number; blockedUntil: number }>();
const FAILURE_THRESHOLD = 30; // 15 分钟窗口内失败 30 次
const FAILURE_WINDOW_MS = 15 * 60 * 1000;
const BLOCK_MS = 15 * 60 * 1000;

/** 该 IP 是否已被锁定（verify 失败过多） */
export function isVerifyBlocked(ip: string): boolean {
  const rec = failureStore.get(ip);
  if (!rec) return false;
  if (rec.blockedUntil > Date.now()) return true;
  if (rec.blockedUntil !== 0 && rec.blockedUntil <= Date.now()) {
    failureStore.delete(ip);
  }
  return false;
}

/** 记录一次 verify 失败 */
export function recordVerifyFailure(ip: string): void {
  const now = Date.now();
  let rec = failureStore.get(ip);
  if (!rec || now - rec.windowStart > FAILURE_WINDOW_MS) {
    rec = { count: 1, windowStart: now, blockedUntil: 0 };
    failureStore.set(ip, rec);
    return;
  }
  rec.count += 1;
  if (rec.count >= FAILURE_THRESHOLD) {
    rec.blockedUntil = now + BLOCK_MS;
  }
}

/** verify 成功后清除失败记录 */
export function clearVerifyFailures(ip: string): void {
  failureStore.delete(ip);
}

// ==================== 审计日志 ====================

export interface AppAuditEntry {
  action: string; // check / verify / confirm / release / verify_fail
  success: boolean;
  appId?: string;
  ip?: string;
  codeId?: number | null;
  userId?: number | null;
  detail?: string;
}

/** 写入审计日志（失败不影响主流程）；敏感字段已过滤，不记录激活码明文 */
export async function logAppAction(db: AppDatabase, entry: AppAuditEntry): Promise<void> {
  try {
    const action = entry.action.replace(/[^a-z_]/g, '').slice(0, 24);
    const detail = (entry.detail || '').replace(/'/g, "''").slice(0, 240);
    const appId = (entry.appId || '').replace(/[^a-z0-9-]/g, '').slice(0, 64);
    const ip = (entry.ip || '').replace(/[^0-9a-zA-Z:.]/g, '').slice(0, 64);
    const codeId = typeof entry.codeId === 'number' && Number.isFinite(entry.codeId) ? entry.codeId : null;
    const userId = typeof entry.userId === 'number' && Number.isFinite(entry.userId) ? entry.userId : null;
    await db.execute(
      `INSERT INTO app_activation_logs (code_id, user_id, action, success, app_id, ip, detail)
       VALUES (${codeId ?? 'NULL'}, ${userId ?? 'NULL'}, '${action}', ${entry.success}, ${
        appId ? `'${appId}'` : 'NULL'
      }, ${ip ? `'${ip}'` : 'NULL'}, '${detail}')`
    );
  } catch {
    // 审计失败不阻断业务
  }
}
