import { NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../lib/ensure-tables';

export async function POST() {
  try {
    // 确保所有表存在
    await ensureAllTables();

    const db = await getDb();

    // 创建默认管理员账号
    const adminEmails = [
      'admin1@example.com',
      'admin2@example.com',
      'superadmin@example.com'
    ];

    const bcrypt = (await import('bcryptjs')).default;
    const defaultPassword = 'admin123';

    const results: string[] = [
      '✓ 所有数据表已确保存在',
      '✓ 创建默认管理员账号'
    ];

    for (const email of adminEmails) {
      const passwordHash = await bcrypt.hash(defaultPassword, 10);
      await db.execute(`
        INSERT INTO users (email, password_hash, contribution_points)
        VALUES ('${email}', '${passwordHash}', 0)
        ON CONFLICT (email) DO NOTHING
      `);
    }

    return NextResponse.json(
      {
        message: '数据库表检查完成',
        results
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('确保所有表存在失败:', error);
    return NextResponse.json(
      { error: '确保所有表存在失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
