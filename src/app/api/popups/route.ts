export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../lib/ensure-tables';

// GET: 获取所有弹窗（管理员用）或获取当前应该显示的弹窗（前端用）
export async function GET(request: NextRequest) {
  try {
    await ensureAllTables();
    const db = await getDb();
    const searchParams = request.nextUrl.searchParams;
    const userId = searchParams.get('userId');

    // 如果有 userId，则返回当前应该显示的弹窗（前端用）
    if (userId) {
      const now = new Date().toISOString();

      // 查询当前时间应该显示的弹窗
      const result = await db.execute(`
        SELECT p.*,
          CASE WHEN pv.user_id IS NOT NULL THEN TRUE ELSE FALSE END as viewed
        FROM popups p
        LEFT JOIN popup_views pv ON p.id = pv.popup_id AND pv.user_id = ${userId}
        WHERE p.is_active = TRUE
          AND (p.start_time IS NULL OR p.start_time <= '${now}')
          AND (p.end_time IS NULL OR p.end_time >= '${now}')
        ORDER BY p.priority DESC, p.created_at ASC
      `);

      // 过滤掉已查看且 show_once = TRUE 的弹窗
      const activePopups = result.rows.filter((popup: any) => {
        return !(popup.show_once && popup.viewed);
      });

      return NextResponse.json({ popups: activePopups }, { status: 200 });
    }

    // 否则返回所有弹窗（管理员用）
    const result = await db.execute(`
      SELECT
        p.id,
        p.title,
        p.content,
        p.content_type,
        p.type,
        p.is_active,
        p.show_once,
        p.start_time,
        p.end_time,
        p.priority,
        p.created_at,
        p.updated_at,
        p.created_by,
        u.email as created_by_email
      FROM popups p
      LEFT JOIN users u ON p.created_by = u.id
      ORDER BY p.priority DESC, p.created_at DESC
    `);

    return NextResponse.json({ popups: result.rows }, { status: 200 });
  } catch (error) {
    console.error('获取弹窗失败:', error);
    return NextResponse.json(
      { error: '获取弹窗失败', message: error instanceof Error ? error.message : '未知错误' },
      { status: 500 }
    );
  }
}

// POST: 创建新弹窗
export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();
    const db = await getDb();
    const body = await request.json();
    const { title, content, content_type = 'text', type = 'info', is_active = true, show_once = false, start_time, end_time, priority = 0, userId } = body;

    if (!title || !content) {
      return NextResponse.json({ error: '标题和内容不能为空' }, { status: 400 });
    }

    const result = await db.execute(`
      INSERT INTO popups (title, content, content_type, type, is_active, show_once, start_time, end_time, priority, created_by)
      VALUES ('${title}', '${content.replace(/'/g, "''")}', '${content_type}', '${type}', ${is_active}, ${show_once},
        ${start_time ? `'${start_time}'` : 'NULL'},
        ${end_time ? `'${end_time}'` : 'NULL'},
        ${priority},
        ${userId})
      RETURNING *
    `);

    return NextResponse.json({ popup: result.rows[0] }, { status: 201 });
  } catch (error) {
    console.error('创建弹窗失败:', error);
    return NextResponse.json(
      { error: '创建弹窗失败', message: error instanceof Error ? error.message : '未知错误' },
      { status: 500 }
    );
  }
}

// DELETE: 删除弹窗
export async function DELETE(request: NextRequest) {
  try {
    await ensureAllTables();
    const db = await getDb();
    const searchParams = request.nextUrl.searchParams;
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: '缺少弹窗ID' }, { status: 400 });
    }

    // 先删除相关的视图记录
    await db.execute(`DELETE FROM popup_views WHERE popup_id = ${id}`);

    // 删除弹窗
    const result = await db.execute(`DELETE FROM popups WHERE id = ${id} RETURNING *`);

    if (result.rows.length === 0) {
      return NextResponse.json({ error: '弹窗不存在' }, { status: 404 });
    }

    return NextResponse.json({ message: '删除成功' }, { status: 200 });
  } catch (error) {
    console.error('删除弹窗失败:', error);
    return NextResponse.json(
      { error: '删除弹窗失败', message: error instanceof Error ? error.message : '未知错误' },
      { status: 500 }
    );
  }
}
