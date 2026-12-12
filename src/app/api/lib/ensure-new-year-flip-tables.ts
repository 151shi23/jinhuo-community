import { getDb } from 'coze-coding-dev-sdk';

// 创建新春翻牌活动相关的表
export async function ensureNewYearFlipTables() {
  const db = await getDb();

  console.log('[新春翻牌] 开始检查并创建数据库表...');

  try {
    // 1. 翻牌记录表
    await db.execute(`
      CREATE TABLE IF NOT EXISTS new_year_flip_records (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL,
        cost INTEGER NOT NULL,
        reward_type VARCHAR(50) NOT NULL,
        reward_value NUMERIC NOT NULL DEFAULT 0,
        reward_name VARCHAR(100),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('[新春翻牌] new_year_flip_records 表已就绪');
  } catch (error) {
    console.error('[新春翻牌] 创建 new_year_flip_records 表失败:', error);
    throw new Error(`创建 new_year_flip_records 表失败: ${error}`);
  }

  try {
    // 2. 现金中奖记录表
    await db.execute(`
      CREATE TABLE IF NOT EXISTS new_year_cash_winners (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL,
        user_email VARCHAR(255) NOT NULL,
        amount NUMERIC(10, 2) NOT NULL,
        win_id VARCHAR(36) NOT NULL UNIQUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('[新春翻牌] new_year_cash_winners 表已就绪');
  } catch (error) {
    console.error('[新春翻牌] 创建 new_year_cash_winners 表失败:', error);
    throw new Error(`创建 new_year_cash_winners 表失败: ${error}`);
  }

  try {
    // 3. 主题获奖记录表
    await db.execute(`
      CREATE TABLE IF NOT EXISTS new_year_theme_winners (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL UNIQUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('[新春翻牌] new_year_theme_winners 表已就绪');
  } catch (error) {
    console.error('[新春翻牌] 创建 new_year_theme_winners 表失败:', error);
    throw new Error(`创建 new_year_theme_winners 表失败: ${error}`);
  }

  // 4. 创建索引
  try {
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_flip_user ON new_year_flip_records(user_id)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_cash_user ON new_year_cash_winners(user_id)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_flip_created ON new_year_flip_records(created_at)`);
    console.log('[新春翻牌] 所有索引已就绪');
  } catch (error) {
    console.error('[新春翻牌] 创建索引失败:', error);
  }

  console.log('[新春翻牌] 所有数据库表检查完成');
}
