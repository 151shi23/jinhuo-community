/**
 * AEGIS v2 内容审核中间件（薄适配层）
 *
 * 旧签名全兼容（posts / comments route 无需改动）：
 * - ensureContentLogTables()  → 保留 content_logs 建表（幂等）
 * - checkUserBlacklisted(userId) → v2 aegis_blacklist
 * - checkPostContent(title, content, userId, options?) → 本地分级检测 + 自动处罚
 * - checkCommentContent(content, userId, newsId?) → 同上
 * - updateUserRiskProfile(userId, field, delta) → v2 aegis_user_profiles
 *
 * 检测与处罚核心在 src/lib/aegis/moderation.ts（v2 引擎）。
 */

import { NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { toRows } from '@/lib/db/rows';
import { detectViolation, enforceAutoPunishment, type ViolationResult } from '@/lib/aegis/moderation';

const esc = (v: unknown) => String(v ?? '').replace(/'/g, "''");
const intSafe = (v: unknown, fallback = 0): number => {
  const n = parseInt(String(v ?? ''), 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
};

// ==================== 表初始化（幂等兼容层） ====================

let contentLogTablesReady = false;

/** 保留旧导出名：检测日志表（仅 content_logs/content_detections，v1 其余表已废弃） */
export async function ensureContentLogTables(): Promise<void> {
  if (contentLogTablesReady) return;
  const db = await getDb();
  await db.execute(`
    CREATE TABLE IF NOT EXISTS aegis_content_logs (
      id SERIAL PRIMARY KEY,
      user_id INTEGER,
      source VARCHAR(20) NOT NULL DEFAULT 'post',
      title TEXT,
      content_preview TEXT,
      risk_level VARCHAR(20) NOT NULL DEFAULT 'low',
      rule_code VARCHAR(60),
      matched_text TEXT,
      action VARCHAR(20) NOT NULL DEFAULT 'pass',
      created_at TIMESTAMP NOT NULL DEFAULT NOW()
    )
  `);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_aegis_content_logs_user ON aegis_content_logs (user_id, created_at)`);
  contentLogTablesReady = true;
}

// ==================== 黑名单检查（v2） ====================

export async function checkUserBlacklisted(
  userId: number,
): Promise<{ blocked: boolean; reason?: string; status?: NextResponse }> {
  try {
    const db = await getDb();
    const res = await db.execute(`
      SELECT reason FROM aegis_blacklist
      WHERE list_type = 'user' AND target_value = '${userId}'
        AND (expires_at IS NULL OR expires_at > NOW())
      LIMIT 1
    `);
    const row = toRows(res)[0] as { reason?: string } | undefined;
    if (row) {
      return {
        blocked: true,
        reason: row.reason || '账号已被列入黑名单',
        status: NextResponse.json(
          { error: `您的账号已被限制使用该功能：${row.reason || '违反社区规则'}` },
          { status: 403 },
        ),
      };
    }
    return { blocked: false };
  } catch (e) {
    console.error('[AEGIS] 黑名单检查失败（默认放行）:', e);
    return { blocked: false };
  }
}

// ==================== 检测 + 自动处罚核心 ====================

interface PostDetectionShape {
  passed: boolean;
  message: string;
  detection: {
    riskLevel: string;
    riskScore: number;
    detections: {
      aiGenerated: { detected: boolean; confidence: number; reasons: string[] };
      spam: { detected: boolean; reasons: string[] };
      violation: { detected: boolean; level: string; category: string; rule: string };
      sensitive: { detected: boolean; words: string[] };
    };
  };
  status?: NextResponse;
  shouldReview?: boolean;
}

const LEVEL_TO_RISK_SCORE: Record<string, number> = {
  mild: 25,
  moderate: 50,
  severe: 75,
  critical: 95,
};

/** 组装 v1 兼容的 detection 结构 */
function buildDetection(violation: ViolationResult, violatedCheck: boolean): PostDetectionShape['detection'] {
  return {
    riskLevel: violation.violated ? violation.level : 'low',
    riskScore: violation.violated ? LEVEL_TO_RISK_SCORE[violation.level] : 5,
    detections: {
      aiGenerated: { detected: false, confidence: 0, reasons: [] },
      spam: {
        detected: violation.violated && violation.level === 'mild' && violation.rule === 'ads_contact',
        reasons: violation.violated && violation.rule === 'ads_contact' ? ['疑似广告引流'] : [],
      },
      violation: {
        detected: violation.violated && violation.level !== 'mild',
        level: violation.level,
        category: violation.category,
        rule: violation.rule,
      },
      sensitive: { detected: violatedCheck, words: violatedCheck ? [violation.matched] : [] },
    },
  };
}

/** 统一执行：检测 → 自动处罚 → 日志 → 返回形状 */
async function runModeration(
  userId: number,
  text: string,
  title: string,
  source: 'post' | 'comment',
): Promise<{ violation: ViolationResult }> {
  const violation = detectViolation(`${title ? title + '\n' : ''}${text}`, 'user');
  const db = await getDb();

  // 检测日志（content_logs 保留，列结构对齐 v2 表：type/post_id/detection_result）
  try {
    await ensureContentLogTables();
    await db.execute(`
      INSERT INTO aegis_content_logs (type, user_id, post_id, title, content_preview, risk_level, detection_result, action, created_at)
      VALUES ('${source}', ${userId}, NULL, ${title ? `'${esc(title.slice(0, 120))}'` : 'NULL'},
        '${esc(text.slice(0, 200))}', '${violation.violated ? violation.level : 'low'}',
        ${violation.violated ? `'${esc(JSON.stringify(violation))}'` : 'NULL'},
        '${violation.violated ? 'punished' : 'pass'}', NOW())
    `);
  } catch (e) {
    console.error('[AEGIS] 检测日志写入失败:', e);
  }

  if (violation.violated) {
    try {
      await enforceAutoPunishment(userId, violation, source);
    } catch (e) {
      console.error('[AEGIS] 自动处罚执行失败:', e);
    }
  }
  return { violation };
}

/**
 * 帖子内容检测（旧签名兼容）
 * 返回结构与 v1 相同：detection.riskLevel / riskScore / detections.{aiGenerated,spam,violation,sensitive}
 */
export async function checkPostContent(
  title: string,
  content: string,
  userId: number,
  _options?: Record<string, unknown>,
): Promise<PostDetectionShape> {
  const { violation } = await runModeration(userId, content, title, 'post');
  const detection = buildDetection(violation, violation.violated);

  // severe / critical 直接拦截发帖；mild/moderate 放行内容但 AI 功能已受限
  if (violation.violated && (violation.level === 'severe' || violation.level === 'critical')) {
    return {
      passed: false,
      message:
        violation.level === 'critical'
          ? `内容包含严重违规信息（${violation.category}），账号已被封禁。`
          : `内容包含严重违规信息（${violation.category}），已限制发布功能 24 小时。`,
      detection,
    };
  }

  return {
    passed: true,
    message: '检测通过',
    detection,
    shouldReview: violation.violated && violation.level === 'mild',
  };
}

/**
 * 评论内容检测（旧签名兼容）
 */
export async function checkCommentContent(
  content: string,
  userId: number,
  _newsId?: number | string,
): Promise<PostDetectionShape> {
  const { violation } = await runModeration(userId, content, '', 'comment');
  const detection = buildDetection(violation, violation.violated);

  if (violation.violated && (violation.level === 'severe' || violation.level === 'critical')) {
    return {
      passed: false,
      message:
        violation.level === 'critical'
          ? `评论包含严重违规信息（${violation.category}），账号已被封禁。`
          : `评论包含严重违规信息（${violation.category}），已限制评论功能 24 小时。`,
      detection,
    };
  }
  return {
    passed: true,
    message: '检测通过',
    detection,
    shouldReview: violation.violated && violation.level === 'mild',
  };
}

// ==================== 风险档案（v2） ====================

/** v2 风险分更新（field: 'increase'|'decrease'） */
export async function updateUserRiskProfile(
  userId: number,
  field: string,
  delta: number,
): Promise<void> {
  try {
    const db = await getDb();
    const safe = intSafe(userId, 0);
    if (!safe) return;
    const sign = field === 'decrease' ? '-' : '+';
    await db.execute(`
      UPDATE aegis_user_profiles
      SET risk_score = LEAST(100, GREATEST(0, COALESCE(risk_score, 0) ${sign} ${Math.abs(intSafe(delta, 0))})), updated_at = NOW()
      WHERE user_id = ${safe}
    `);
    await db.execute(`
      INSERT INTO aegis_user_profiles (user_id, risk_score, updated_at)
      SELECT ${safe}, ${Math.abs(intSafe(delta, 0))}, NOW()
      WHERE NOT EXISTS (SELECT 1 FROM aegis_user_profiles WHERE user_id = ${safe})
    `);
  } catch (e) {
    console.error('[AEGIS] 风险分更新失败:', e);
  }
}
