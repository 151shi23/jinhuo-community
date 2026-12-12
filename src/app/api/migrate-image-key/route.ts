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

    if (checkColumn && checkColumn.rows.length > 0) {
      return NextResponse.json({ message: 'image_key 列已存在' }, { status: 200 });
    }

    // 添加 image_key 列
    await db.execute(`
      ALTER TABLE products ADD COLUMN image_key VARCHAR(500)
    `);

    return NextResponse.json({ message: '数据库迁移成功：添加 image_key 列' }, { status: 200 });
  } catch (error) {
    console.error('数据库迁移失败:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      { error: '数据库迁移失败', details: errorMessage },
      { status: 500 }
    );
  }
}
