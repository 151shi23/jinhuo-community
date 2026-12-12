export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';

export async function GET() {
  try {
    const db = await getDb();
    let messages = [];

    // 创建公告表
    const checkAnnouncements = await db.execute(`
      SELECT table_name FROM information_schema.tables WHERE table_name = 'announcements'
    `);

    if (checkAnnouncements.rows.length === 0) {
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
      await db.execute(`CREATE INDEX idx_announcements_created_at ON announcements(created_at)`);
      messages.push('公告表创建成功');
    } else {
      messages.push('公告表已存在');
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
