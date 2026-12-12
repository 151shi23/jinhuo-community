/**
 * 游戏模块风控辅助（F3/D6 共用）
 * - addGameRiskScore：恶意行为累计 AEGIS 风险分 + 记风控事件
 * - 白名单：game_risk_exempt 表（测试账号豁免，防止 e2e 双号同设备被风控误伤干扰测试）
 */
import { getDb } from 'coze-coding-dev-sdk';
import { toRows } from '@/lib/db/rows';

type Db = Awaited<ReturnType<typeof getDb>>;

/** 白名单表（幂等创建） */
export async function ensureRiskExemptTable(db: Db) {
  try {
    await db.execute(`
      CREATE TABLE IF NOT EXISTS game_risk_exempt (
        user_id INTEGER PRIMARY KEY,
        email VARCHAR(160) NOT NULL DEFAULT '',
        reason VARCHAR(200) NOT NULL DEFAULT '',
        created_at TIMESTAMP NOT NULL DEFAULT NOW()
      )
    `);
  } catch (e) {
    if (!String(e).includes('already exists')) console.error('[Games] game_risk_exempt 建表失败:', e);
  }
}

export async function isRiskExempt(db: Db, userId: number): Promise<boolean> {
  try {
    const rows = toRows(await db.execute(`SELECT 1 FROM game_risk_exempt WHERE user_id = ${userId} LIMIT 1`));
    return rows.length > 0;
  } catch {
    return false;
  }
}

/** B3/F3：恶意嫌疑 → 累计 AEGIS 风险分（白名单豁免）+ 记风控事件 */
export async function addGameRiskScore(db: Db, userId: number, points: number, reason: string) {
  try {
    await ensureRiskExemptTable(db);
    if (await isRiskExempt(db, userId)) {
      await db.execute(`
        INSERT INTO aegis_events (event_type, rule_code, user_id, risk_level, title, payload, disposition, created_at)
        VALUES ('game_score_out_of_range', 'game_score_range', ${userId}, 'low',
                '游戏分数越界（白名单豁免，未计分）', '{"exempt":true}', 'exempt_logged', NOW())
      `);
      return;
    }
    await db.execute(`
      INSERT INTO aegis_user_profiles (user_id, risk_score, updated_at)
      VALUES (${userId}, ${points}, NOW())
      ON CONFLICT (user_id) DO UPDATE SET risk_score = aegis_user_profiles.risk_score + ${points}, updated_at = NOW()
    `);
    const safeTitle = `游戏分数越界：${reason}`.replace(/'/g, "''").slice(0, 180);
    const safePayload = JSON.stringify({ source: 'game_scores_api', detail: reason.slice(0, 120) }).replace(/'/g, "''");
    await db.execute(`
      INSERT INTO aegis_events (event_type, rule_code, user_id, risk_level, title, payload, disposition, created_at)
      VALUES ('game_score_out_of_range', 'game_score_range', ${userId}, 'medium', '${safeTitle}', '${safePayload}', 'logged', NOW())
    `);
  } catch (e) {
    // 风险分写入失败不阻断主流程
    console.error('[Games] 风险分记录失败:', e);
  }
}
