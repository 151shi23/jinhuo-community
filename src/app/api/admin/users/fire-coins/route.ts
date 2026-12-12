export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json({ error: '缺少用户ID' }, { status: 400 });
    }

    const db = await getDb();

    // 获取用户火火币余额
    const result = await db.execute(`
      SELECT fire_coins FROM users WHERE id = ${parseInt(userId)}
    `);

    const fireCoins = result?.rows?.[0]?.fire_coins || 0;

    return NextResponse.json({
      success: true,
      fireCoins,
    });
  } catch (error) {
    console.error('获取火火币失败:', error);
    return NextResponse.json({ error: '获取失败' }, { status: 500 });
  }
}
