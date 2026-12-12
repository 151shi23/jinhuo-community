import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../lib/ensure-tables';

export async function POST(request: NextRequest) {
  try {
    // 确保所有表存在
    await ensureAllTables();

    const { userId, points, reason } = await request.json();

    console.log('收到添加贡献点请求:', { userId, points, reason });

    if (!userId || !points) {
      console.error('缺少必要参数');
      return NextResponse.json({ error: '缺少必要参数' }, { status: 400 });
    }

    const db = await getDb();
    const nowStr = new Date().toISOString();

    // 检查用户是否存在
    const user = await db.execute(`SELECT id FROM users WHERE id = ${userId}`);
    if (!user || user.rows.length === 0) {
      console.error('用户不存在:', userId);
      return NextResponse.json({ error: '用户不存在' }, { status: 404 });
    }

    console.log('更新用户贡献点...');
    // 更新用户贡献点
    await db.execute(`
      UPDATE users
      SET contribution_points = contribution_points + ${points}, updated_at = '${nowStr}'
      WHERE id = ${userId}
    `);

    console.log('记录贡献点历史...');
    // 记录贡献点历史
    await db.execute(`
      INSERT INTO point_histories (user_id, points, type, reason, created_at)
      VALUES (${userId}, ${points}, 'earn', '${reason || '管理员手动增加'}', '${nowStr}')
    `);

    console.log('添加贡献点成功');
    const result = NextResponse.json(
      { message: '贡献点添加成功', userId, points, newTotal: (user.rows[0].contribution_points || 0) + points },
      { status: 200 }
    );

    console.log('返回响应:', { status: 200 });
    return result;
  } catch (error) {
    console.error('添加贡献点失败:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    const result = NextResponse.json(
      { error: '添加贡献点失败', details: errorMessage },
      { status: 500 }
    );
    console.log('返回错误响应:', { status: 500 });
    return result;
  }
}
