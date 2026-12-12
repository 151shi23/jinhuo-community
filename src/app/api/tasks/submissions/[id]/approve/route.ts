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

// 人工审核通过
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

    // 获取任务信息
    const task = await db.execute(
      `SELECT * FROM tasks WHERE id = ${submissionData.task_id}`
    );

    if (!task || task.rows.length === 0) {
      return NextResponse.json({ error: '任务不存在' }, { status: 404 });
    }

    const taskData = task.rows[0] as any;

    // 更新提交状态为已通过
    await db.execute(`
      UPDATE task_submissions
      SET status = 'approved', reviewed_at = '${now}', reviewed_by = 'manual'
      WHERE id = ${submissionId}
    `);

    // 发放奖励
    await db.execute(`
      UPDATE users
      SET contribution_points = contribution_points + ${taskData.reward}, updated_at = '${now}'
      WHERE id = ${submissionData.user_id}
    `);

    // 记录贡献点历史
    await db.execute(`
      INSERT INTO point_histories (user_id, points, type, reason, created_at)
      VALUES (${submissionData.user_id}, ${taskData.reward}, 'earn', '完成任务(人工审核): ${taskData.title}', '${now}')
    `);

    // 重置该用户在该任务上的失败次数
    await db.execute(`
      UPDATE user_task_failures
      SET failure_count = 0, is_banned = false, updated_at = '${now}'
      WHERE user_id = ${submissionData.user_id} AND task_id = ${submissionData.task_id}
    `);

    return NextResponse.json({ message: '审核通过，奖励已发放' }, { status: 200 });
  } catch (error) {
    console.error('审核任务失败:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: '审核任务失败', details: errorMessage }, { status: 500 });
  }
}
