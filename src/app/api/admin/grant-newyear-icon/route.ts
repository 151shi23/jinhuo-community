export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';

/**
 * 管理员手动发放新春图标权限（仅用于测试）
 * POST /api/admin/grant-newyear-icon
 * Body: { userId: number }
 */
export async function POST(request: NextRequest) {
  try {
    const { userId } = await request.json();

    if (!userId) {
      return NextResponse.json({ error: '缺少用户ID' }, { status: 400 });
    }

    const userIdNum = parseInt(userId);
    const now = new Date();

    const db = await getDb();

    // 检查用户是否存在
    const userResult = await db.execute(`
      SELECT id, email FROM users WHERE id = ${userIdNum}
    `);

    if (!userResult || userResult.rows.length === 0) {
      return NextResponse.json({ error: '用户不存在' }, { status: 404 });
    }

    // 检查是否已经拥有权限
    const existingPermission = await db.execute(`
      SELECT has_permission
      FROM user_newyear_icon_permissions
      WHERE user_id = ${userIdNum}
    `);

    if (existingPermission.rows.length > 0 && existingPermission.rows[0].has_permission) {
      return NextResponse.json({
        success: false,
        message: '用户已经拥有新春图标权限'
      });
    }

    // 发放权限
    await db.execute(`
      INSERT INTO user_newyear_icon_permissions (user_id, has_permission, obtained_at, updated_at)
      VALUES (${userIdNum}, ${true}, '${now.toISOString()}', '${now.toISOString()}')
      ON CONFLICT (user_id)
      DO UPDATE SET
        has_permission = ${true},
        obtained_at = '${now.toISOString()}',
        updated_at = '${now.toISOString()}'
    `);

    console.log(`[发放新春图标] 成功发放给用户 ${userIdNum} (${userResult.rows[0].email})`);

    return NextResponse.json({
      success: true,
      message: '成功发放新春图标权限',
      userId: userIdNum,
      email: userResult.rows[0].email
    });
  } catch (error) {
    console.error('[发放新春图标] 失败:', error);
    return NextResponse.json({ error: '发放失败' }, { status: 500 });
  }
}

/**
 * 获取所有拥有新春图标权限的用户列表
 */
export async function GET() {
  try {
    const db = await getDb();

    const result = await db.execute(`
      SELECT unp.*, u.email, u.username
      FROM user_newyear_icon_permissions unp
      LEFT JOIN users u ON unp.user_id = u.id
      WHERE unp.has_permission = ${true}
      ORDER BY unp.obtained_at DESC
    `);

    return NextResponse.json({
      success: true,
      users: result.rows
    });
  } catch (error) {
    console.error('[获取新春图标用户列表] 失败:', error);
    return NextResponse.json({ error: '获取失败' }, { status: 500 });
  }
}
