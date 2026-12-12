import { NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';

export async function POST() {
  try {
    const db = await getDb();

    // 检查 announcements 表是否存在
    const checkTable = await db.execute(`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_name = 'announcements'
    `);

    if (checkTable.rows.length === 0) {
      // 创建 announcements 表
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
      await db.execute(`
        CREATE INDEX idx_announcements_created_at ON announcements(created_at)
      `);

      return NextResponse.json(
        { message: '成功创建 announcements 表' },
        { status: 200 }
      );
    }

    // 检查列是否完整
    const columns = await db.execute(`
      SELECT column_name, data_type
      FROM information_schema.columns
      WHERE table_name = 'announcements'
      ORDER BY ordinal_position
    `);

    const columnNames = columns.rows.map((col: any) => col.column_name);
    const requiredColumns = ['id', 'title', 'content', 'is_active', 'created_at', 'updated_at'];
    const missingColumns = requiredColumns.filter(col => !columnNames.includes(col));

    if (missingColumns.length > 0) {
      let message = 'announcements 表缺少以下列: ' + missingColumns.join(', ');
      return NextResponse.json(
        { error: message, existingColumns: columnNames },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { message: 'announcements 表结构正常', columns: columnNames },
      { status: 200 }
    );
  } catch (error) {
    console.error('检查 announcements 表失败:', error);
    return NextResponse.json(
      { error: '检查失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
