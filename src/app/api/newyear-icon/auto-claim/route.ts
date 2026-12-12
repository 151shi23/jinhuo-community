export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';

/**
 * 自动领取新春图标权限
 * 用户登录后调用此API，如果满足条件则自动领取
 */
export async function POST(request: NextRequest) {
  try {
    const userId = request.headers.get('Authorization')?.replace('Bearer ', '');

    if (!userId) {
      return NextResponse.json({ error: '未登录' }, { status: 401 });
    }

    const userIdNum = parseInt(userId);

    // 检查活动时间：2月16日晚20点之后
    const eventDate = new Date('2025-02-16T20:00:00+08:00');
    const now = new Date();

    if (now < eventDate) {
      console.log(`[自动领取] 活动未开始，当前时间: ${now.toISOString()}, 开始时间: ${eventDate.toISOString()}`);
      return NextResponse.json({
        success: true,
        message: '活动未开始',
        autoClaimed: false
      });
    }

    const db = await getDb();

    // 确保表存在
    await db.execute(`
      CREATE TABLE IF NOT EXISTS user_newyear_icon_permissions (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL UNIQUE,
        has_permission BOOLEAN DEFAULT FALSE,
        obtained_at TIMESTAMP,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 检查是否已经领取过
    const existingPermission = await db.execute(`
      SELECT has_permission
      FROM user_newyear_icon_permissions
      WHERE user_id = ${userIdNum}
    `);

    if (existingPermission.rows.length > 0) {
      const hasPermission = existingPermission.rows[0].has_permission;
      if (hasPermission) {
        console.log(`[自动领取] 用户 ${userIdNum} 已经领取过新春图标权限`);
        return NextResponse.json({
          success: true,
          message: '您已经拥有新春图标使用权',
          autoClaimed: false
        });
      }
    }

    // 自动领取权限
    await db.execute(`
      INSERT INTO user_newyear_icon_permissions (user_id, has_permission, obtained_at, updated_at)
      VALUES (${userIdNum}, ${true}, '${now.toISOString()}', '${now.toISOString()}')
      ON CONFLICT (user_id)
      DO UPDATE SET
        has_permission = ${true},
        obtained_at = '${now.toISOString()}',
        updated_at = '${now.toISOString()}'
    `);

    console.log(`[自动领取] 用户 ${userIdNum} 自动领取新春图标权限成功`);
    return NextResponse.json({
      success: true,
      message: '恭喜！您已自动领取新春图标永久使用权',
      autoClaimed: true
    });
  } catch (error) {
    console.error('[自动领取新春图标权限] 失败:', error);
    return NextResponse.json({ error: '处理失败' }, { status: 500 });
  }
}

/**
 * 检查新春图标权限状态
 */
export async function GET(request: NextRequest) {
  try {
    const userId = request.headers.get('Authorization')?.replace('Bearer ', '');

    if (!userId) {
      return NextResponse.json({ hasPermission: false });
    }

    const userIdNum = parseInt(userId);

    const db = await getDb();

    const result = await db.execute(`
      SELECT has_permission
      FROM user_newyear_icon_permissions
      WHERE user_id = ${userIdNum}
    `);

    const hasPermission = result.rows.length > 0 && result.rows[0].has_permission;

    return NextResponse.json({ hasPermission });
  } catch (error) {
    console.error('[检查新春图标权限] 失败:', error);
    return NextResponse.json({ hasPermission: false }, { status: 500 });
  }
}
