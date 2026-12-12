export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../lib/ensure-tables';

// 管理员邮箱列表
const ADMIN_EMAILS = [
  'admin1@example.com',
  'admin2@example.com',
  'superadmin@example.com',
  'admin3@example.com',
];

/**
 * 获取所有管理员的通知设置
 */
export async function GET(request: NextRequest) {
  try {
    // 确保所有表存在
    await ensureAllTables();

    const authHeader = request.headers.get('authorization');
    const userId = authHeader?.split(' ')[1];

    if (!userId) {
      return NextResponse.json({ error: '未授权访问' }, { status: 401 });
    }

    const db = await getDb();

    // 验证是否是管理员
    const userResult = await db.execute(`SELECT email FROM users WHERE id = ${userId}`);
    if (!userResult || userResult.rows.length === 0) {
      return NextResponse.json({ error: '用户不存在' }, { status: 404 });
    }

    const userEmail = userResult.rows[0].email as string;
    if (!ADMIN_EMAILS.includes(userEmail)) {
      return NextResponse.json({ error: '权限不足' }, { status: 403 });
    }

    // 获取所有管理员的通知设置
    const settingsResult = await db.execute(`
      SELECT * FROM admin_notification_settings
      ORDER BY id
    `);

    // 为没有设置的管理员创建默认设置
    const settings = settingsResult.rows || [];
    const existingEmails = settings.map((s: any) => s.email);
    
    const allSettings = ADMIN_EMAILS.map(email => {
      const existing = settings.find((s: any) => s.email === email);
      if (existing) {
        return existing;
      }
      // 返回默认设置
      return {
        user_id: null,
        email,
        order_notifications: true,
        task_review_notifications: true,
      };
    });

    return NextResponse.json({ settings: allSettings }, { status: 200 });
  } catch (error) {
    console.error('获取管理员通知设置失败:', error);
    return NextResponse.json(
      { error: '获取管理员通知设置失败' },
      { status: 500 }
    );
  }
}

/**
 * 更新通知设置（仅管理员可以设置自己的）
 */
export async function PUT(request: NextRequest) {
  try {
    // 确保所有表存在
    await ensureAllTables();

    const authHeader = request.headers.get('authorization');
    const userId = authHeader?.split(' ')[1];

    if (!userId) {
      return NextResponse.json({ error: '未授权访问' }, { status: 401 });
    }

    const { orderNotifications, taskReviewNotifications } = await request.json();

    if (orderNotifications === undefined || taskReviewNotifications === undefined) {
      return NextResponse.json(
        { error: '缺少必要参数' },
        { status: 400 }
      );
    }

    const db = await getDb();
    const now = new Date();
    const nowStr = now.toISOString();
    const userIdNum = parseInt(userId);

    // 验证是否是管理员
    const userResult = await db.execute(`SELECT * FROM users WHERE id = ${userIdNum}`);
    if (!userResult || userResult.rows.length === 0) {
      return NextResponse.json({ error: '用户不存在' }, { status: 404 });
    }

    const user = userResult.rows[0] as any;
    if (!ADMIN_EMAILS.includes(user.email)) {
      return NextResponse.json({ error: '权限不足' }, { status: 403 });
    }

    // 检查是否已有设置
    const existingResult = await db.execute(
      `SELECT * FROM admin_notification_settings WHERE user_id = ${userIdNum}`
    );

    if (existingResult && existingResult.rows.length > 0) {
      // 更新现有设置
      await db.execute(`
        UPDATE admin_notification_settings
        SET order_notifications = ${orderNotifications},
            task_review_notifications = ${taskReviewNotifications},
            updated_at = '${nowStr}'
        WHERE user_id = ${userIdNum}
      `);
    } else {
      // 创建新设置
      await db.execute(`
        INSERT INTO admin_notification_settings
        (user_id, email, order_notifications, task_review_notifications, created_at, updated_at)
        VALUES (${userIdNum}, '${user.email}', ${orderNotifications}, ${taskReviewNotifications}, '${nowStr}', '${nowStr}')
      `);
    }

    return NextResponse.json({ message: '通知设置更新成功' }, { status: 200 });
  } catch (error) {
    console.error('更新管理员通知设置失败:', error);
    return NextResponse.json(
      { error: '更新管理员通知设置失败' },
      { status: 500 }
    );
  }
}
