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

// 重置用户失败次数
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
      return NextResponse.json({ error: '权限不足，仅管理员可操作' }, { status: 403 });
    }

    const { id: submissionId } = await params;
    const now = new Date().toISOString();

    // 获取提交记录
    const submission = await db.execute(
      `SELECT * FROM task_submissions WHERE id = ${submissionId}`
    );

    if (!submission || submission.rows.length === 0) {
      return NextResponse.json({ error: '提交不存在' }, { status: 404 });
    }

    const submissionData = submission.rows[0] as any;

    // 重置失败次数
    await db.execute(`
      UPDATE user_task_failures
      SET failure_count = 0, is_banned = false, updated_at = '${now}'
      WHERE user_id = ${submissionData.user_id} AND task_id = ${submissionData.task_id}
    `);

    return NextResponse.json({
      message: '失败次数已重置',
      userId: submissionData.user_id,
      taskId: submissionData.task_id
    }, { status: 200 });
  } catch (error) {
    console.error('重置失败次数失败:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: '重置失败次数失败', details: errorMessage }, { status: 500 });
  }
}
