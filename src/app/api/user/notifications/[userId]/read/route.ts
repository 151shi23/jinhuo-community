import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';

/**
 * 标记用户所有通知为已读
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    await ensureAllTables();

    const { userId } = await params;
    const uid = parseInt(userId);

    if (isNaN(uid)) {
      return NextResponse.json({ success: false, error: '无效的用户ID' }, { status: 400 });
    }

    const db = await getDb();

    // 检查通知表是否存在
    const checkTable = await db.execute(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_name = 'notifications'
      );
    `);

    if (!checkTable?.rows?.[0]?.exists) {
      return NextResponse.json({ success: true });
    }

    // 标记所有通知为已读
    await db.execute(
      `UPDATE notifications SET is_read = TRUE WHERE user_id = ${uid}`
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('标记通知已读失败:', error);
    return NextResponse.json(
      { success: false, error: '标记通知已读失败' },
      { status: 500 }
    );
  }
}
