import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json({
        success: false,
        error: '缺少用户ID'
      }, { status: 400 });
    }

    const db = await getDb();

    const user = await db.execute(`
      SELECT id, username, fire_coins FROM users WHERE id = ${userId}
    `);

    if (user.rows.length === 0) {
      return NextResponse.json({
        success: false,
        error: '用户不存在'
      }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      user: user.rows[0]
    });
  } catch (error) {
    console.error('获取用户信息失败:', error);
    return NextResponse.json({
      success: false,
      error: '获取用户信息失败',
      details: error instanceof Error ? error.message : String(error),
    }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userId, amount } = body;

    if (!userId || amount === undefined) {
      return NextResponse.json({
        success: false,
        error: '缺少用户ID或金额'
      }, { status: 400 });
    }

    const db = await getDb();

    await db.execute(`
      UPDATE users
      SET fire_coins = fire_coins + ${amount}
      WHERE id = ${userId}
    `);

    return NextResponse.json({
      success: true,
      message: '火币更新成功'
    });
  } catch (error) {
    console.error('更新火币失败:', error);
    return NextResponse.json({
      success: false,
      error: '更新火币失败',
      details: error instanceof Error ? error.message : String(error),
    }, { status: 500 });
  }
}
