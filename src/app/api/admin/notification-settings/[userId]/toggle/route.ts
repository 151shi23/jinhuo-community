import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../../../lib/ensure-tables';

// 管理员邮箱列表
const ADMIN_EMAILS = [
  'admin1@example.com',
  'admin2@example.com',
  'superadmin@example.com',
  'admin3@example.com',
];

/**
 * 切换单个管理员的某个通知类型状态
 * PATCH /api/admin/notification-settings/[userId]/toggle
 * Body: { type: 'order' | 'task_review', enabled: boolean, email?: string }
 * 当 userId 为 'null' 时，需要传递 email 参数
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    // 确保所有表存在
    await ensureAllTables();

    const authHeader = request.headers.get('authorization');
    const currentUserId = authHeader?.split(' ')[1];

    if (!currentUserId) {
      return NextResponse.json({ error: '未授权访问' }, { status: 401 });
    }

    const { userId } = await params;
    const body = await request.json();
    const { type, enabled, email } = body;

    if (!type || enabled === undefined) {
      return NextResponse.json(
        { error: '缺少必要参数' },
        { status: 400 }
      );
    }

    if (type !== 'order' && type !== 'task_review') {
      return NextResponse.json(
        { error: '无效的通知类型' },
        { status: 400 }
      );
    }

    const db = await getDb();
    const now = new Date();
    const nowStr = now.toISOString();

    // 验证当前用户是否是管理员
    const currentUserResult = await db.execute(
      `SELECT email FROM users WHERE id = ${currentUserId}`
    );
    if (!currentUserResult || currentUserResult.rows.length === 0) {
      return NextResponse.json({ error: '用户不存在' }, { status: 404 });
    }

    const currentUserEmail = currentUserResult.rows[0].email as string;
    if (!ADMIN_EMAILS.includes(currentUserEmail)) {
      return NextResponse.json({ error: '权限不足' }, { status: 403 });
    }

    // 解析 userId，如果是 'null' 或空字符串，说明是默认设置，需要通过 email 查找对应的 user_id
    let targetUserId: number;
    if (!userId || userId === 'null' || userId === '') {
      // userId 为 null，需要从请求体中获取 email 来查询对应的 user_id
      if (!email) {
        return NextResponse.json(
          { error: '缺少必要参数 email' },
          { status: 400 }
        );
      }
      if (!ADMIN_EMAILS.includes(email)) {
        return NextResponse.json({ error: '目标用户不是管理员' }, { status: 400 });
      }
      const userResult = await db.execute(
        `SELECT id FROM users WHERE email = '${email}'`
      );
      if (!userResult || userResult.rows.length === 0) {
        return NextResponse.json({ error: '目标用户不存在' }, { status: 404 });
      }
      targetUserId = userResult.rows[0].id as number;
    } else {
      targetUserId = parseInt(userId);
      if (isNaN(targetUserId)) {
        return NextResponse.json(
          { error: '无效的用户ID' },
          { status: 400 }
        );
      }
    }

    // 验证目标用户是否是管理员
    const targetUserResult = await db.execute(
      `SELECT email FROM users WHERE id = ${targetUserId}`
    );
    if (!targetUserResult || targetUserResult.rows.length === 0) {
      return NextResponse.json({ error: '目标用户不存在' }, { status: 404 });
    }

    const targetUserEmail = targetUserResult.rows[0].email as string;
    if (!ADMIN_EMAILS.includes(targetUserEmail)) {
      return NextResponse.json({ error: '目标用户不是管理员' }, { status: 400 });
    }

    // 确定要更新的字段
    let updateField = '';
    if (type === 'order') {
      updateField = `order_notifications = ${enabled}`;
    } else {
      updateField = `task_review_notifications = ${enabled}`;
    }

    // 检查目标管理员是否已有设置
    const existingResult = await db.execute(
      `SELECT * FROM admin_notification_settings WHERE user_id = ${targetUserId}`
    );

    if (existingResult && existingResult.rows.length > 0) {
      // 更新现有设置
      await db.execute(`
        UPDATE admin_notification_settings
        SET ${updateField}, updated_at = '${nowStr}'
        WHERE user_id = ${targetUserId}
      `);
    } else {
      // 创建新设置
      const orderValue = type === 'order' ? enabled : true;
      const taskReviewValue = type === 'task_review' ? enabled : true;
      
      await db.execute(`
        INSERT INTO admin_notification_settings
        (user_id, email, order_notifications, task_review_notifications, created_at, updated_at)
        VALUES (${targetUserId}, '${targetUserEmail}', ${orderValue}, ${taskReviewValue}, '${nowStr}', '${nowStr}')
      `);
    }

    return NextResponse.json(
      {
        message: type === 'order' ? '订单审批通知状态更新成功' : '任务审核通知状态更新成功',
        type,
        enabled
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('切换管理员通知状态失败:', error);
    return NextResponse.json(
      { error: '切换管理员通知状态失败' },
      { status: 500 }
    );
  }
}
