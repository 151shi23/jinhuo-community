export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../lib/ensure-tables';

export async function GET() {
  try {
    // 确保所有表存在
    await ensureAllTables();

    const db = await getDb();

    // 测试插入一条数据
    const email = 'test@example.com';
    const code = '123456';
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    console.log('插入数据:', email, code, expiresAt);

    // 使用参数化查询
    const result = await db.execute(
      `INSERT INTO verification_codes (email, code, expires_at) VALUES ('${email}', '${code}', '${expiresAt.toISOString()}')`
    );

    return NextResponse.json({ message: '测试插入成功', result }, { status: 200 });
  } catch (error) {
    console.error('测试插入失败:', error);
    return NextResponse.json(
      { error: '测试插入失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
