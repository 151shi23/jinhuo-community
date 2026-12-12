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

// 转义 SQL 字符串中的单引号
function escapeSqlString(str: string): string {
  return str.replace(/'/g, "''");
}

// 获取所有任务
export async function GET() {
  try {
    // 确保所有表存在
    await ensureAllTables();

    const db = await getDb();
    const result = await db.execute(`
      SELECT * FROM tasks ORDER BY created_at DESC
    `);

    return NextResponse.json({ tasks: result.rows }, { status: 200 });
  } catch (error) {
    console.error('获取任务列表失败:', error);
    return NextResponse.json(
      { error: '获取任务列表失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

// 创建新任务
export async function POST(request: NextRequest) {
  try {
    // 确保所有表存在
    await ensureAllTables();

    const authHeader = request.headers.get('authorization');
    const userId = authHeader?.split(' ')[1];

    if (!userId) {
      return NextResponse.json({ error: '未授权访问' }, { status: 401 });
    }

    // 验证是否是管理员
    const db = await getDb();
    const userResult = await db.execute(`SELECT email FROM users WHERE id = ${userId}`);

    if (!userResult || userResult.rows.length === 0) {
      return NextResponse.json({ error: '用户不存在' }, { status: 404 });
    }

    const userEmail = userResult.rows[0].email as string;
    if (!ADMIN_EMAILS.includes(userEmail)) {
      return NextResponse.json({ error: '权限不足，仅管理员可创建任务' }, { status: 403 });
    }

    const { title, description, rewardPoints, aiPrompt } = await request.json();

    if (!title || !description || !rewardPoints || !aiPrompt) {
      return NextResponse.json({ error: '任务标题、描述、奖励和AI提示词不能为空' }, { status: 400 });
    }

    const now = new Date().toISOString();
    const escapedTitle = escapeSqlString(title);
    const escapedDescription = escapeSqlString(description);
    const escapedAiPrompt = escapeSqlString(aiPrompt);

    await db.execute(`
      INSERT INTO tasks (title, description, reward, ai_prompt, created_at, updated_at)
      VALUES ('${escapedTitle}', '${escapedDescription}', ${rewardPoints}, '${escapedAiPrompt}', '${now}', '${now}')
      RETURNING *
    `);

    return NextResponse.json({ message: '任务创建成功' }, { status: 201 });
  } catch (error) {
    console.error('创建任务失败:', error);
    return NextResponse.json(
      { error: '创建任务失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

// 更新任务
export async function PUT(request: NextRequest) {
  try {
    // 确保所有表存在
    await ensureAllTables();

    const authHeader = request.headers.get('authorization');
    const userId = authHeader?.split(' ')[1];

    if (!userId) {
      return NextResponse.json({ error: '未授权访问' }, { status: 401 });
    }

    // 验证是否是管理员
    const db = await getDb();
    const userResult = await db.execute(`SELECT email FROM users WHERE id = ${userId}`);

    if (!userResult || userResult.rows.length === 0) {
      return NextResponse.json({ error: '用户不存在' }, { status: 404 });
    }

    const userEmail = userResult.rows[0].email as string;
    if (!ADMIN_EMAILS.includes(userEmail)) {
      return NextResponse.json({ error: '权限不足，仅管理员可更新任务' }, { status: 403 });
    }

    const { id, title, description, rewardPoints, aiPrompt, is_active } = await request.json();

    if (!id) {
      return NextResponse.json({ error: '任务ID不能为空' }, { status: 400 });
    }

    const now = new Date().toISOString();
    const updates = [];

    if (title !== undefined) updates.push(`title = '${escapeSqlString(title)}'`);
    if (description !== undefined) updates.push(`description = '${escapeSqlString(description)}'`);
    if (rewardPoints !== undefined) updates.push(`reward = ${rewardPoints}`);
    if (aiPrompt !== undefined) updates.push(`ai_prompt = '${escapeSqlString(aiPrompt)}'`);
    if (is_active !== undefined) updates.push(`is_active = ${is_active}`);
    updates.push(`updated_at = '${now}'`);

    const result = await db.execute(`
      UPDATE tasks
      SET ${updates.join(', ')}
      WHERE id = ${id}
      RETURNING *
    `);

    if (result.rows.length === 0) {
      return NextResponse.json({ error: '任务不存在' }, { status: 404 });
    }

    return NextResponse.json({
      message: '任务更新成功',
      task: result.rows[0],
    }, { status: 200 });
  } catch (error) {
    console.error('更新任务失败:', error);
    return NextResponse.json(
      { error: '更新任务失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

// 删除任务
export async function DELETE(request: NextRequest) {
  try {
    // 确保所有表存在
    await ensureAllTables();

    const authHeader = request.headers.get('authorization');
    const userId = authHeader?.split(' ')[1];

    if (!userId) {
      return NextResponse.json({ error: '未授权访问' }, { status: 401 });
    }

    // 验证是否是管理员
    const db = await getDb();
    const userResult = await db.execute(`SELECT email FROM users WHERE id = ${userId}`);

    if (!userResult || userResult.rows.length === 0) {
      return NextResponse.json({ error: '用户不存在' }, { status: 404 });
    }

    const userEmail = userResult.rows[0].email as string;
    if (!ADMIN_EMAILS.includes(userEmail)) {
      return NextResponse.json({ error: '权限不足，仅管理员可删除任务' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: '任务ID不能为空' }, { status: 400 });
    }

    await db.execute(`DELETE FROM tasks WHERE id = ${id}`);

    return NextResponse.json({ message: '任务删除成功' }, { status: 200 });
  } catch (error) {
    console.error('删除任务失败:', error);
    return NextResponse.json(
      { error: '删除任务失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
