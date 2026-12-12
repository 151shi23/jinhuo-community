import { NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../lib/ensure-tables';

export async function POST() {
  try {
    // 确保所有表存在
    await ensureAllTables();

    const db = await getDb();

    // 获取现有的用户
    const existingUsers = await db.execute(`SELECT id, email FROM users ORDER BY id LIMIT 3`);

    if (existingUsers.rows.length < 3) {
      return NextResponse.json(
        { error: '用户数量不足，请至少有3个用户' },
        { status: 400 }
      );
    }

    const users = existingUsers.rows as any[];

    // 为前3个用户创建贡献点历史（获得贡献点）
    await db.execute(`
      INSERT INTO point_histories (user_id, points, type, reason, created_at)
      VALUES 
        (${users[0].id}, 500, 'earn', '初始贡献点', NOW()),
        (${users[1].id}, 300, 'earn', '初始贡献点', NOW()),
        (${users[2].id}, 200, 'earn', '初始贡献点', NOW())
    `);

    // 查询当前数据
    const allUsers = await db.execute(`SELECT id, email, contribution_points FROM users`);
    const pointHistories = await db.execute(`SELECT * FROM point_histories ORDER BY created_at DESC`);

    return NextResponse.json({
      message: '测试数据创建成功',
      users: allUsers.rows,
      pointHistories: pointHistories.rows
    }, { status: 200 });
  } catch (error) {
    console.error('创建测试数据失败:', error);
    return NextResponse.json(
      { error: '创建测试数据失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  try {
    const db = await getDb();

    // 清理测试数据
    await db.execute(`DELETE FROM point_histories`);
    await db.execute(`DELETE FROM reward_histories`);

    return NextResponse.json({ message: '测试数据清理成功' }, { status: 200 });
  } catch (error) {
    console.error('清理测试数据失败:', error);
    return NextResponse.json(
      { error: '清理测试数据失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
