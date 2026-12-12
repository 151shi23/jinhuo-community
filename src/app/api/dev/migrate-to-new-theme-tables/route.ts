import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

/**
 * 迁移到新主题系统表
 * 1. 创建新的 theme_ownership 和 theme_equipments 表
 * 2. 可选：删除旧的 user_themes 和 user_equipped_theme 表
 * 
 * POST /api/dev/migrate-to-new-theme-tables
 * Body: { action: 'create' | 'migrate-data' | 'drop-old' | 'full' }
 */
export async function POST(request: NextRequest) {
  try {
    const db = await getDb();
    const body = await request.json();
    const { action } = body;

    switch (action) {
      case 'create':
        return await createNewTables(db);
      case 'migrate-data':
        return await migrateData(db);
      case 'drop-old':
        return await dropOldTables(db);
      case 'full':
        await createNewTables(db);
        await migrateData(db);
        return NextResponse.json({ success: true, message: '完整迁移完成' });
      default:
        return NextResponse.json({ error: '未知操作' }, { status: 400 });
    }
  } catch (error) {
    console.error('迁移失败:', error);
    return NextResponse.json({ error: '迁移失败', details: String(error) }, { status: 500 });
  }
}

async function createNewTables(db: any) {
  // 创建 theme_ownership 表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS theme_ownership (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL,
      theme_id INTEGER NOT NULL,
      source VARCHAR(50) NOT NULL DEFAULT 'purchase',
      acquired_at TIMESTAMP NOT NULL DEFAULT NOW(),
      expires_at TIMESTAMP,
      is_active BOOLEAN NOT NULL DEFAULT true,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
      UNIQUE(user_id, theme_id)
    )
  `);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_theme_ownership_user_id ON theme_ownership(user_id)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_theme_ownership_theme_id ON theme_ownership(theme_id)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_theme_ownership_active ON theme_ownership(user_id, is_active)`);

  // 创建 theme_equipments 表
  await db.execute(`
    CREATE TABLE IF NOT EXISTS theme_equipments (
      id SERIAL PRIMARY KEY,
      user_id INTEGER NOT NULL,
      theme_id INTEGER NOT NULL,
      ownership_id INTEGER,
      target VARCHAR(50) NOT NULL DEFAULT 'desktop',
      priority INTEGER NOT NULL DEFAULT 0,
      equipped_at TIMESTAMP NOT NULL DEFAULT NOW(),
      unequipped_at TIMESTAMP,
      created_at TIMESTAMP NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMP NOT NULL DEFAULT NOW(),
      UNIQUE(user_id, theme_id, target)
    )
  `);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_theme_equipments_user_id ON theme_equipments(user_id)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_theme_equipments_theme_id ON theme_equipments(theme_id)`);
  await db.execute(`CREATE INDEX IF NOT EXISTS idx_theme_equipments_ownership ON theme_equipments(ownership_id)`);

  return NextResponse.json({ success: true, message: '新表创建成功' });
}

async function migrateData(db: any) {
  // 从 user_themes 迁移数据到 theme_ownership
  try {
    await db.execute(`
      INSERT INTO theme_ownership (user_id, theme_id, source, acquired_at, is_active)
      SELECT 
        user_id,
        CAST(theme_id AS INTEGER),
        'purchase',
        COALESCE(purchased_at, NOW()),
        true
      FROM user_themes
      ON CONFLICT (user_id, theme_id) DO NOTHING
    `);
  } catch (e) {
    console.warn('从 user_themes 迁移数据失败（表可能不存在）:', e);
  }

  // 从 user_themes 迁移已装备的主题到 theme_equipments
  try {
    await db.execute(`
      INSERT INTO theme_equipments (user_id, theme_id, target, priority, equipped_at)
      SELECT 
        user_id,
        CAST(theme_id AS INTEGER),
        'desktop',
        0,
        NOW()
      FROM user_themes
      WHERE is_equipped = true
      ON CONFLICT (user_id, theme_id, target) DO NOTHING
    `);
  } catch (e) {
    console.warn('从 user_themes 迁移装备数据失败:', e);
  }

  // 从 user_equipped_theme 迁移数据
  try {
    await db.execute(`
      INSERT INTO theme_equipments (user_id, theme_id, target, priority, equipped_at)
      SELECT 
        user_id,
        CAST(theme_id AS INTEGER),
        'desktop',
        0,
        NOW()
      FROM user_equipped_theme
      WHERE theme_id IS NOT NULL
      ON CONFLICT (user_id, theme_id, target) DO NOTHING
    `);
  } catch (e) {
    console.warn('从 user_equipped_theme 迁移数据失败（表可能不存在）:', e);
  }

  return NextResponse.json({ success: true, message: '数据迁移成功' });
}

async function dropOldTables(db: any) {
  // 先删除 theme_instances（它也可能引用旧数据）
  try {
    await db.execute(`DROP TABLE IF EXISTS theme_instances`);
  } catch (e) {
    console.warn('删除 theme_instances 表时出现警告:', e);
  }

  // 删除旧表
  try {
    await db.execute(`DROP INDEX IF EXISTS idx_user_themes_user_id`);
    await db.execute(`DROP INDEX IF EXISTS idx_user_themes_user_theme`);
    await db.execute(`DROP INDEX IF EXISTS idx_user_equipped_theme_user_id`);
    await db.execute(`DROP TABLE IF EXISTS user_themes`);
    await db.execute(`DROP TABLE IF EXISTS user_equipped_theme`);
  } catch (e) {
    console.warn('删除旧表时出现警告（可能是表不存在）:', e);
  }

  return NextResponse.json({ success: true, message: '旧表删除成功' });
}
