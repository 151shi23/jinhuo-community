export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../lib/ensure-tables';

export async function GET() {
  try {
    // 确保所有表存在
    await ensureAllTables();

    const db = await getDb();
    return NextResponse.json({ message: '数据库连接成功' }, { status: 200 });
  } catch (error) {
    console.error('数据库连接失败:', error);
    return NextResponse.json(
      { error: '数据库连接失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
