import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../lib/ensure-tables';

// PUT: 更新弹窗
export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await ensureAllTables();
    const db = await getDb();
    const { id } = await params;
    const popupId = parseInt(id);
    const body = await request.json();
    const { title, content, content_type, type, is_active, show_once, start_time, end_time, priority } = body;

    // 验证弹窗是否存在
    const checkPopup = await db.execute(`SELECT id FROM popups WHERE id = ${popupId}`);
    if (checkPopup.rows.length === 0) {
      return NextResponse.json({ error: '弹窗不存在' }, { status: 404 });
    }

    // 构建 SQL 更新语句
    const updates: string[] = [];
    if (title !== undefined) updates.push(`title = '${title.replace(/'/g, "''")}'`);
    if (content !== undefined) updates.push(`content = '${content.replace(/'/g, "''")}'`);
    if (content_type !== undefined) updates.push(`content_type = '${content_type}'`);
    if (type !== undefined) updates.push(`type = '${type}'`);
    if (is_active !== undefined) updates.push(`is_active = ${is_active}`);
    if (show_once !== undefined) updates.push(`show_once = ${show_once}`);
    if (start_time !== undefined) updates.push(`start_time = ${start_time ? `'${start_time}'` : 'NULL'}`);
    if (end_time !== undefined) updates.push(`end_time = ${end_time ? `'${end_time}'` : 'NULL'}`);
    if (priority !== undefined) updates.push(`priority = ${priority}`);
    updates.push(`updated_at = NOW()`);

    const result = await db.execute(`
      UPDATE popups
      SET ${updates.join(', ')}
      WHERE id = ${popupId}
      RETURNING *
    `);

    return NextResponse.json({ popup: result.rows[0] }, { status: 200 });
  } catch (error) {
    console.error('更新弹窗失败:', error);
    return NextResponse.json(
      { error: '更新弹窗失败', message: error instanceof Error ? error.message : '未知错误' },
      { status: 500 }
    );
  }
}
