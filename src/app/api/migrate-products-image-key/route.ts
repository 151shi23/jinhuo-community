import { NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';

export async function POST() {
  try {
    const db = await getDb();

    // 检查 image_key 列是否已存在
    const checkColumn = await db.execute(`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_name = 'products' AND column_name = 'image_key'
    `);

    if (checkColumn.rows.length > 0) {
      return NextResponse.json({ message: 'image_key 列已存在，无需迁移' }, { status: 200 });
    }

    // 添加 image_key 列
    await db.execute(`
      ALTER TABLE products
      ADD COLUMN image_key VARCHAR(500)
    `);

    // 创建索引以提高查询性能
    await db.execute(`
      CREATE INDEX idx_products_image_key ON products(image_key)
    `);

    return NextResponse.json(
      { message: '成功添加 image_key 列到 products 表' },
      { status: 200 }
    );
  } catch (error) {
    console.error('迁移失败:', error);
    return NextResponse.json(
      { error: '迁移失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
