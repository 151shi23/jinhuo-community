/**
 * 服务端唯一裁判（第 5 期反作弊核心）
 *
 * 校验维度（按执行顺序）：
 *   AC01 凭证有效性   session 存在 / 本人 / 本游戏 / 未过期          —— 硬拒（结构性安全）
 *   AC02 一次性使用   status='open' 才可结算，消费后重放一律拒绝       —— 硬拒（结构性安全）
 *   AC06 上报频次     60s≤3 次 / 每日≤200 次（沿用 B6 基线）           —— 硬拒
 *   AC03 分数增长速率 score / 会话已过去秒数 > maxScorePerSec         —— 弹性（影子=标记放行 / 硬=拒收）
 *   AC04 数据一致性   自报 durationSec 与会话时间线偏差 >30%+5s        —— 弹性
 *   AC05 物理常识     score>maxScorePerGame 或 duration>maxDurationSec —— 弹性
 *
 * 影子模式（shadow_mode=true，前两周默认）：弹性规则命中只写 game_anticheat_flags(action='mark')，照常收分；
 * 调试会话（session.is_debug=true）：全部弹性规则只记录不拒收，且不消费凭证（可反复上报）。
 * 命中原因始终通过 verdict.rules 返回给调用方，让响应能说清"为什么"。
 */
import { getDb } from 'coze-coding-dev-sdk';
import { toRows } from '@/lib/db/rows';
import { GamePhysics, isShadowMode } from './config';

export interface RefereeSession {
  id: number;
  session_token: string;
  game_id: number;
  user_id: number;
  seed: string;
  config: Record<string, unknown> | null;
  is_debug: boolean;
  status: string;
  report_count: number;
  last_report_score: number;
  started_at: string;
  expires_at: string;
  consumed_at: string | null;
}

export interface VerdictRule {
  code: string;
  severity: 'low' | 'medium' | 'high';
  message: string;
  evidence: Record<string, unknown>;
}

export interface RefereeVerdict {
  accepted: boolean; // 最终是否收分
  shadow: boolean;   // 当前是否影子模式
  rules: VerdictRule[]; // 本次命中的全部规则（含影子放行的），响应必须说清原因
  session: RefereeSession | null;
}

/** 按 token 加载会话（含本人/本游戏归属校验） */
export async function loadSession(db: Awaited<ReturnType<typeof getDb>>, token: string, gameId: number, userId: number): Promise<RefereeSession | null> {
  const safeToken = String(token).replace(/'/g, "''");
  const rows = toRows<RefereeSession>(
    await db.execute(`
      SELECT id, session_token, game_id, user_id, seed, config, is_debug, status,
             report_count, last_report_score, started_at, expires_at, consumed_at
      FROM game_sessions
      WHERE session_token = '${safeToken}' AND game_id = ${gameId} AND user_id = ${userId}
      LIMIT 1
    `)
  );
  return rows[0] || null;
}

/** 写违规标记（影子 action='mark' / 硬拒 action='block'），同时落一条 AEGIS 事件 */
async function writeFlag(
  db: Awaited<ReturnType<typeof getDb>>,
  session: RefereeSession,
  rule: VerdictRule,
  action: 'mark' | 'block'
): Promise<void> {
  const detail = JSON.stringify(rule.evidence).replace(/'/g, "''");
  await db.execute(`
    INSERT INTO game_anticheat_flags (user_id, game_id, session_id, rule_code, severity, action, detail)
    VALUES (${session.user_id}, ${session.game_id}, ${session.id},
            '${rule.code.replace(/'/g, "''")}', '${rule.severity}', '${action}', '${detail}'::jsonb)
  `);
  try {
    await db.execute(`
      INSERT INTO aegis_events (event_type, rule_code, user_id, risk_level, title, payload, disposition)
      VALUES ('game_anticheat', '${rule.code.replace(/'/g, "''")}', ${session.user_id}, '${rule.severity}',
              '游戏反作弊命中: ${rule.code.replace(/'/g, "''")}',
              '${detail}'::jsonb, '${action === 'block' ? 'blocked' : 'shadow_marked'}')
    `);
  } catch {
    // aegis_events 结构波动不应阻断主链路（flags 已落库）
  }
}

/**
 * AC01：凭证有效性（存在/本人/本游戏/未过期）——结构性安全，硬拒
 */
export function checkSessionValid(session: RefereeSession | null): VerdictRule | null {
  if (!session) {
    return { code: 'AC01_SESSION_INVALID', severity: 'high', message: '游玩会话无效（不存在或不属于当前用户/游戏）', evidence: {} };
  }
  const expiresMs = Date.parse(session.expires_at.replace(' ', 'T') + 'Z');
  if (Number.isFinite(expiresMs) && expiresMs < Date.now()) {
    return { code: 'AC01_SESSION_INVALID', severity: 'high', message: '游玩会话已过期，请重新开始游戏', evidence: { expires_at: session.expires_at } };
  }
  return null;
}

/**
 * AC02：一次性使用（调试会话豁免——开发需要反复上报）
 */
export async function checkOneShot(db: Awaited<ReturnType<typeof getDb>>, session: RefereeSession): Promise<VerdictRule | null> {
  if (session.is_debug) return null;
  if (String(session.status) !== 'open') {
    return {
      code: 'AC02_SESSION_CONSUMED',
      severity: 'high',
      message: '本局成绩已经提交过，游玩凭证不可重复使用（疑似重放）',
      evidence: { status: session.status, report_count: Number(session.report_count || 0), consumed_at: session.consumed_at ?? null },
    };
  }
  return null;
}

/**
 * AC03/AC04/AC05：弹性规则（影子模式/调试会话只标记放行）
 * - AC03 速率：score / elapsed 秒 > maxScorePerSec（elapsed 下限钳 5 秒，避免开局秒报除零）
 * - AC04 一致性：|durationSec - elapsed| > max(elapsed*0.3, 5s) → 时长造假嫌疑
 * - AC05 物理常识：score > maxScorePerGame 或 duration > maxDurationSec
 */
export async function checkElastic(
  db: Awaited<ReturnType<typeof getDb>>,
  session: RefereeSession,
  score: number,
  durationSec: number,
  physics: GamePhysics
): Promise<VerdictRule[]> {
  const rules: VerdictRule[] = [];
  const startedMs = Date.parse(session.started_at.replace(' ', 'T') + 'Z');
  const elapsedSec = Number.isFinite(startedMs) ? Math.max(Math.floor((Date.now() - startedMs) / 1000), 0) : 0;
  const rateBase = Math.max(elapsedSec, 5);

  if (score / rateBase > physics.maxScorePerSec) {
    rules.push({
      code: 'AC03_SCORE_RATE',
      severity: 'medium',
      message: `分数增长速率超出物理常识（${score} 分 / ${rateBase}s > ${physics.maxScorePerSec}/s）`,
      evidence: { score, elapsedSec, rateBase, maxScorePerSec: physics.maxScorePerSec, scorePerSec: Math.round((score / rateBase) * 100) / 100 },
    });
  }

  const tolerance = Math.max(Math.ceil(elapsedSec * 0.3), 5);
  // durationSec<=0：游戏未自报时长（旧桥协议兼容），无法校验一致性则跳过 AC04
  if (durationSec > 0 && elapsedSec >= 15 && Math.abs(durationSec - elapsedSec) > tolerance) {
    rules.push({
      code: 'AC04_DURATION_MISMATCH',
      severity: 'medium',
      message: `自报时长与会话时间线不一致（自报 ${durationSec}s / 服务端观测 ${elapsedSec}s / 容差 ${tolerance}s）`,
      evidence: { durationSec, elapsedSec, tolerance },
    });
  }

  if (score > physics.maxScorePerGame) {
    rules.push({
      code: 'AC05_PHYSICS_VIOLATION',
      severity: 'high',
      message: `单局分数超过理论上限（${score} > ${physics.maxScorePerGame}）`,
      evidence: { score, maxScorePerGame: physics.maxScorePerGame },
    });
  }
  if (durationSec > physics.maxDurationSec) {
    rules.push({
      code: 'AC05_PHYSICS_VIOLATION',
      severity: 'medium',
      message: `单局时长超过上限（${durationSec}s > ${physics.maxDurationSec}s）`,
      evidence: { durationSec, maxDurationSec: physics.maxDurationSec },
    });
  }

  // 落标记：影子=mark；调试会话也只 mark 不拒
  if (rules.length > 0) {
    const shadow = await isShadowMode();
    const action: 'mark' | 'block' = shadow || session.is_debug ? 'mark' : 'block';
    for (const rule of rules) {
      await writeFlag(db, session, rule, action);
    }
  }
  return rules;
}

/**
 * AC06：上报频次（60s≤3 同游戏 / 每日≤200 全游戏）——结构性安全，硬拒
 */
export async function checkReportRate(
  db: Awaited<ReturnType<typeof getDb>>,
  userId: number,
  gameId: number
): Promise<VerdictRule | null> {
  const recent = toRows<{ cnt: number }>(
    await db.execute(`
      SELECT COUNT(*)::int AS cnt FROM game_scores
      WHERE game_id = ${gameId} AND user_id = ${userId}
        AND created_at > NOW() - INTERVAL '60 seconds'
    `)
  );
  if (Number(recent[0]?.cnt || 0) >= 3) {
    return { code: 'AC06_RATE_LIMIT', severity: 'medium', message: '成绩上报太频繁（60 秒内最多 3 次）', evidence: { windowSec: 60, max: 3 } };
  }
  const daily = toRows<{ cnt: number }>(
    await db.execute(`
      SELECT COUNT(*)::int AS cnt FROM game_scores
      WHERE user_id = ${userId} AND created_at >= date_trunc('day', NOW())
    `)
  );
  if (Number(daily[0]?.cnt || 0) >= 200) {
    return { code: 'AC06_DAILY_LIMIT', severity: 'medium', message: '今日成绩上报次数已达上限（200 次/天）', evidence: { dailyMax: 200 } };
  }
  return null;
}

/**
 * 消费会话（一次性结算）：status open→consumed 并记录最终分；调试会话不消费（report_count 累计）
 */
export async function consumeSession(db: Awaited<ReturnType<typeof getDb>>, session: RefereeSession, finalScore: number): Promise<void> {
  const safeScore = Math.floor(Number(finalScore) || 0);
  if (session.is_debug) {
    await db.execute(`UPDATE game_sessions SET report_count = report_count + 1, last_report_score = ${safeScore} WHERE id = ${session.id}`);
    return;
  }
  await db.execute(`
    UPDATE game_sessions
    SET status = 'consumed', consumed_at = NOW(), report_count = report_count + 1, last_report_score = ${safeScore}
    WHERE id = ${session.id}
  `);
}
