/**
 * 视频广告数据库初始化API
 * 创建视频广告相关的数据库表
 */

export const dynamic = 'force-dynamic';

import { getDb } from 'coze-coding-dev-sdk';
import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const db = await getDb();
    
    // 1. 创建视频广告设置表（全局配置）
    await db.execute(`
      CREATE TABLE IF NOT EXISTS video_ad_settings (
        id INTEGER PRIMARY KEY DEFAULT 1,
        play_mode VARCHAR(20) NOT NULL DEFAULT 'random',
        require_click_action BOOLEAN DEFAULT false,
        daily_view_limit INTEGER DEFAULT 10,
        cooldown_seconds INTEGER DEFAULT 30,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT valid_play_mode CHECK (play_mode IN ('random', 'weighted')),
        CONSTRAINT single_row CHECK (id = 1)
      )
    `);
    
    // 插入默认设置
    await db.execute(`
      INSERT INTO video_ad_settings (id, play_mode, require_click_action, daily_view_limit, cooldown_seconds)
      VALUES (1, 'random', false, 10, 30)
      ON CONFLICT (id) DO NOTHING
    `);
    
    // 2. 创建视频广告库表
    await db.execute(`
      CREATE TABLE IF NOT EXISTS video_ads (
        id SERIAL PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        description TEXT,
        video_url TEXT NOT NULL,
        thumbnail_url TEXT,
        duration INTEGER DEFAULT 0,
        weight INTEGER DEFAULT 1,
        reward_coins INTEGER DEFAULT 1,
        required_watch_time INTEGER DEFAULT 0,
        link_url TEXT,
        link_text VARCHAR(100),
        is_active BOOLEAN DEFAULT true,
        creator_id INTEGER,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    // 3. 创建视频观看记录表
    await db.execute(`
      CREATE TABLE IF NOT EXISTS video_ad_views (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL,
        video_ad_id INTEGER NOT NULL REFERENCES video_ads(id) ON DELETE CASCADE,
        watch_duration INTEGER DEFAULT 0,
        reward_given BOOLEAN DEFAULT false,
        reward_amount INTEGER DEFAULT 0,
        clicked_action BOOLEAN DEFAULT false,
        viewed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    
    // 4. 创建用户每日观看统计表
    await db.execute(`
      CREATE TABLE IF NOT EXISTS user_daily_video_views (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL,
        view_date DATE NOT NULL,
        view_count INTEGER DEFAULT 0,
        total_reward INTEGER DEFAULT 0,
        last_view_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, view_date)
      )
    `);
    
    // 5. 创建索引
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_video_ads_is_active ON video_ads(is_active)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_video_ad_views_user_id ON video_ad_views(user_id)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_video_ad_views_video_id ON video_ad_views(video_ad_id)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_user_daily_video_views_user_date ON user_daily_video_views(user_id, view_date)`);
    
    return NextResponse.json({
      success: true,
      message: '视频广告数据库初始化成功'
    });
    
  } catch (error) {
    console.error('初始化视频广告数据库失败:', error);
    return NextResponse.json({
      success: false,
      error: '初始化视频广告数据库失败',
      details: error instanceof Error ? error.message : String(error)
    }, { status: 500 });
  }
}
