import { getDb } from 'coze-coding-dev-sdk';
import { migrateFortuneCardsTables } from './migrate-fortune-cards-tables';

// 创建集福卡活动相关的表
export async function ensureFortuneCardsTables() {
  const db = await getDb();

  console.log('[集福卡] 开始检查并创建数据库表...');

  try {
    // 1. 用户卡牌收集表
    await db.execute(`
      CREATE TABLE IF NOT EXISTS fortune_card_collection (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL,
        card_type VARCHAR(50) NOT NULL,
        quantity INTEGER NOT NULL DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, card_type)
      )
    `);
    console.log('[集福卡] fortune_card_collection 表已就绪');
  } catch (error) {
    console.error('[集福卡] 创建 fortune_card_collection 表失败:', error);
    throw new Error(`创建 fortune_card_collection 表失败: ${error}`);
  }

  try {
    // 2. 卡牌兑换记录表
    await db.execute(`
      CREATE TABLE IF NOT EXISTS fortune_card_redemption (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL,
        collection_name VARCHAR(50) NOT NULL,
        reward_type VARCHAR(20) NOT NULL,
        contribution_points INTEGER DEFAULT 0,
        fire_coins INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('[集福卡] fortune_card_redemption 表已就绪');
  } catch (error) {
    console.error('[集福卡] 创建 fortune_card_redemption 表失败:', error);
    throw new Error(`创建 fortune_card_redemption 表失败: ${error}`);
  }

  try {
    // 3. 每日领取记录表（修改为支持每日多次领取）
    await db.execute(`
      CREATE TABLE IF NOT EXISTS fortune_card_daily_claim (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL,
        claim_date DATE NOT NULL,
        claim_time TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
        card_type VARCHAR(50) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    console.log('[集福卡] fortune_card_daily_claim 表已就绪');
  } catch (error) {
    console.error('[集福卡] 创建 fortune_card_daily_claim 表失败:', error);
    throw new Error(`创建 fortune_card_daily_claim 表失败: ${error}`);
  }

  // 4. 创建索引
  try {
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_fortune_card_user ON fortune_card_collection(user_id)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_fortune_redemption_user ON fortune_card_redemption(user_id)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_fortune_claim_user_date ON fortune_card_daily_claim(user_id, claim_date)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_fortune_claim_time ON fortune_card_daily_claim(claim_time)`);
    console.log('[集福卡] 所有索引已就绪');
  } catch (error) {
    console.error('[集福卡] 创建索引失败:', error);
    // 索引创建失败不应该阻止程序运行，只记录日志
  }

  // 5. 执行迁移，确保表结构是最新的
  await migrateFortuneCardsTables();

  console.log('[集福卡] 所有数据库表检查完成');
}
