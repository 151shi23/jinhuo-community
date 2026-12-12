export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../lib/ensure-tables';

// 管理员邮箱列表
const ADMIN_EMAILS = [
  'admin1@example.com',
  'admin2@example.com',
  'superadmin@example.com',
  'admin3@example.com',
];

// 获取所有用户的任务失败记录
export async function GET(request: NextRequest) {
  try {
    // 确保所有表存在
    await ensureAllTables();

    const authHeader = request.headers.get('authorization');
    const adminId = authHeader?.split(' ')[1];

    if (!adminId) {
      return NextResponse.json({ error: '未授权访问' }, { status: 401 });
    }

    const db = await getDb();

    // 验证操作者是否是管理员
    const adminResult = await db.execute(`SELECT email FROM users WHERE id = ${adminId}`);
    if (!adminResult || adminResult.rows.length === 0) {
      return NextResponse.json({ error: '管理员不存在' }, { status: 404 });
    }

    const adminEmail = adminResult.rows[0].email as string;
    if (!ADMIN_EMAILS.includes(adminEmail)) {
      return NextResponse.json({ error: '权限不足，仅管理员可查看' }, { status: 403 });
    }

    // 查询所有任务失败记录
    const result = await db.execute(`
      SELECT
        utf.id,
        utf.user_id,
        u.email as user_email,
        utf.task_id,
        t.title as task_title,
        utf.failure_count,
        utf.is_banned,
        utf.last_failure_at,
        utf.updated_at
      FROM user_task_failures utf
      LEFT JOIN users u ON utf.user_id = u.id
      LEFT JOIN tasks t ON utf.task_id = t.id
      ORDER BY utf.updated_at DESC
    `);

    return NextResponse.json({ failures: result.rows }, { status: 200 });
  } catch (error) {
    console.error('获取任务失败记录失败:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: '获取任务失败记录失败', details: errorMessage }, { status: 500 });
  }
}

// 重置用户的任务失败记录
export async function POST(request: NextRequest) {
  try {
    // 确保所有表存在
    await ensureAllTables();

    const authHeader = request.headers.get('authorization');
    const adminId = authHeader?.split(' ')[1];

    if (!adminId) {
      return NextResponse.json({ error: '未授权访问' }, { status: 401 });
    }

    const db = await getDb();

    // 验证操作者是否是管理员
    const adminResult = await db.execute(`SELECT email FROM users WHERE id = ${adminId}`);
    if (!adminResult || adminResult.rows.length === 0) {
      return NextResponse.json({ error: '管理员不存在' }, { status: 404 });
    }

    const adminEmail = adminResult.rows[0].email as string;
    if (!ADMIN_EMAILS.includes(adminEmail)) {
      return NextResponse.json({ error: '权限不足，仅管理员可操作' }, { status: 403 });
    }

    const { userId, taskId } = await request.json();

    if (!userId || !taskId) {
      return NextResponse.json({ error: '用户ID和任务ID不能为空' }, { status: 400 });
    }

    const now = new Date().toISOString();

    // 重置失败次数
    const result = await db.execute(`
      UPDATE user_task_failures
      SET failure_count = 0, is_banned = false, updated_at = '${now}'
      WHERE user_id = ${userId} AND task_id = ${taskId}
      RETURNING *
    `);

    if (result.rows.length === 0) {
      return NextResponse.json({ error: '记录不存在' }, { status: 404 });
    }

    return NextResponse.json({
      message: '失败次数已重置',
      userId,
      taskId
    }, { status: 200 });
  } catch (error) {
    console.error('重置失败次数失败:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: '重置失败次数失败', details: errorMessage }, { status: 500 });
  }
}
