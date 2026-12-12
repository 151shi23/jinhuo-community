import { getDb } from 'coze-coding-dev-sdk';

// 迁移集福卡表结构，添加缺失的字段
export async function migrateFortuneCardsTables() {
  const db = await getDb();

  console.log('[集福卡迁移] 开始检查并迁移数据库表结构...');

  // 检查表是否存在
  const tableExistsResult = await db.execute(`
    SELECT table_name
    FROM information_schema.tables
    WHERE table_name = 'fortune_card_daily_claim'
  `);

  const tableExists = tableExistsResult.rows.length > 0;

  if (!tableExists) {
    console.log('[集福卡迁移] fortune_card_daily_claim 表不存在，跳过迁移');
    return;
  }

  console.log('[集福卡迁移] fortune_card_daily_claim 表存在，开始迁移...');

  try {
    // 检查并删除旧的 UNIQUE 约束
    const checkConstraintResult = await db.execute(`
      SELECT constraint_name
      FROM information_schema.table_constraints
      WHERE table_name = 'fortune_card_daily_claim'
      AND constraint_type = 'UNIQUE'
      AND constraint_name ILIKE '%user_id%claim_date%'
    `);

    if (checkConstraintResult.rows.length > 0) {
      const constraintName = checkConstraintResult.rows[0].constraint_name;
      console.log(`[集福卡迁移] 删除旧的 UNIQUE 约束: ${constraintName}`);
      await db.execute(`
        ALTER TABLE fortune_card_daily_claim
        DROP CONSTRAINT IF EXISTS ${constraintName}
      `);
      console.log('[集福卡迁移] UNIQUE 约束已删除');
    } else {
      console.log('[集福卡迁移] 无需删除 UNIQUE 约束');
    }
  } catch (error) {
    console.error('[集福卡迁移] 删除 UNIQUE 约束失败:', error);
    // 如果约束已删除或不存在，忽略错误
    if (error instanceof Error && !error.message.includes('does not exist')) {
      console.warn('[集福卡迁移] 删除 UNIQUE 约束失败，继续执行');
    }
  }

  try {
    // 检查 claim_time 字段是否存在
    const checkColumnResult = await db.execute(`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_name = 'fortune_card_daily_claim'
      AND column_name ILIKE 'claim_time'
    `);

    if (checkColumnResult.rows.length === 0) {
      console.log('[集福卡迁移] 添加 claim_time 字段到 fortune_card_daily_claim 表');
      await db.execute(`
        ALTER TABLE fortune_card_daily_claim
        ADD COLUMN IF NOT EXISTS claim_time TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
      `);
      console.log('[集福卡迁移] claim_time 字段已添加');
    } else {
      console.log('[集福卡迁移] claim_time 字段已存在');
    }
  } catch (error) {
    console.error('[集福卡迁移] 添加 claim_time 字段失败:', error);
    // 如果是字段已存在的错误，忽略
    if (error instanceof Error && !error.message.includes('already exists')) {
      throw error;
    }
  }

  // 检查并更新索引
  try {
    // 删除旧索引（如果存在）
    await db.execute(`DROP INDEX IF EXISTS idx_fortune_claim_user`);
    await db.execute(`DROP INDEX IF EXISTS idx_fortune_claim_date`);

    // 创建新索引
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_fortune_claim_user_date ON fortune_card_daily_claim(user_id, claim_date)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_fortune_claim_time ON fortune_card_daily_claim(claim_time)`);
    console.log('[集福卡迁移] 索引已更新');
  } catch (error) {
    console.error('[集福卡迁移] 更新索引失败:', error);
    // 索引更新失败不应该阻止程序运行
  }

  console.log('[集福卡迁移] 数据库表结构迁移完成');
}
