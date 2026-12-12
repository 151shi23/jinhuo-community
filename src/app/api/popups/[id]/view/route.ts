import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../../lib/ensure-tables';

// POST: 记录用户已查看弹窗
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await ensureAllTables();
    const db = await getDb();
    const { id } = await params;
    const popupId = parseInt(id);
    const { userId } = await request.json();

    if (!userId) {
      return NextResponse.json({ error: '缺少用户ID' }, { status: 400 });
    }

    // 验证弹窗是否存在
    const checkPopup = await db.execute(`SELECT id FROM popups WHERE id = ${popupId}`);
    if (checkPopup.rows.length === 0) {
      return NextResponse.json({ error: '弹窗不存在' }, { status: 404 });
    }

    // 使用 ON CONFLICT DO NOTHING 避免重复插入
    await db.execute(`
      INSERT INTO popup_views (popup_id, user_id, viewed_at)
      VALUES (${popupId}, ${userId}, NOW())
      ON CONFLICT (popup_id, user_id) DO NOTHING
    `);

    return NextResponse.json({ message: '记录成功' }, { status: 200 });
  } catch (error) {
    console.error('记录弹窗查看失败:', error);
    return NextResponse.json(
      { error: '记录失败', message: error instanceof Error ? error.message : '未知错误' },
      { status: 500 }
    );
  }
}
