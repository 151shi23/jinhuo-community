import { NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import bcrypt from 'bcryptjs';

export async function POST() {
  try {
    const db = await getDb();

    // 删除所有表（按照外键依赖顺序）
    const tables = [
      'reward_histories',
      'rewards',
      'point_histories',
      'orders',
      'announcements',
      'products',
      'verification_codes',
      'users'
    ];

    for (const table of tables) {
      try {
        await db.execute(`DROP TABLE IF EXISTS ${table} CASCADE`);
      } catch (error) {
        console.log(`删除表 ${table} 失败或不存在:`, error);
      }
    }

    // 创建用户表
    await db.execute(`
      CREATE TABLE users (
        id SERIAL PRIMARY KEY,
        email VARCHAR(255) NOT NULL UNIQUE,
        password_hash VARCHAR(255),
        contribution_points INTEGER DEFAULT 0,
        ban_status VARCHAR(20) DEFAULT 'active',
        ban_reason TEXT,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      )
    `);

    // 创建验证码表
    await db.execute(`
      CREATE TABLE verification_codes (
        id SERIAL PRIMARY KEY,
        email VARCHAR(255) NOT NULL,
        code VARCHAR(6) NOT NULL,
        expires_at TIMESTAMP NOT NULL,
        used BOOLEAN DEFAULT FALSE,
        created_at TIMESTAMP DEFAULT NOW()
      )
    `);

    // 创建商品表
    await db.execute(`
      CREATE TABLE products (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        description TEXT,
        price DECIMAL(10,2) NOT NULL,
        image_url VARCHAR(500),
        stock INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW(),
        image_key VARCHAR(500)
      )
    `);

    // 创建订单表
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

    // 创建奖励表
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

    // 创建奖励历史表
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

    // 创建贡献点历史表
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

    // 创建公告表
    await db.execute(`
      CREATE TABLE announcements (
        id SERIAL PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        content TEXT NOT NULL,
        is_active BOOLEAN DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 创建索引
    await db.execute(`CREATE INDEX idx_users_email ON users(email)`);
    await db.execute(`CREATE INDEX idx_verification_codes_email_code ON verification_codes(email, code)`);
    await db.execute(`CREATE INDEX idx_orders_user_id ON orders(user_id)`);
    await db.execute(`CREATE INDEX idx_point_histories_user_id ON point_histories(user_id)`);
    await db.execute(`CREATE INDEX idx_point_histories_type ON point_histories(type)`);
    await db.execute(`CREATE INDEX idx_announcements_created_at ON announcements(created_at)`);

    // 创建默认管理员账号
    const adminEmails = [
      'admin1@example.com',
      'admin2@example.com',
      'superadmin@example.com'
    ];

    const defaultPassword = 'admin123'; // 默认密码，建议管理员登录后立即修改

    for (const email of adminEmails) {
      const passwordHash = await bcrypt.hash(defaultPassword, 10);
      await db.execute(`
        INSERT INTO users (email, password_hash, contribution_points)
        VALUES ('${email}', '${passwordHash}', 0)
        ON CONFLICT (email) DO NOTHING
      `);
    }

    return NextResponse.json({ message: '数据库重置成功，已创建3个默认管理员账号' }, { status: 200 });
  } catch (error) {
    console.error('重置数据库失败:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      { error: '重置数据库失败', details: errorMessage },
      { status: 500 }
    );
  }
}
