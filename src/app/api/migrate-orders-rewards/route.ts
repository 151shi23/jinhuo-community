export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';

export async function GET() {
  try {
    const db = await getDb();
    let messages = [];

    // 创建订单表
    const checkOrders = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'orders'
    `);

    if (checkOrders.rows.length === 0) {
      await db.execute(`
        CREATE TABLE orders (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL,
          product_id INTEGER NOT NULL,
          product_name VARCHAR(255) NOT NULL,
          product_price DECIMAL(10,2) NOT NULL,
          points_used INTEGER NOT NULL,
          status VARCHAR(20) NOT NULL DEFAULT 'pending',
          remark TEXT,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          processed_at TIMESTAMP
        )
      `);
      await db.execute(`CREATE INDEX idx_orders_user_id ON orders(user_id)`);
      await db.execute(`CREATE INDEX idx_orders_status ON orders(status)`);
      messages.push('订单表创建成功');
    } else {
      // 检查processed_at字段是否存在
      const checkProcessedAt = await db.execute(`
        SELECT column_name FROM information_schema.columns
        WHERE table_name = 'orders' AND column_name = 'processed_at'
      `);
      if (checkProcessedAt.rows.length === 0) {
        await db.execute(`ALTER TABLE orders ADD COLUMN processed_at TIMESTAMP`);
        messages.push('订单表添加processed_at字段');
      } else {
        messages.push('订单表已存在');
      }
    }

    // 创建奖励表
    const checkRewards = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'rewards'
    `);

    if (checkRewards.rows.length === 0) {
      await db.execute(`
        CREATE TABLE rewards (
          id SERIAL PRIMARY KEY,
          period_type VARCHAR(20) NOT NULL,
          period_start TIMESTAMP NOT NULL,
          period_end TIMESTAMP NOT NULL,
          rank INTEGER NOT NULL,
          reward_type VARCHAR(20) NOT NULL,
          reward_value TEXT NOT NULL,
          is_active BOOLEAN DEFAULT TRUE,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await db.execute(`CREATE INDEX idx_rewards_period_type ON rewards(period_type)`);
      messages.push('奖励表创建成功');
    } else {
      messages.push('奖励表已存在');
    }

    // 创建奖励历史表
    const checkRewardHistories = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'reward_histories'
    `);

    if (checkRewardHistories.rows.length === 0) {
      await db.execute(`
        CREATE TABLE reward_histories (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL,
          reward_id INTEGER NOT NULL,
          period_type VARCHAR(20) NOT NULL,
          period_start TIMESTAMP NOT NULL,
          period_end TIMESTAMP NOT NULL,
          rank INTEGER NOT NULL,
          reward_type VARCHAR(20) NOT NULL,
          reward_value TEXT NOT NULL,
          points_awarded INTEGER DEFAULT 0,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await db.execute(`CREATE INDEX idx_reward_histories_user_id ON reward_histories(user_id)`);
      await db.execute(`CREATE INDEX idx_reward_histories_period_type ON reward_histories(period_type)`);
      messages.push('奖励历史表创建成功');
    } else {
      messages.push('奖励历史表已存在');
    }

    // 创建贡献点历史表
    const checkPointHistories = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'point_histories'
    `);

    if (checkPointHistories.rows.length === 0) {
      await db.execute(`
        CREATE TABLE point_histories (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL,
          points INTEGER NOT NULL,
          type VARCHAR(20) NOT NULL,
          reason TEXT,
          created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
      `);
      await db.execute(`CREATE INDEX idx_point_histories_user_id ON point_histories(user_id)`);
      await db.execute(`CREATE INDEX idx_point_histories_type ON point_histories(type)`);
      await db.execute(`CREATE INDEX idx_point_histories_created_at ON point_histories(created_at)`);
      messages.push('贡献点历史表创建成功');
    } else {
      messages.push('贡献点历史表已存在');
    }

    return NextResponse.json({ message: '数据库迁移完成', details: messages }, { status: 200 });
  } catch (error) {
    console.error('数据库迁移失败:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      { error: '数据库迁移失败', details: errorMessage },
      { status: 500 }
    );
  }
}
