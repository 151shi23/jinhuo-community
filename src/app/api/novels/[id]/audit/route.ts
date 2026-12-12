import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureNovelTables } from '@/lib/db-novel';

/**
 * POST /api/novels/[id]/audit
 * 审核小说（通过/拒绝）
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
    const { action, reason } = body;

    if (!action || !['approve', 'reject'].includes(action)) {
      return NextResponse.json({ success: false, error: '无效的审核操作' }, { status: 400 });
    }

    // 获取小说信息
    const novelResult = await db.execute(`
      SELECT * FROM novels WHERE id = ${novelId}
    `);

    if (novelResult.rows.length === 0) {
      return NextResponse.json({ success: false, error: '小说不存在' }, { status: 404 });
    }

    const novel = novelResult.rows[0] as any;

    // 检查状态
    if (novel.status === 'published') {
      return NextResponse.json({ success: false, error: '小说已发布，无需审核' }, { status: 400 });
    }

    if (novel.status === 'rejected') {
      return NextResponse.json({ success: false, error: '小说已被拒绝，如需重新审核请联系管理员' }, { status: 400 });
    }

    // 更新状态
    const newStatus = action === 'approve' ? 'published' : 'rejected';
    const auditRemark = reason || (action === 'approve' ? '审核通过' : '审核拒绝');

    await db.execute(`
      UPDATE novels 
      SET status = '${newStatus}', 
          audit_remark = '${auditRemark.replace(/'/g, "''")}',
          audited_at = CURRENT_TIMESTAMP
      WHERE id = ${novelId}
    `);

    return NextResponse.json({
      success: true,
      message: action === 'approve' ? '审核通过' : '审核拒绝',
      novelId,
      status: newStatus
    });
  } catch (error) {
    console.error('审核小说失败:', error);
    return NextResponse.json({ success: false, error: '服务器错误' }, { status: 500 });
  }
}
