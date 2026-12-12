import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureNovelTables } from '@/lib/db-novel';

/**
 * POST /api/novels/audit/[id]/reject
 * 审核拒绝小说
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureNovelTables();
    const db = await getDb();

    const { id } = await params;
    const novelId = parseInt(id);
    const body = await request.json();
    const { adminId, reason } = body;

    if (!adminId || !reason) {
      return NextResponse.json({ success: false, error: '缺少必填字段' }, { status: 400 });
    }

    // 更新小说审核状态
    await db.execute(`
      UPDATE novels SET
        audit_status = 'rejected',
        audit_reason = '${reason.replace(/'/g, "''")}',
        audited_at = CURRENT_TIMESTAMP,
        audited_by = ${parseInt(adminId)}
      WHERE id = ${novelId}
    `);

    // 记录审核日志
    await db.execute(`
      INSERT INTO novel_audit_records (novel_id, action, reason, admin_id)
      VALUES (${novelId}, 'reject', '${reason.replace(/'/g, "''")}', ${parseInt(adminId)})
    `);

    return NextResponse.json({ success: true, message: '已拒绝' });
  } catch (error) {
    console.error('审核拒绝失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
