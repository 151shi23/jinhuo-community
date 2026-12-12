import { NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';

export async function POST() {
  try {
    const db = await getDb();

    // 创建用户表
    await db.execute(`
      CREATE TABLE IF NOT EXISTS users (
        id SERIAL PRIMARY KEY,
        email VARCHAR(255) NOT NULL UNIQUE,
        contribution_points INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      )
    `);

    // 创建验证码表
    await db.execute(`
      CREATE TABLE IF NOT EXISTS verification_codes (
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
      CREATE TABLE IF NOT EXISTS products (
        id SERIAL PRIMARY KEY,
        name VARCHAR(255) NOT NULL,
        description TEXT,
        price DECIMAL(10,2) NOT NULL,
        image_url VARCHAR(500),
        stock INTEGER DEFAULT 0,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      )
    `);

    // 检查并添加contribution_points字段（如果不存在）
    await db.execute(`
      DO $$
      BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM information_schema.columns
          WHERE table_name='users' AND column_name='contribution_points'
        ) THEN
          ALTER TABLE users ADD COLUMN contribution_points INTEGER DEFAULT 0;
        END IF;
      END $$;
    `);

    // 创建索引
    await db.execute(`
      CREATE INDEX IF NOT EXISTS users_email_idx ON users(email)
    `);

    await db.execute(`
      CREATE INDEX IF NOT EXISTS verification_codes_email_code_idx ON verification_codes(email, code)
    `);

    return NextResponse.json({ message: '商城数据库表初始化成功' }, { status: 200 });
  } catch (error) {
    console.error('初始化数据库失败:', error);
    return NextResponse.json(
      { error: '初始化数据库失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
