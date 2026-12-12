/**
 * 广告系统独立表初始化
 *
 * 广告位默认数据来自 src/lib/ads/slots.ts 注册表（单一事实来源），
 * 新增注册表条目会自动同步进 ad_slots 表（ON CONFLICT DO NOTHING，不覆盖管理员修改）。
 */
import { getDb } from '@/lib/db';
import { AD_SLOTS } from '@/lib/ads/slots';
import { Validator } from '@/lib/security';

let initialized = false;

export async function ensureAdsTables() {
  if (initialized) return;
  try {
    const db = await getDb();

    // 广告位表
    await db.execute(`
      CREATE TABLE IF NOT EXISTS ad_slots (
        id VARCHAR(50) PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        description TEXT,
        type VARCHAR(20) DEFAULT 'image',
        aspect_ratio VARCHAR(20),
        max_width VARCHAR(20) DEFAULT '800px',
        max_ads INT DEFAULT 3,
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 广告表
    await db.execute(`
      CREATE TABLE IF NOT EXISTS ads (
        id SERIAL PRIMARY KEY,
        slot_id VARCHAR(50),
        name VARCHAR(200) NOT NULL,
        description TEXT,
        type VARCHAR(20) DEFAULT 'image',
        media_url TEXT,
        link_url TEXT,
        weight INT DEFAULT 1,
        is_active BOOLEAN DEFAULT true,
        start_time TIMESTAMP,
        end_time TIMESTAMP,
        creator_id INT,
        media_key VARCHAR(200),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 补齐可能缺失的列（历史库兼容）
    const adsColumns = [
      { name: 'media_key', type: 'VARCHAR(200)' },
      { name: 'creator_id', type: 'INT' },
      { name: 'cta_text', type: 'VARCHAR(50)' },
      { name: 'position', type: "VARCHAR(20) DEFAULT 'top'" },
      { name: 'max_show_per_day', type: 'INT DEFAULT 0' },
    ];
    for (const col of adsColumns) {
      try {
        await db.execute(`ALTER TABLE ads ADD COLUMN IF NOT EXISTS ${col.name} ${col.type}`);
      } catch { /* 列已存在 */ }
    }
    const slotColumns = [
      { name: 'placement', type: 'VARCHAR(20)' },
      { name: 'device', type: 'VARCHAR(20)' },
      { name: 'page', type: 'VARCHAR(100)' },
    ];
    for (const col of slotColumns) {
      try {
        await db.execute(`ALTER TABLE ad_slots ADD COLUMN IF NOT EXISTS ${col.name} ${col.type}`);
      } catch { /* 列已存在 */ }
    }

    // 约束迁移：允许新增广告类型（card/float/popup）
    try {
      await db.execute("ALTER TABLE ads DROP CONSTRAINT IF EXISTS valid_ad_type");
      await db.execute("ALTER TABLE ads ADD CONSTRAINT valid_ad_type CHECK (type IN ('image','video','text','card','float','popup'))");
    } catch (e) {
      console.warn('[Ads] 约束迁移失败（可能已存在）:', e);
    }

    // 统计表（按天聚合，保留历史数据）
    await db.execute(`
      CREATE TABLE IF NOT EXISTS ad_stats (
        id SERIAL PRIMARY KEY,
        ad_id INT NOT NULL,
        stat_date DATE NOT NULL,
        impressions INT DEFAULT 0,
        clicks INT DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(ad_id, stat_date)
      )
    `);

    // 展示记录表（轮播算法依赖：记录每个广告位最近展示的广告）
    await db.execute(`
      CREATE TABLE IF NOT EXISTS ad_impressions (
        id SERIAL PRIMARY KEY,
        ad_id INT NOT NULL,
        slot_id VARCHAR(50),
        shown_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 按注册表同步默认广告位（不覆盖管理员已有的修改）
    for (const slot of AD_SLOTS) {
      const id = Validator.sqlString(slot.id);
      const name = Validator.sqlString(slot.name);
      const desc = Validator.sqlString(slot.description);
      const page = Validator.sqlString(slot.page);
      const placement = Validator.sqlString(slot.placement);
      const device = Validator.sqlString(slot.device);
      const maxAds = Validator.sqlNumber(slot.maxAds) ?? 3;
      const aspect = Validator.sqlString(slot.aspectRatio);
      await db.execute(`
        INSERT INTO ad_slots (id, name, description, type, aspect_ratio, max_ads, page, placement, device)
        VALUES (${id}, ${name}, ${desc}, '${slot.placement === 'feed' ? 'feed' : 'banner'}', ${aspect}, ${maxAds}, ${page}, ${placement}, ${device})
        ON CONFLICT (id) DO NOTHING
      `);
    }

    // 为缺失元数据的旧广告位回填注册表信息（不改管理员名称/描述）
    for (const slot of AD_SLOTS) {
      const sid = Validator.sqlString(slot.id);
      const page = Validator.sqlString(slot.page);
      const placement = Validator.sqlString(slot.placement);
      const device = Validator.sqlString(slot.device);
      await db.execute(`
        UPDATE ad_slots SET page = ${page}, placement = ${placement}, device = ${device}
        WHERE id = ${sid} AND (page IS NULL OR placement IS NULL OR device IS NULL)
      `);
    }

    initialized = true;
    console.info('[Ads] 广告表初始化完成');
  } catch (error) {
    console.error('[Ads] 表初始化失败:', error);
    // 不抛出错误，让后续请求重试
    initialized = false;
  }
}

let videoAdsInitialized = false;

export async function ensureVideoAdsTables() {
  if (videoAdsInitialized) return;
  try {
    const db = await getDb();

    // 安全创建 video_ads 表
    await db.execute(`
      CREATE TABLE IF NOT EXISTS video_ads (
        id SERIAL PRIMARY KEY,
        name VARCHAR(200) NOT NULL,
        description TEXT,
        video_url TEXT NOT NULL,
        thumbnail_url TEXT,
        duration INT DEFAULT 30,
        weight INT DEFAULT 1,
        reward_coins INT DEFAULT 10,
        required_watch_time INT DEFAULT 15,
        link_url TEXT,
        link_text VARCHAR(100),
        is_active BOOLEAN DEFAULT true,
        creator_id INT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 安全创建 video_ad_views 表
    await db.execute(`
      CREATE TABLE IF NOT EXISTS video_ad_views (
        id SERIAL PRIMARY KEY,
        video_ad_id INT NOT NULL,
        user_id INT NOT NULL,
        watch_duration INT DEFAULT 0,
        reward_given BOOLEAN DEFAULT false,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (video_ad_id) REFERENCES video_ads(id) ON DELETE CASCADE
      )
    `);

    videoAdsInitialized = true;
    console.info('[VideoAds] 视频广告表初始化完成');
  } catch (error) {
    console.error('[VideoAds] 表初始化失败:', error);
    videoAdsInitialized = false;
  }
}
