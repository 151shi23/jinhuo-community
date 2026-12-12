/**
 * 在线用户追踪数据库初始化
 */

import { getDb } from 'coze-coding-dev-sdk';

let tablesEnsured = false;

export async function ensureOnlineUsersTables() {
  if (tablesEnsured) return;
  
  try {
    const db = await getDb();
    
    // 创建在线用户心跳表
    await db.execute(`
      CREATE TABLE IF NOT EXISTS online_users (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL,
        last_heartbeat TIMESTAMP NOT NULL DEFAULT NOW(),
        user_agent TEXT,
        ip_address TEXT,
        created_at TIMESTAMP DEFAULT NOW(),
        UNIQUE(user_id)
      )
    `);
    
    // 创建索引
    await db.execute(`
      CREATE INDEX IF NOT EXISTS idx_online_users_heartbeat 
      ON online_users(last_heartbeat)
    `);
    
    await db.execute(`
      CREATE INDEX IF NOT EXISTS idx_online_users_user 
      ON online_users(user_id)
    `);
    
    tablesEnsured = true;
    console.log('在线用户表初始化完成');
  } catch (error) {
    console.error('初始化在线用户表失败:', error);
    throw error;
  }
}
