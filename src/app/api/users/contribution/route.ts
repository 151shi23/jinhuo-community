import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../lib/ensure-tables';

// 更新用户贡献点
export async function POST(request: NextRequest) {
  try {
    // 确保所有表存在
    await ensureAllTables();

    const { userId, points, action } = await request.json();

    if (!userId || !points || !action) {
      return NextResponse.json(
        { error: '用户ID、贡献点数量和操作类型不能为空' },
        { status: 400 }
      );
    }

    if (!['add', 'subtract'].includes(action)) {
      return NextResponse.json({ error: '操作类型无效' }, { status: 400 });
    }

    const db = await getDb();

    // 获取当前贡献点
    const userResult = await db.execute(
      `SELECT contribution_points FROM users WHERE id = ${userId}`
    );

    if (!userResult || userResult.rows.length === 0) {
      return NextResponse.json({ error: '用户不存在' }, { status: 404 });
    }

    const currentPoints = (userResult.rows[0].contribution_points || 0) as number;
    const newPoints = action === 'add'
      ? currentPoints + points
      : Math.max(0, currentPoints - points);

    const now = new Date().toISOString();

    await db.execute(`
      UPDATE users
      SET contribution_points = ${newPoints}, updated_at = '${now}'
      WHERE id = ${userId}
    `);

    return NextResponse.json(
      { message: '贡献点更新成功', newPoints },
      { status: 200 }
    );
  } catch (error) {
    console.error('更新贡献点失败:', error);
    return NextResponse.json(
      { error: '更新贡献点失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
