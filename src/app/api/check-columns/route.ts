export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';

export async function GET(request: NextRequest) {
  try {
    const db = await getDb();
    const { searchParams } = new URL(request.url);
    const tableName = searchParams.get('table') || 'verification_codes';

    // 查询指定表的列
    const columns = await db.execute(`
      SELECT column_name, data_type, is_nullable
      FROM information_schema.columns
      WHERE table_name = '${tableName}'
      ORDER BY ordinal_position
    `);

    return NextResponse.json({ table: tableName, columns: columns.rows }, { status: 200 });
  } catch (error) {
    console.error('查询列失败:', error);
    return NextResponse.json(
      { error: '查询列失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
