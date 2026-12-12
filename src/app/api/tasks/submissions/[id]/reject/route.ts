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

// 转义 SQL 字符串中的单引号
function escapeSqlString(str: string): string {
  return str.replace(/'/g, "''");
}

// 人工审核拒绝
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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
      return NextResponse.json({ error: '权限不足，仅管理员可审核' }, { status: 403 });
    }

    const { id: submissionId } = await params;
    const { reason } = await request.json();

    if (!reason || reason.trim() === '') {
      return NextResponse.json({ error: '拒绝理由不能为空' }, { status: 400 });
    }

    const now = new Date().toISOString();

    // 检查提交是否存在
    const submission = await db.execute(
      `SELECT * FROM task_submissions WHERE id = ${submissionId}`
    );

    if (!submission || submission.rows.length === 0) {
      return NextResponse.json({ error: '提交不存在' }, { status: 404 });
    }

    const submissionData = submission.rows[0] as any;
    if (submissionData.status === 'approved' || submissionData.status === 'rejected') {
      return NextResponse.json({ error: '该提交已审核' }, { status: 400 });
    }

    // 更新提交状态为已拒绝
    const escapedReason = escapeSqlString(reason);
    await db.execute(`
      UPDATE task_submissions
      SET status = 'rejected', ai_review_reason = '${escapedReason}', reviewed_at = '${now}', reviewed_by = 'manual'
      WHERE id = ${submissionId}
    `);

    // 增加失败次数
    const failureResult = await db.execute(
      `SELECT * FROM user_task_failures WHERE user_id = ${submissionData.user_id} AND task_id = ${submissionData.task_id}`
    );

    if (failureResult && failureResult.rows.length > 0) {
      const failureRecord = failureResult.rows[0] as any;
      const newFailureCount = failureRecord.failure_count + 1;
      const isBanned = newFailureCount >= 3;

      await db.execute(`
        UPDATE user_task_failures
        SET failure_count = ${newFailureCount},
            is_banned = ${isBanned},
            last_failure_at = '${now}',
            updated_at = '${now}'
        WHERE id = ${failureRecord.id}
      `);

      return NextResponse.json({
        message: '审核已拒绝',
        userId: submissionData.user_id,
        taskId: submissionData.task_id,
        failureCount: newFailureCount,
        isBanned: isBanned
      }, { status: 200 });
    } else {
      await db.execute(`
        INSERT INTO user_task_failures (user_id, task_id, failure_count, is_banned, last_failure_at, updated_at)
        VALUES (${submissionData.user_id}, ${submissionData.task_id}, 1, false, '${now}', '${now}')
      `);

      return NextResponse.json({
        message: '审核已拒绝',
        userId: submissionData.user_id,
        taskId: submissionData.task_id,
        failureCount: 1,
        isBanned: false
      }, { status: 200 });
    }
  } catch (error) {
    console.error('审核任务失败:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: '审核任务失败', details: errorMessage }, { status: 500 });
  }
}
