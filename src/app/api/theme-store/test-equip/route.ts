import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

/**
 * POST /api/theme-store/test-equip
 * 测试主题装备功能
 */
export async function POST(request: NextRequest) {
  try {
    const db = await getDb();

    // 测试 theme_ownership 查询
    const test1 = await db.execute('SELECT COUNT(*) as count FROM theme_ownership');
    // 测试 theme_equipments 查询
    const test2 = await db.execute('SELECT COUNT(*) as count FROM theme_equipments');

    return NextResponse.json({
      success: true,
      ownershipCount: test1.rows[0],
      equipmentCount: test2.rows[0],
    });
  } catch (error) {
    console.error('测试失败:', error);
    return NextResponse.json({ error: '测试失败' }, { status: 500 });
  }
}
