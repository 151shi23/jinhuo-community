export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

/**
 * GET /api/theme-store/test-db
 * 测试主题数据库连接
 */
export async function GET(request: NextRequest) {
  try {
    const db = await getDb();

    // 测试查询各表
    const test1 = await db.execute('SELECT COUNT(*) as count FROM themes');
    const test2 = await db.execute('SELECT COUNT(*) as count FROM theme_ownership');
    const test3 = await db.execute('SELECT COUNT(*) as count FROM theme_equipments');

    return NextResponse.json({
      success: true,
      themeCount: test1.rows[0],
      ownershipCount: test2.rows[0],
      equipmentCount: test3.rows[0],
    });
  } catch (error) {
    console.error('数据库测试失败:', error);
    return NextResponse.json({ error: '数据库测试失败' }, { status: 500 });
  }
}
