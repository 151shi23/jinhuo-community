/**
 * AEGIS v2 - 统一处罚引擎
 * enforce() 单一入口：业务 API 一行接入功能限制校验
 */

import { NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { toRows, firstRow } from '@/lib/db/rows';
import { Validator } from '@/lib/security';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';
import {
  AEGIS_FEATURES,
  FEATURE_ALL,
  PUNISHMENT_TYPES,
  RISK_LEVELS,
  getFeatureName,
  isValidFeatureKey,
  normalizeFeatureKey,
  type AegisFeatureKey,
  type PunishmentType,
  type RiskLevel,
} from './feature-registry';

// ==================== 管理员判定 ====================
// 管理员邮箱白名单以 src/app/config/admin-emails.ts 为单一事实来源

export async function isAdminUser(userId: number): Promise<boolean> {
  try {
    const db = await getDb();
    const row = firstRow<{ email: string }>(
      await db.execute(`SELECT email FROM users WHERE id = ${Validator.parsePositiveInt(userId)}`)
    );
    return !!row && ADMIN_EMAILS.includes(row.email);
  } catch {
    return false;
  }
}

// ==================== 类型 ====================

export interface PunishmentInfo {
  punishmentId: number;
  type: PunishmentType;
  featureKey: string;
  featureName: string;
  reason: string;
  source: 'auto' | 'manual';
  riskLevel: RiskLevel;
  startedAt: string;
  expiresAt: string | null;
  remainingMs: number | null;
}

export interface EnforceResult {
  allowed: boolean;
  punishment?: PunishmentInfo;
}

export interface CreatePunishmentParams {
  userId: number;
  type: PunishmentType;
  featureKeys?: string[]; // restrict 时生效；包含 '*' 表示全功能
  reason: string;
  durationHours?: number; // undefined 且 permanent=false 时按 riskLevel 默认
  permanent?: boolean;
  riskLevel?: RiskLevel;
  source?: 'auto' | 'manual';
  ruleCode?: string;
  confidence?: number;
  createdBy?: number; // 管理员 userId（系统自动为空）
  notify?: boolean;
}

// ==================== 配置读取 ====================

export async function getAegisConfig<T>(key: string, fallback: T): Promise<T> {
  try {
    const db = await getDb();
    const row = firstRow<{ value: T }>(
      await db.execute(`SELECT value FROM aegis_config WHERE key = '${key.replace(/'/g, "''")}'`)
    );
    return row ? row.value : fallback;
  } catch {
    return fallback;
  }
}

export async function setAegisConfig(key: string, value: unknown): Promise<void> {
  const db = await getDb();
  const json = JSON.stringify(value).replace(/'/g, "''");
  await db.execute(`
    INSERT INTO aegis_config (key, value)
    VALUES ('${key.replace(/'/g, "''")}', '${json}'::jsonb)
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW();
  `);
}

/** 风险等级默认处罚时长（小时），critical=168h(7天) */
export async function getAutoDurations(): Promise<Record<RiskLevel, number>> {
  return getAegisConfig('auto_punish_durations_hours', { low: 1, medium: 6, high: 24, critical: 168 });
}

// ==================== 过期维护 ====================

export async function maintainExpiry(): Promise<number> {
  try {
    const db = await getDb();
    const r = await db.execute(`
      UPDATE aegis_punishments
      SET status = 'expired', updated_at = NOW()
      WHERE status = 'active' AND expires_at IS NOT NULL AND expires_at <= NOW();
    `);
    const n = r.rowCount ?? 0;
    if (n > 0) {
      // ban 过期同步解除 users 表封禁
      await db.execute(`
        UPDATE users u SET banned_until = NULL
        FROM aegis_punishments p
        WHERE p.user_id = u.id AND p.status = 'expired'
          AND p.punishment_type = 'ban' AND p.expires_at <= NOW();
      `);
      console.log(`[AEGIS] ${n} 条处罚到期自动解除`);
    }
    return n;
  } catch (e) {
    console.error('[AEGIS] 过期维护失败:', e);
    return 0;
  }
}

// ==================== 核心查询 ====================

const ACTIVE_TYPES_SQL = `('restrict','ban')`;

/**
 * 将 JS Date（UTC epoch）转为 PG timestamp（Asia/Shanghai 本地墙上时间）。
 * DB 中 timestamp 列存的是 +8 墙上时间（与 NOW() 一致），直接嵌入 ISO 的 'Z' 后缀
 * 会被 PG 按会话时区解释导致 8 小时偏移（处罚秒变已过期），必须显式转换时区。
 */
const tsSql = (d: Date) => `('${d.toISOString()}'::timestamptz AT TIME ZONE 'Asia/Shanghai')`;

/** SQL 侧 epoch 毫秒列（expires_at/started_at 的时区安全表示，remaining 基于 DB NOW()） */
const EPOCH_COLS_SQL = `EXTRACT(EPOCH FROM (expires_at - NOW())) * 1000 AS remaining_ms,
         EXTRACT(EPOCH FROM expires_at AT TIME ZONE 'Asia/Shanghai') * 1000 AS expires_ms,
         EXTRACT(EPOCH FROM started_at AT TIME ZONE 'Asia/Shanghai') * 1000 AS started_ms`;

function rowToInfo(row: Record<string, unknown>): PunishmentInfo {
  // 优先使用 SQL 侧 epoch 列（时区安全），回退驱动解析（历史行为）
  const remainingSql = row.remaining_ms !== undefined && row.remaining_ms !== null ? Number(row.remaining_ms) : null;
  const expiresMs = row.expires_ms !== undefined && row.expires_ms !== null ? Number(row.expires_ms) : null;
  const startedMs = row.started_ms !== undefined && row.started_ms !== null ? Number(row.started_ms) : null;
  const hasExpiry = row.expires_at !== null && row.expires_at !== undefined;
  const remaining = hasExpiry
    ? remainingSql !== null
      ? remainingSql
      : new Date(row.expires_at as Date | string).getTime() - Date.now()
    : null;
  return {
    punishmentId: Number(row.id),
    type: row.punishment_type as PunishmentType,
    featureKey: row.feature_key as string,
    featureName: row.feature_key === FEATURE_ALL ? '全功能限制' : getFeatureName(row.feature_key as string),
    reason: row.reason as string,
    source: (row.source as 'auto' | 'manual') ?? 'manual',
    riskLevel: (row.risk_level as RiskLevel) ?? RISK_LEVELS.LOW,
    startedAt: startedMs !== null ? new Date(startedMs).toISOString() : new Date(row.started_at as Date | string).toISOString(),
    expiresAt: expiresMs !== null
      ? new Date(expiresMs).toISOString()
      : row.expires_at
        ? new Date(row.expires_at as Date | string).toISOString()
        : null,
    remainingMs: remaining !== null && remaining > 0 ? remaining : hasExpiry ? 0 : null,
  };
}

/**
 * 【单一入口】校验用户在某功能上是否被处罚限制
 * 业务 API 用法：
 *   const denied = await enforcePunishment(userId, 'post');
 *   if (!denied.allowed) return punishedResponse(denied.punishment!);
 */
export async function enforcePunishment(userId: number, featureKey: string): Promise<EnforceResult> {
  try {
    if (!Validator.isPositiveInteger(userId)) return { allowed: true };

    await maintainExpiry();

    const key = normalizeFeatureKey(featureKey);
    const db = await getDb();
    const rows = toRows<Record<string, unknown>>(
      await db.execute(`
        SELECT id, punishment_type, feature_key, reason, source, risk_level, started_at, expires_at,
               ${EPOCH_COLS_SQL}
        FROM aegis_punishments
        WHERE user_id = ${userId}
          AND feature_key IN ('${key}', '${FEATURE_ALL}')
          AND punishment_type IN ${ACTIVE_TYPES_SQL}
          AND status = 'active'
          AND (expires_at IS NULL OR expires_at > NOW())
        ORDER BY (feature_key = '${FEATURE_ALL}') DESC, expires_at DESC NULLS FIRST
        LIMIT 1;
      `)
    );

    if (rows.length === 0) return { allowed: true };

    const hit = rows[0] as { punishment_type?: string };
    // 管理员仅对封号（禁登录）豁免，限制类处罚同样生效（防误伤后台锁死的登录豁免）
    if (hit.punishment_type === 'ban' && (await isAdminUser(userId))) return { allowed: true };
    return { allowed: false, punishment: rowToInfo(rows[0]) };
  } catch (e) {
    console.error('[AEGIS] enforce 查询失败（默认放行）:', e);
    return { allowed: true };
  }
}

/**
 * 封禁登录检查：返回 null 表示未封禁，否则返回封禁处罚信息
 */
export async function checkLoginBan(userId: number): Promise<PunishmentInfo | null> {
  const r = await enforcePunishment(userId, FEATURE_ALL);
  if (!r.allowed && r.punishment?.type === PUNISHMENT_TYPES.BAN) return r.punishment;
  // 兜底：users 表直查（兼容历史封禁）
  try {
    const db = await getDb();
    const row = firstRow<{ banned_until: Date | null; remaining_ms: number | null; until_ms: number | null }>(
      await db.execute(`SELECT banned_until,
               EXTRACT(EPOCH FROM (banned_until - NOW())) * 1000 AS remaining_ms,
               EXTRACT(EPOCH FROM banned_until AT TIME ZONE 'Asia/Shanghai') * 1000 AS until_ms
        FROM users WHERE id = ${userId} AND banned_until IS NOT NULL AND banned_until > NOW()`)
    );
    if (row) {
      const untilMs = row.until_ms !== null && row.until_ms !== undefined ? Number(row.until_ms) : new Date(row.banned_until as Date | string).getTime();
      const remMs = row.remaining_ms !== null && row.remaining_ms !== undefined ? Number(row.remaining_ms) : untilMs - Date.now();
      return {
        punishmentId: 0,
        type: PUNISHMENT_TYPES.BAN,
        featureKey: FEATURE_ALL,
        featureName: '全功能限制',
        reason: '账号已被封禁',
        source: 'manual',
        riskLevel: RISK_LEVELS.CRITICAL,
        startedAt: new Date().toISOString(),
        expiresAt: new Date(untilMs).toISOString(),
        remainingMs: remMs > 0 ? remMs : 0,
      };
    }
  } catch {
    /* ignore */
  }
  return null;
}

/**
 * 批量获取用户全部生效处罚（处罚状态页 / 前端 Guard 用）
 */
export async function getActivePunishments(userId: number): Promise<PunishmentInfo[]> {
  try {
    if (!Validator.isPositiveInteger(userId)) return [];
    await maintainExpiry();
    const db = await getDb();
    const rows = toRows<Record<string, unknown>>(
      await db.execute(`
        SELECT id, punishment_type, feature_key, reason, source, risk_level, started_at, expires_at,
               ${EPOCH_COLS_SQL}
        FROM aegis_punishments
        WHERE user_id = ${userId}
          AND punishment_type IN ${ACTIVE_TYPES_SQL}
          AND status = 'active'
          AND (expires_at IS NULL OR expires_at > NOW())
        ORDER BY expires_at ASC NULLS FIRST;
      `)
    );
    return rows.map(rowToInfo);
  } catch {
    return [];
  }
}

/**
 * v1 兼容：返回 { featureKey -> RestrictionInfo } 映射（AegisProvider 结构不变）
 */
export async function getMyRestrictions(
  userId: number
): Promise<Record<string, { isRestricted: boolean; reason?: string; riskLevel?: string; expiresAt?: string | null; remainingTime?: number | null; source?: string }>> {
  const list = await getActivePunishments(userId);
  const map: Record<string, { isRestricted: boolean; reason?: string; riskLevel?: string; expiresAt?: string | null; remainingTime?: number | null; source?: string }> = {};
  for (const f of AEGIS_FEATURES) {
    map[f.key] = { isRestricted: false };
  }
  map[FEATURE_ALL] = { isRestricted: false };
  for (const p of list) {
    if (p.type === PUNISHMENT_TYPES.WARN) continue;
    const keys = p.featureKey === FEATURE_ALL ? Object.keys(map) : [normalizeFeatureKey(p.featureKey)];
    for (const k of keys) {
      const prev = map[k];
      // 永久限制（remainingMs=null）严格性最高：限时不得覆盖永久；永久可覆盖限时
      const prevPermanent = !!prev?.isRestricted && (prev.remainingTime === null || prev.remainingTime === undefined);
      const pPermanent = p.remainingMs === null;
      const stricter =
        !prev?.isRestricted ||
        (pPermanent && !prevPermanent) ||
        (!pPermanent && !prevPermanent && (prev.remainingTime ?? 0) < (p.remainingMs ?? 0));
      if (stricter) {
        map[k] = {
          isRestricted: true,
          reason: p.reason,
          riskLevel: p.riskLevel,
          expiresAt: p.expiresAt,
          remainingTime: p.remainingMs,
          source: p.source,
        };
      }
    }
  }
  return map;
}

// ==================== 创建处罚 ====================

export async function notifyUser(userId: number, title: string, content: string, link?: string): Promise<void> {
  try {
    const db = await getDb();
    void link; // notifications 表无 link 列，链接信息并入正文
    await db.execute(`
      INSERT INTO notifications (user_id, type, content, is_read, created_at)
      VALUES (${userId}, 'aegis_punish', '${(`${title}\n${content}`).replace(/'/g, "''")}', false, NOW());
    `);
  } catch (e) {
    console.error('[AEGIS] 站内通知发送失败:', e);
  }
}

async function auditLog(adminId: number | null, action: string, targetType: string, targetValue: string, detail: unknown): Promise<void> {
  try {
    const db = await getDb();
    const d = JSON.stringify(detail ?? {}).replace(/'/g, "''");
    await db.execute(`
      INSERT INTO aegis_audit_logs (admin_id, action, target_type, target_value, detail)
      VALUES (${adminId ?? 'NULL'}, '${action.replace(/'/g, "''")}', '${targetType.replace(/'/g, "''")}', '${targetValue.replace(/'/g, "''")}', '${d}'::jsonb);
    `);
  } catch (e) {
    console.error('[AEGIS] 审计日志写入失败:', e);
  }
}

function resolveExpiresAt(params: CreatePunishmentParams, riskLevel: RiskLevel): Date | null {
  if (params.permanent) return null;
  let hours = params.durationHours;
  if (hours === undefined || hours === null || !Number.isFinite(hours)) {
    // 无时长且非永久 → 按风险等级默认时长
    const defaults: Record<RiskLevel, number> = { low: 1, medium: 6, high: 24, critical: 168 };
    hours = defaults[riskLevel];
  }
  hours = Math.max(1 / 60, Math.min(87600, Number(hours))); // 1分钟 ~ 10年
  return new Date(Date.now() + hours * 3600_000);
}

/**
 * 创建处罚（顺延叠加：同用户同功能已有生效限制时，到期时间 = max(now, 原到期) + 新时长）
 * ban 类型联动 users 表 banned_at/banned_until（登录拦截）
 */
export async function createPunishment(
  params: CreatePunishmentParams
): Promise<{ success: boolean; ids?: number[]; error?: string; skipped?: boolean }> {
  try {
    const {
      userId, type, reason, riskLevel = RISK_LEVELS.MEDIUM,
      source = 'manual', ruleCode, confidence, createdBy, notify = true,
    } = params;
    if (!Validator.isPositiveInteger(userId)) return { success: false, error: '无效的用户ID' };
    if (!reason || !reason.trim()) return { success: false, error: '处罚原因不能为空' };

    if (type === PUNISHMENT_TYPES.BAN && (await isAdminUser(userId))) {
      return { success: false, skipped: true, error: '不能对管理员账号执行封号处罚' };
    }

    // ban = 全功能 + 禁登录
    const featureKeys: string[] =
      type === PUNISHMENT_TYPES.BAN
        ? [FEATURE_ALL]
        : (params.featureKeys?.filter(isValidFeatureKey).length
            ? [...new Set(params.featureKeys.filter(isValidFeatureKey).map(normalizeFeatureKey))]
            : [FEATURE_ALL]);
    if (type === PUNISHMENT_TYPES.WARN) {
      featureKeys.length = 0; // warn 不限制功能
    }

    const expiresAt = resolveExpiresAt(params, riskLevel);
    const db = await getDb();
    const reasonSafe = reason.trim().replace(/'/g, "''");
    const ids: number[] = [];

    for (const fk of featureKeys.length ? featureKeys : ['_warn_only']) {
      const isWarn = type === PUNISHMENT_TYPES.WARN;
      const existing = firstRow<{ id: number; expires_at: Date | null; remaining_ms: number | null }>(
        await db.execute(`
          SELECT id, expires_at, EXTRACT(EPOCH FROM (expires_at - NOW())) * 1000 AS remaining_ms
          FROM aegis_punishments
          WHERE user_id = ${userId} AND feature_key = '${fk}'
            AND punishment_type = '${type}' AND status = 'active'
            AND (expires_at IS NULL OR expires_at > NOW())
          ORDER BY expires_at DESC NULLS FIRST LIMIT 1;
        `)
      );

      let newExpires = expiresAt;
      if (!isWarn) {
        // 顺延叠加：已有生效处罚 → 原到期时间基础上顺延（remaining_ms 为 SQL 侧计算，时区安全）
        const remainMs = existing && existing.remaining_ms !== null && existing.remaining_ms !== undefined ? Number(existing.remaining_ms) : null;
        if (existing && remainMs !== null && remainMs > 0) {
          const base = Date.now() + remainMs;
          newExpires = expiresAt ? new Date(base + (expiresAt.getTime() - Date.now())) : null;
        } else if (existing && remainMs !== null && remainMs <= 0) {
          // 过期行不会命中 WHERE，理论上不出现；兜底从现在起算
          newExpires = expiresAt ?? null;
        } else if (existing && (existing.remaining_ms === null || existing.remaining_ms === undefined)) {
          newExpires = null; // 原本就是永久
        }
      }

      const conf = confidence !== undefined ? Number(confidence).toFixed(4) : 'NULL';
      const rc = ruleCode ? `'${ruleCode.replace(/'/g, "''")}'` : 'NULL';
      const expSql = newExpires ? tsSql(newExpires) : 'NULL';

      if (existing && !isWarn) {
        await db.execute(`
          UPDATE aegis_punishments
          SET reason = '${reasonSafe}', risk_level = '${riskLevel}', source = '${source}',
              rule_code = ${rc}, confidence = ${conf},
              expires_at = ${expSql}, updated_at = NOW(),
              ${params.createdBy ? `created_by = ${params.createdBy},` : ''}
              notified = ${notify}
          WHERE id = ${existing.id};
        `);
        ids.push(existing.id);
      } else {
        const inserted = firstRow<{ id: number }>(
          await db.execute(`
            INSERT INTO aegis_punishments
              (user_id, punishment_type, feature_key, reason, source, rule_code, confidence, risk_level, expires_at, created_by, notified)
            VALUES
              (${userId}, '${type}', '${isWarn ? FEATURE_ALL : fk}', '${reasonSafe}', '${source}', ${rc}, ${conf}, '${riskLevel}', ${isWarn ? 'NOW()' : expSql}, ${createdBy ?? 'NULL'}, ${notify})
            RETURNING id;
          `)
        );
        if (inserted) ids.push(inserted.id);
      }
    }

    // ban 联动 users 表
    if (type === PUNISHMENT_TYPES.BAN) {
      await db.execute(`
        UPDATE users
        SET banned_at = COALESCE(banned_at, NOW()),
            banned_until = ${expiresAt ? tsSql(expiresAt) : `'2999-01-01'::timestamp`}
        WHERE id = ${userId};
      `);
    }

    // 站内通知
    if (notify) {
      const featText = type === PUNISHMENT_TYPES.WARN
        ? '（警告，不限制功能）'
        : featureKeys.includes(FEATURE_ALL)
          ? '全部功能'
          : featureKeys.map(getFeatureName).join('、');
      const untilText = type === PUNISHMENT_TYPES.WARN
        ? ''
        : expiresAt
          ? `，${new Date(expiresAt).toLocaleString('zh-CN')} 自动恢复`
          : '，永久生效';
      await notifyUser(
        userId,
        type === PUNISHMENT_TYPES.BAN ? '账号已被封禁' : type === PUNISHMENT_TYPES.WARN ? '收到安全警告' : '功能已被限制',
        `处罚原因：${reasonSafe}\n涉及范围：${featText}${untilText}`,
        '/my-punishments'
      );
    }

    await auditLog(createdBy ?? null, `create_${type}`, 'user', String(userId), {
      featureKeys, reason: reasonSafe, riskLevel, expiresAt: expiresAt?.toISOString() ?? 'permanent', source, ruleCode,
    });

    console.log(`[AEGIS] 处罚已创建: user=${userId} type=${type} features=[${featureKeys.join(',')}] source=${source}`);
    return { success: true, ids };
  } catch (error) {
    console.error('[AEGIS] 创建处罚失败:', error);
    return { success: false, error: String(error) };
  }
}

/**
 * 解除处罚（管理员撤销）
 */
export async function revokePunishment(
  punishmentId: number,
  revokedBy: number,
  opts: { notify?: boolean; reason?: string } = {}
): Promise<{ success: boolean; error?: string }> {
  try {
    if (!Validator.isPositiveInteger(punishmentId)) return { success: false, error: '无效的处罚ID' };
    const db = await getDb();
    const row = firstRow<{ user_id: number; punishment_type: string; status: string }>(
      await db.execute(`SELECT user_id, punishment_type, status FROM aegis_punishments WHERE id = ${punishmentId}`)
    );
    if (!row) return { success: false, error: '处罚记录不存在' };
    if (row.status !== 'active') return { success: false, error: '该处罚已结束' };

    await db.execute(`
      UPDATE aegis_punishments
      SET status = 'revoked', revoked_at = NOW(), revoked_by = ${Validator.parsePositiveInt(revokedBy)}, updated_at = NOW()
      WHERE id = ${punishmentId};
    `);

    if (row.punishment_type === PUNISHMENT_TYPES.BAN) {
      await db.execute(`UPDATE users SET banned_until = NULL WHERE id = ${row.user_id} AND banned_until > NOW();`);
    }

    if (opts.notify !== false) {
      await notifyUser(
        row.user_id,
        '处罚已解除',
        `你的一条处罚已被管理员解除${opts.reason ? `：${opts.reason}` : ''}，相关功能已恢复使用。`,
        '/my-punishments'
      );
    }

    await auditLog(revokedBy, 'revoke_punishment', 'punishment', String(punishmentId), { targetUser: row.user_id, reason: opts.reason });
    console.log(`[AEGIS] 处罚 ${punishmentId} 已由管理员 ${revokedBy} 解除`);
    return { success: true };
  } catch (error) {
    console.error('[AEGIS] 解除处罚失败:', error);
    return { success: false, error: String(error) };
  }
}

// ==================== HTTP 响应辅助 ====================

/** 生成统一的 403 处罚响应（业务 API 返回用） */
export function punishedResponse(p: PunishmentInfo): NextResponse {
  return NextResponse.json(
    {
      error: p.type === PUNISHMENT_TYPES.BAN ? '账号已被封禁，无法执行此操作' : '该功能已被限制，无法执行此操作',
      code: 'AEGIS_RESTRICTED',
      punishment: {
        id: p.punishmentId,
        type: p.type,
        feature: p.featureName,
        reason: p.reason,
        source: p.source,
        expiresAt: p.expiresAt,
        remainingMs: p.remainingMs,
      },
    },
    { status: 403 }
  );
}

/**
 * 便捷守卫：业务 API 头部一行接入
 * 返回 NextResponse（403）表示被拦截，返回 null 表示放行
 */
export async function guardFeature(userId: number | null | undefined, featureKey: string): Promise<NextResponse | null> {
  if (!userId) return null;
  const r = await enforcePunishment(userId, featureKey);
  if (!r.allowed && r.punishment) return punishedResponse(r.punishment);
  return null;
}

export type { AegisFeatureKey, PunishmentType, RiskLevel };

// ==================== 规则默认值与配置别名（管理员 API 使用） ====================

export const DEFAULT_RULES = {
  confidence_threshold: 80,
  content: { ai_detection: true, banned_words_level: 'standard' },
  rate_limits: {
    post: { count: 5, windowMinutes: 10 },
    comment: { count: 10, windowMinutes: 10 },
    like: { count: 30, windowMinutes: 10 },
  },
  decay: { daily: 2, contribution_enabled: true, contribution_points: 1 },
  newbie_grace_days: 3,
};

export const getConfig = getAegisConfig;
export const setConfig = setAegisConfig;

/** 风险分 → 风险等级 */
export function riskLevelOf(score: number): RiskLevel {
  if (score >= 80) return 'critical';
  if (score >= 60) return 'high';
  if (score >= 35) return 'medium';
  return 'low';
}

/**
 * 风险分每日时间衰减（-daily 分/天，昨日前衰减过则跳过）+ 贡献加分开关。
 * @returns 本次衰减的用户数
 */
export async function applyRiskDecay(): Promise<number> {
  try {
    const db = await getDb();
    const rules = await getConfig('rules', DEFAULT_RULES);
    const daily = Math.max(0, Number(rules?.decay?.daily ?? 2));
    if (daily <= 0) return 0;
    const res = await db.execute(`
      UPDATE aegis_user_profiles
      SET risk_score = GREATEST(0, risk_score - ${daily}),
          last_decay_at = CURRENT_DATE,
          updated_at = NOW()
      WHERE last_decay_at < CURRENT_DATE
        AND risk_score > 0;
    `);
    return Number((res as unknown as { rowCount?: number }).rowCount ?? 0);
  } catch (error) {
    console.error('[AEGIS] 风险分衰减失败:', error);
    return 0;
  }
}

/** 记录一次贡献行为加分（发帖/评论等正常使用，防火墙外调用） */
export async function rewardContribution(userId: number): Promise<void> {
  try {
    const rules = await getConfig('rules', DEFAULT_RULES);
    if (!rules?.decay?.contribution_enabled) return;
    const points = Math.max(0, Number(rules?.decay?.contribution_points ?? 1));
    if (points <= 0) return;
    const db = await getDb();
    await db.execute(`
      UPDATE aegis_user_profiles
      SET risk_score = GREATEST(0, risk_score - ${points}),
          reputation_score = LEAST(100, reputation_score + ${points}),
          total_contribution_points = total_contribution_points + ${points},
          updated_at = NOW()
      WHERE user_id = ${userId};
    `);
  } catch {
    // 贡献加分失败不影响主流程
  }
}
