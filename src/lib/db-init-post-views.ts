/**
 * 帖子已读记录数据库初始化
 */

import { getDb } from 'coze-coding-dev-sdk';

let tablesEnsured = false;

export async function ensurePostViewsTables() {
  if (tablesEnsured) return;
  
  try {
    const db = await getDb();
    
    // 创建帖子已读记录表
    await db.execute(`
      CREATE TABLE IF NOT EXISTS post_views (
        id SERIAL PRIMARY KEY,
        post_id INTEGER NOT NULL,
        user_id INTEGER NOT NULL,
        viewed_at TIMESTAMP NOT NULL DEFAULT NOW(),
        UNIQUE(post_id, user_id)
      )
    `);
    
    // 创建索引
    await db.execute(`
      CREATE INDEX IF NOT EXISTS idx_post_views_post 
      ON post_views(post_id)
    `);
    
    await db.execute(`
      CREATE INDEX IF NOT EXISTS idx_post_views_user 
      ON post_views(user_id)
    `);
    
    await db.execute(`
      CREATE INDEX IF NOT EXISTS idx_post_views_time 
      ON post_views(viewed_at)
    `);
    
    tablesEnsured = true;
    console.log('帖子已读记录表初始化完成');
  } catch (error) {
    console.error('初始化帖子已读记录表失败:', error);
    throw error;
  }
}
