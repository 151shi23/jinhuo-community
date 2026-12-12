/**
 * 音乐播放器数据库表结构
 */

import { getDb } from 'coze-coding-dev-sdk';

/**
 * 确保音乐相关表存在
 */
export async function ensureMusicTables(): Promise<void> {
  const db = await getDb();

  // 音乐表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS music_tracks (
      id SERIAL PRIMARY KEY,
      title VARCHAR(255) NOT NULL,
      artist VARCHAR(255),
      duration INTEGER DEFAULT 0,
      file_key VARCHAR(500) NOT NULL,
      file_size INTEGER DEFAULT 0,
      uploader_id INTEGER NOT NULL,
      uploader_name VARCHAR(255),
      play_count INTEGER DEFAULT 0,
      is_active BOOLEAN DEFAULT TRUE,
      created_at TIMESTAMP DEFAULT NOW(),
      updated_at TIMESTAMP DEFAULT NOW()
    )
  `);

  // 音乐收藏表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS music_favorites (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL,
      track_id INTEGER NOT NULL,
      created_at TIMESTAMP DEFAULT NOW(),
      UNIQUE(user_id, track_id)
    )
  `);

  // 用户免责声明同意记录表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS music_disclaimer_agreements (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL UNIQUE,
      agreed_at TIMESTAMP DEFAULT NOW()
    )
  `);

  // 全局播放状态表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS music_global_state (
      id INTEGER PRIMARY KEY DEFAULT 1,
      current_track_id INTEGER,
      is_playing BOOLEAN DEFAULT FALSE,
      started_at TIMESTAMP,
      updated_at TIMESTAMP DEFAULT NOW(),
      CONSTRAINT single_row CHECK (id = 1)
    )
  `);

  // 初始化全局状态
  await db.execute(`
    INSERT INTO music_global_state (id, is_playing)
    VALUES (1, FALSE)
    ON CONFLICT (id) DO NOTHING
  `);

  // 创建索引
  try {
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_music_tracks_uploader ON music_tracks(uploader_id)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_music_tracks_active ON music_tracks(is_active)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_music_favorites_user ON music_favorites(user_id)`);
    await db.execute(`CREATE INDEX IF NOT EXISTS idx_music_favorites_track ON music_favorites(track_id)`);
  } catch (e) {
    // 索引可能已存在
  }
}
