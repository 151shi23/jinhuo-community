/**
 * 广告系统数据库初始化API
 * 创建广告相关的数据库表
 */

export const dynamic = 'force-dynamic';

import { getDb } from 'coze-coding-dev-sdk';
import { NextResponse } from 'next/server';

// 广告位定义（包含推荐比例和最大广告数量）
const AD_SLOTS = [
  { id: 'home_top', name: '首页顶部横幅', description: '首页顶部横幅广告位', type: 'banner', aspectRatio: '16:9', maxWidth: '1200px', maxAds: 3 },
  { id: 'categories_top', name: '分类页顶部', description: '分类/版块页面顶部横幅广告', type: 'banner', aspectRatio: '16:9', maxWidth: '1200px', maxAds: 2 },
  { id: 'categories_feed', name: '帖子列表信息流', description: '帖子列表中穿插的信息流广告', type: 'feed', aspectRatio: '4:3', maxWidth: '800px', maxAds: 5 },
  { id: 'post_detail_top', name: '帖子详情页顶部', description: '帖子详情页顶部横幅广告', type: 'banner', aspectRatio: '16:9', maxWidth: '800px', maxAds: 2 },
  { id: 'post_detail_bottom', name: '帖子详情页底部', description: '帖子详情页底部横幅广告', type: 'banner', aspectRatio: '16:9', maxWidth: '800px', maxAds: 2 },
  { id: 'channel_top', name: '频道页面顶部', description: '频道详情页顶部横幅广告', type: 'banner', aspectRatio: '16:9', maxWidth: '800px', maxAds: 2 },
  { id: 'channel_feed', name: '频道信息流', description: '频道帖子列表中穿插的信息流广告', type: 'feed', aspectRatio: '4:3', maxWidth: '800px', maxAds: 5 },
  { id: 'search_top', name: '搜索页面顶部', description: '搜索页面顶部横幅广告', type: 'banner', aspectRatio: '16:9', maxWidth: '1200px', maxAds: 2 },
  { id: 'profile_top', name: '个人主页顶部', description: '个人主页顶部横幅广告', type: 'banner', aspectRatio: '16:9', maxWidth: '800px', maxAds: 2 },
  { id: 'settings_top', name: '设置页顶部', description: '设置页面顶部横幅广告', type: 'banner', aspectRatio: '16:9', maxWidth: '800px', maxAds: 2 },
  { id: 'leaderboard_top', name: '排行榜顶部', description: '排行榜页面顶部横幅广告', type: 'banner', aspectRatio: '16:9', maxWidth: '800px', maxAds: 2 },
  { id: 'tasks_top', name: '任务中心顶部', description: '任务中心页面顶部横幅广告', type: 'banner', aspectRatio: '16:9', maxWidth: '800px', maxAds: 2 },
  { id: 'music_top', name: '音乐页顶部', description: '音乐页面顶部横幅广告', type: 'banner', aspectRatio: '16:9', maxWidth: '800px', maxAds: 2 },
  { id: 'store_top', name: '商店页顶部', description: '主题商店页面顶部横幅广告', type: 'banner', aspectRatio: '16:9', maxWidth: '800px', maxAds: 2 },
  { id: 'product_detail', name: '商品详情页', description: '商品/主题详情页横幅广告', type: 'banner', aspectRatio: '16:9', maxWidth: '800px', maxAds: 2 },
  { id: 'novel_tip_top', name: '小说打赏页顶部', description: '小说打赏页面顶部横幅广告', type: 'banner', aspectRatio: '16:9', maxWidth: '800px', maxAds: 2 },
  { id: 'sidebar_ad', name: '右侧栏广告', description: '桌面端右侧面板中的侧边栏广告', type: 'sidebar', aspectRatio: '4:3', maxWidth: '400px', maxAds: 3 },
];

export async function GET() {
  try {
    const db = await getDb();
    
    // 1. 创建广告位表
    await db.execute(`
      CREATE TABLE IF NOT EXISTS ad_slots (
        id VARCHAR(50) PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        description TEXT,
        type VARCHAR(20) NOT NULL DEFAULT 'banner',
        aspect_ratio VARCHAR(20) DEFAULT '16:9',
        max_width VARCHAR(20) DEFAULT '800px',
        max_ads INTEGER DEFAULT 3,
        is_active BOOLEAN DEFAULT true,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    // 1.1 添加新列（如果不存在）
    try {
      await db.execute(`ALTER TABLE ad_slots ADD COLUMN IF NOT EXISTS aspect_ratio VARCHAR(20) DEFAULT '16:9'`);
      await db.execute(`ALTER TABLE ad_slots ADD COLUMN IF NOT EXISTS max_width VARCHAR(20) DEFAULT '800px'`);
      await db.execute(`ALTER TABLE ad_slots ADD COLUMN IF NOT EXISTS max_ads INTEGER DEFAULT 3`);
    } catch (alterError) {
      // 忽略 ALTER 错误（列可能已存在）
      console.log('ALTER TABLE notice:', alterError);
    }
    
    // 2. 创建广告表
    await db.execute(`
      CREATE TABLE IF NOT EXISTS ads (
        id SERIAL PRIMARY KEY,
        slot_id VARCHAR(50) NOT NULL REFERENCES ad_slots(id) ON DELETE CASCADE,
        name VARCHAR(100) NOT NULL,
        description TEXT,
        type VARCHAR(20) NOT NULL DEFAULT 'image',
        media_url TEXT NOT NULL,
        link_url TEXT,
        weight INTEGER DEFAULT 1,
        is_active BOOLEAN DEFAULT true,
        start_time TIMESTAMP,
        end_time TIMESTAMP,
        creator_id INTEGER,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT valid_ad_type CHECK (type IN ('image', 'video'))
      )
    `);
    
    // 添加 creator_id 列（如果不存在）
    try {
      await db.execute(`ALTER TABLE ads ADD COLUMN IF NOT EXISTS creator_id INTEGER`);
    } catch (alterError) {
      console.log('ALTER TABLE ads notice:', alterError);
    }
    
    // 3. 创建广告统计表
    await db.execute(`
      CREATE TABLE IF NOT EXISTS ad_stats (
        id SERIAL PRIMARY KEY,
        ad_id INTEGER NOT NULL REFERENCES ads(id) ON DELETE CASCADE,
        date DATE NOT NULL,
        impressions INTEGER DEFAULT 0,
        clicks INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(ad_id, date)
      )
    `);
    
    // 4. 创建广告点击记录表
    await db.execute(`
      CREATE TABLE IF NOT EXISTS ad_clicks (
        id SERIAL PRIMARY KEY,
        ad_id INTEGER NOT NULL REFERENCES ads(id) ON DELETE CASCADE,
        user_id INTEGER,
        ip_address VARCHAR(50),
        user_agent TEXT,
        clicked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    // 5. 创建广告展示记录表
    await db.execute(`
      CREATE TABLE IF NOT EXISTS ad_impressions (
        id SERIAL PRIMARY KEY,
        ad_id INTEGER NOT NULL REFERENCES ads(id) ON DELETE CASCADE,
        user_id INTEGER,
        slot_id VARCHAR(50) NOT NULL,
        shown_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    // 6. 插入默认广告位
    for (const slot of AD_SLOTS) {
      await db.execute(`
        INSERT INTO ad_slots (id, name, description, type, aspect_ratio, max_width, max_ads)
        VALUES ('${slot.id}', '${slot.name}', '${slot.description}', '${slot.type}', '${slot.aspectRatio}', '${slot.maxWidth}', ${slot.maxAds})
        ON CONFLICT (id) DO UPDATE SET
          name = EXCLUDED.name,
          description = EXCLUDED.description,
          type = EXCLUDED.type,
          aspect_ratio = EXCLUDED.aspect_ratio,
          max_width = EXCLUDED.max_width,
          max_ads = EXCLUDED.max_ads,
          updated_at = CURRENT_TIMESTAMP
      `);
    }
    
    // 7. 创建索引
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_ads_slot_id ON ads(slot_id)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_ads_is_active ON ads(is_active)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_ad_stats_ad_id ON ad_stats(ad_id)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_ad_stats_date ON ad_stats(date)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_ad_clicks_ad_id ON ad_clicks(ad_id)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_ad_impressions_ad_id ON ad_impressions(ad_id)`);
    
    return NextResponse.json({
      success: true,
      message: '广告系统数据库初始化成功',
      slots: AD_SLOTS.length
    });
    
  } catch (error) {
    console.error('初始化广告数据库失败:', error);
    return NextResponse.json({
      success: false,
      error: '初始化广告数据库失败',
      details: error instanceof Error ? error.message : String(error)
    }, { status: 500 });
  }
}
