export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

/**
 * GET /api/theme-store/debug-db
 * 调试主题数据库
 */
export async function GET(request: NextRequest) {
  try {
    const db = await getDb();

    // 查询 theme_ownership 表的所有数据
    const ownership = await db.execute('SELECT * FROM theme_ownership');
    // 查询 theme_equipments 表的所有数据
    const equipments = await db.execute('SELECT * FROM theme_equipments');

    // 查询 theme_ownership 表的列信息
    const columns = await db.execute(`
      SELECT column_name, data_type 
      FROM information_schema.columns
      WHERE table_name = 'theme_ownership'
    `);

    return NextResponse.json({
      ownership: ownership.rows,
      equipments: equipments.rows,
      columns: columns.rows,
    });
  } catch (error) {
    console.error('调试失败:', error);
    return NextResponse.json({ error: '调试失败' }, { status: 500 });
  }
}
