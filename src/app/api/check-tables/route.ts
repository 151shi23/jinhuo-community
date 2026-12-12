export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../lib/ensure-tables';

export async function GET() {
  try {
    // 确保所有表存在
    await ensureAllTables();

    const db = await getDb();

    // 查询所有表
    const tables = await db.execute(`
      SELECT table_name FROM information_schema.tables
      WHERE table_schema = 'public'
    `);

    return NextResponse.json({ tables }, { status: 200 });
  } catch (error) {
    console.error('查询表失败:', error);
    return NextResponse.json(
      { error: '查询表失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
