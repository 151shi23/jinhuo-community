export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';

export async function GET() {
  try {
    const db = await getDb();

    // 检查password_hash列是否已存在
    const checkColumn = await db.execute(`
      SELECT column_name
      FROM information_schema.columns
      WHERE table_name = 'users' AND column_name = 'password_hash'
    `);

    if (checkColumn.rows.length > 0) {
      return NextResponse.json({ message: '数据库已经是最新版本' }, { status: 200 });
    }

    // 添加password_hash列
    await db.execute(`
      ALTER TABLE users ADD COLUMN password_hash VARCHAR(255)
    `);

    return NextResponse.json({ message: '数据库迁移成功：添加password_hash字段' }, { status: 200 });
  } catch (error) {
    console.error('数据库迁移失败:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      { error: '数据库迁移失败', details: errorMessage },
      { status: 500 }
    );
  }
}
