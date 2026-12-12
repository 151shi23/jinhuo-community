export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';

// 领取新春图标权限
export async function POST(request: NextRequest) {
  try {
    const userId = request.headers.get('Authorization')?.replace('Bearer ', '');

    if (!userId) {
      return NextResponse.json({ error: '未登录' }, { status: 401 });
    }

    const userIdNum = parseInt(userId);

    // 检查活动时间：2026年2月16日晚20点之后
    const eventDate = new Date('2026-02-16T20:00:00+08:00');
    const now = new Date();

    if (now < eventDate) {
      return NextResponse.json({
        error: '活动未开始',
        startTime: eventDate.toISOString()
      }, { status: 400 });
    }

    // 活动有效期：2026年2月16日20:00 - 2026年2月28日23:59
    const eventEndDate = new Date('2026-02-28T23:59:59+08:00');

    if (now > eventEndDate) {
      return NextResponse.json({
        error: '活动已结束'
      }, { status: 400 });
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
        return NextResponse.json({
          success: false,
          message: '您已经领取过新春图标权限了'
        });
      }
    }

    // 领取权限并赠送新春主题
    await db.execute(`
      BEGIN;

      -- 插入或更新新春图标权限
      INSERT INTO user_newyear_icon_permissions (user_id, has_permission, obtained_at, updated_at)
      VALUES (${userIdNum}, ${true}, '${now.toISOString()}', '${now.toISOString()}')
      ON CONFLICT (user_id)
      DO UPDATE SET
        has_permission = ${true},
        obtained_at = '${now.toISOString()}',
        updated_at = '${now.toISOString()}';

      COMMIT;
    `);

    // 赠送新春主题（单独执行，避免事务问题）
    try {
      // 查找新春主题的 ID
      const newyearThemeResult = await db.execute(`
        SELECT id FROM themes WHERE name = '新春佳节' LIMIT 1
      `);
      if (newyearThemeResult.rows.length > 0) {
        const themeId = newyearThemeResult.rows[0].id;
        await db.execute(`
          INSERT INTO theme_ownership (user_id, theme_id, source)
          VALUES (${userIdNum}, ${themeId}, 'gift')
          ON CONFLICT (user_id, theme_id) DO NOTHING
        `);
        console.log(`[新春图标权限] 成功赠送新春主题给用户 ${userIdNum}`);
      } else {
        console.warn('[新春图标权限] 未找到新春佳节主题，跳过赠送');
      }
    } catch (themeError) {
      console.error('[新春图标权限] 赠送新春主题失败:', themeError);
      // 不影响主流程，继续返回成功
    }

    return NextResponse.json({
      success: true,
      message: '恭喜！您已成功领取新春图标、新春主题和开场动画永久使用权'
    });
  } catch (error) {
    console.error('[新春图标权限] 领取失败:', error);
    return NextResponse.json({ error: '领取失败' }, { status: 500 });
  }
}

// 检查新春图标权限状态
export async function GET(request: NextRequest) {
  try {
    const userId = request.headers.get('Authorization')?.replace('Bearer ', '');

    if (!userId) {
      return NextResponse.json({ hasPermission: false });
    }

    const userIdNum = parseInt(userId);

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

    const result = await db.execute(`
      SELECT has_permission
      FROM user_newyear_icon_permissions
      WHERE user_id = ${userIdNum}
    `);

    const hasPermission = result.rows.length > 0 && result.rows[0].has_permission;

    return NextResponse.json({ hasPermission });
  } catch (error) {
    console.error('[新春图标权限] 检查失败:', error);
    return NextResponse.json({ hasPermission: false }, { status: 500 });
  }
}
