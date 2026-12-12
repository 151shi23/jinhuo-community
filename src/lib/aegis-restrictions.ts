/**
 * AEGIS v2 - 功能限制兼容转发层
 * v1 API 签名完整保留，内部全部转发到 v2 处罚引擎（src/lib/aegis/punish.ts）
 * 新代码请直接使用 v2 引擎
 */

import {
  FEATURE_TYPES,
  RISK_LEVELS,
  type FeatureType,
  type RiskLevel,
} from './aegis-schema';
import {
  AEGIS_FEATURES,
  FEATURE_ALL,
} from './aegis/feature-registry';
import {
  createPunishment,
  revokePunishment,
  enforcePunishment,
  getActivePunishments,
  maintainExpiry,
  getAegisConfig,
  setAegisConfig,
  isAdminUser,
  type CreatePunishmentParams,
} from './aegis/punish';

// ==================== 类型定义（v1 签名） ====================

export interface RestrictionInfo {
  isRestricted: boolean;
  reason?: string;
  riskLevel?: RiskLevel;
  restrictedAt?: Date;
  expiresAt?: Date | null;
  remainingTime?: number;
}

export interface AddRestrictionParams {
  userId: number;
  featureType: FeatureType;
  reason: string;
  riskLevel?: RiskLevel;
  durationHours?: number;
  isAuto?: boolean;
  createdBy?: number;
}

export interface UserRestrictions {
  userId: number;
  restrictions: {
    featureType: FeatureType;
    reason: string;
    riskLevel: RiskLevel;
    restrictedAt: Date;
    expiresAt: Date | null;
    remainingTime: number | null;
  }[];
}

// ==================== 常量兼容 ====================

export const FEATURE_NAMES: Record<FeatureType, string> = {
  [FEATURE_TYPES.UPLOAD]: '上传文件',
  [FEATURE_TYPES.POST]: '发帖',
  [FEATURE_TYPES.CHANNEL]: '创建频道',
  [FEATURE_TYPES.LIKE]: '点赞',
  [FEATURE_TYPES.COMMENT]: '评论',
  [FEATURE_TYPES.AD_REWARD]: '看广告领币',
};

// ==================== 核心功能（转发 v2） ====================

export async function isAdmin(userId: number): Promise<boolean> {
  return isAdminUser(userId);
}

/** v1 featureType → v2 featureKey */
function toV2Key(featureType: FeatureType): string {
  return featureType;
}

export async function addRestriction(
  params: AddRestrictionParams
): Promise<{ success: boolean; restrictionId?: number; error?: string }> {
  const { userId, featureType, reason, riskLevel = RISK_LEVELS.LOW, durationHours, isAuto = true, createdBy } = params;
  // v1 语义：critical = 永久；显式传 durationHours 则限时
  const permanent = durationHours === undefined && riskLevel === RISK_LEVELS.CRITICAL;
  const r = await createPunishment({
    userId,
    type: 'restrict',
    featureKeys: [toV2Key(featureType)],
    reason,
    riskLevel,
    durationHours,
    permanent,
    source: isAuto ? 'auto' : 'manual',
    createdBy,
  });
  return {
    success: r.success,
    restrictionId: r.ids?.[0],
    error: r.error,
  };
}

export async function removeRestriction(
  restrictionId: number,
  removedBy?: number
): Promise<{ success: boolean; error?: string }> {
  if (!removedBy) {
    // v1 允许不传 removedBy，v2 需要；用系统占位（0）直接 SQL 更新
    try {
      const { getDb } = await import('coze-coding-dev-sdk');
      const db = await getDb();
      const row = await db.execute(`
        UPDATE aegis_punishments SET status = 'revoked', revoked_at = NOW(), updated_at = NOW()
        WHERE id = ${Math.floor(Number(restrictionId)) || 0} AND status = 'active'
        RETURNING user_id, punishment_type;
      `);
      const first = row.rows?.[0] as { user_id: number; punishment_type: string } | undefined;
      if (first && first.punishment_type === 'ban') {
        await db.execute(`UPDATE users SET banned_until = NULL WHERE id = ${first.user_id} AND banned_until > NOW();`);
      }
      return { success: true };
    } catch (error) {
      return { success: false, error: String(error) };
    }
  }
  return revokePunishment(restrictionId, removedBy, { notify: false });
}

export async function removeUserRestriction(
  userId: number,
  featureType: FeatureType,
  removedBy?: number
): Promise<{ success: boolean; error?: string }> {
  try {
    const { getDb } = await import('coze-coding-dev-sdk');
    const db = await getDb();
    const key = toV2Key(featureType);
    await db.execute(`
      UPDATE aegis_punishments
      SET status = 'revoked', revoked_at = NOW(), ${removedBy ? `revoked_by = ${removedBy},` : ''} updated_at = NOW()
      WHERE user_id = ${userId} AND feature_key IN ('${key}', '${FEATURE_ALL}')
        AND punishment_type IN ('restrict','ban') AND status = 'active';
    `);
    console.log(`[AEGIS v2] 已移除用户 ${userId} 的 ${key} 功能限制`);
    return { success: true };
  } catch (error) {
    console.error('[AEGIS] 移除功能限制失败:', error);
    return { success: false, error: String(error) };
  }
}

export async function checkRestriction(userId: number, featureType: FeatureType): Promise<RestrictionInfo> {
  const r = await enforcePunishment(userId, toV2Key(featureType));
  if (r.allowed || !r.punishment) return { isRestricted: false };
  const p = r.punishment;
  return {
    isRestricted: true,
    reason: p.reason,
    riskLevel: p.riskLevel,
    expiresAt: p.expiresAt ? new Date(p.expiresAt) : null,
    remainingTime: p.remainingMs ?? undefined,
  };
}

export async function checkMultipleRestrictions(
  userId: number,
  featureTypes: FeatureType[]
): Promise<Record<FeatureType, RestrictionInfo>> {
  const results: Record<string, RestrictionInfo> = {};
  if (await isAdmin(userId)) {
    for (const type of featureTypes) results[type] = { isRestricted: false };
    return results as Record<FeatureType, RestrictionInfo>;
  }
  // 一次查询批量映射
  const list = await getActivePunishments(userId);
  for (const type of featureTypes) {
    const hit = list.find(
      (p) => p.type !== 'warn' && (p.featureKey === toV2Key(type) || p.featureKey === FEATURE_ALL)
    );
    results[type] = hit
      ? {
          isRestricted: true,
          reason: hit.reason,
          riskLevel: hit.riskLevel,
          expiresAt: hit.expiresAt ? new Date(hit.expiresAt) : null,
          remainingTime: hit.remainingMs ?? undefined,
        }
      : { isRestricted: false };
  }
  return results as Record<FeatureType, RestrictionInfo>;
}

export async function getUserRestrictions(userId: number): Promise<UserRestrictions> {
  const list = await getActivePunishments(userId);
  const now = Date.now();
  const restrictions = list
    .filter((p) => p.type !== 'warn' && p.featureKey !== FEATURE_ALL)
    .map((p) => ({
      featureType: p.featureKey as FeatureType,
      reason: p.reason,
      riskLevel: p.riskLevel,
      restrictedAt: new Date(p.startedAt),
      expiresAt: p.expiresAt ? new Date(p.expiresAt) : null,
      remainingTime: p.remainingMs,
    }));
  void now;
  return { userId, restrictions };
}

export async function cleanExpiredRestrictions(userId?: number): Promise<number> {
  if (userId) {
    const list = await getActivePunishments(userId);
    return list.length;
  }
  return maintainExpiry();
}

export function formatRemainingTime(ms: number | null): string {
  if (ms === null) return '永久';
  const seconds = Math.floor(ms / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (days > 0) return `${days}天 ${hours % 24}小时`;
  if (hours > 0) return `${hours}小时 ${minutes % 60}分钟`;
  if (minutes > 0) return `${minutes}分钟`;
  return `${seconds}秒`;
}

export async function getRestrictionStats(): Promise<{
  total: number;
  active: number;
  byFeature: Record<string, number>;
  byRiskLevel: Record<string, number>;
}> {
  try {
    const { getDb } = await import('coze-coding-dev-sdk');
    const { toRows } = await import('@/lib/db/rows');
    const db = await getDb();
    const totalRows = toRows<{ count: string }>(
      await db.execute(`SELECT COUNT(*) as count FROM aegis_punishments`)
    );
    const activeRows = toRows<{ count: string }>(
      await db.execute(`
        SELECT COUNT(*) as count FROM aegis_punishments
        WHERE status = 'active' AND punishment_type IN ('restrict','ban')
          AND (expires_at IS NULL OR expires_at > NOW());
      `)
    );
    const byFeatureRows = toRows<{ feature_key: string; count: string }>(
      await db.execute(`
        SELECT feature_key, COUNT(*) as count FROM aegis_punishments
        WHERE status = 'active' AND punishment_type IN ('restrict','ban')
          AND (expires_at IS NULL OR expires_at > NOW())
        GROUP BY feature_key;
      `)
    );
    const byRiskRows = toRows<{ risk_level: string; count: string }>(
      await db.execute(`
        SELECT risk_level, COUNT(*) as count FROM aegis_punishments
        WHERE status = 'active' AND punishment_type IN ('restrict','ban')
          AND (expires_at IS NULL OR expires_at > NOW())
        GROUP BY risk_level;
      `)
    );
    const byFeature: Record<string, number> = {};
    for (const r of byFeatureRows) byFeature[r.feature_key] = Number(r.count);
    const byRiskLevel: Record<string, number> = {};
    for (const r of byRiskRows) byRiskLevel[r.risk_level] = Number(r.count);
    return {
      total: Number(totalRows[0]?.count ?? 0),
      active: Number(activeRows[0]?.count ?? 0),
      byFeature,
      byRiskLevel,
    };
  } catch (error) {
    console.error('[AEGIS] 获取限制统计失败:', error);
    return { total: 0, active: 0, byFeature: {}, byRiskLevel: {} };
  }
}

// ==================== v2 增强导出（新代码可用） ====================

export {
  createPunishment,
  revokePunishment,
  enforcePunishment,
  getActivePunishments,
  maintainExpiry,
  getAegisConfig,
  setAegisConfig,
  AEGIS_FEATURES as AEGIS_V2_FEATURES,
  FEATURE_ALL,
  type CreatePunishmentParams,
};
