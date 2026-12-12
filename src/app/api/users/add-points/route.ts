import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../lib/ensure-tables';

export async function POST(request: NextRequest) {
  try {
    // 确保所有表存在
    await ensureAllTables();

    const { userId, points, reason } = await request.json();

    console.log('收到添加贡献点请求:', { userId, points, reason });

    if (!userId || points === undefined || points === null) {
      console.error('缺少必要参数:', { userId, points });
      return NextResponse.json({ error: '缺少必要参数' }, { status: 400 });
    }

    const db = await getDb();
    const nowStr = new Date().toISOString();

    // 检查用户是否存在
    const user = await db.execute(`SELECT * FROM users WHERE id = ${userId}`);
    if (!user || user.rows.length === 0) {
      console.error('用户不存在:', userId);
      return NextResponse.json({ error: '用户不存在' }, { status: 404 });
    }

    const currentUser = user.rows[0];
    const currentPoints = currentUser.contribution_points || 0;

    // 验证贡献点数量
    if (points === 0) {
      return NextResponse.json({ error: '贡献点数量不能为0' }, { status: 400 });
    }

    // 如果是扣除贡献点，检查是否有足够的贡献点
    if (points < 0 && currentPoints + points < 0) {
      return NextResponse.json(
        { error: `用户贡献点不足，当前 ${currentPoints} 点，尝试扣除 ${Math.abs(points)} 点` },
        { status: 400 }
      );
    }

    const newTotal = currentPoints + points;

    console.log('更新用户贡献点:', {
      userId,
      current: currentPoints,
      adding: points,
      newTotal
    });

    // 更新用户贡献点
    await db.execute(`
      UPDATE users
      SET contribution_points = contribution_points + ${points}, updated_at = '${nowStr}'
      WHERE id = ${userId}
    `);

    // 记录贡献点历史
    const type = points > 0 ? 'earn' : 'spend';
    const actionText = points > 0 ? '增加' : '扣除';
    const finalReason = reason || `管理员手动${actionText}${Math.abs(points)}点`;

    console.log('记录贡献点历史...');
    await db.execute(`
      INSERT INTO point_histories (user_id, points, type, reason, created_at)
      VALUES (${userId}, ${Math.abs(points)}, '${type}', '${finalReason}', '${nowStr}')
    `);

    console.log('贡献点操作成功:', { userId, points, newTotal, type });
    return NextResponse.json(
      { 
        message: points > 0 ? '贡献点添加成功' : '贡献点扣除成功', 
        userId, 
        points, 
        newTotal,
        type 
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('贡献点操作失败:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      { error: '贡献点操作失败', details: errorMessage },
      { status: 500 }
    );
  }
}
