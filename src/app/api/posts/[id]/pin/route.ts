import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../../lib/ensure-tables';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';

/**
 * 置顶/取消置顶帖子
 * POST /api/posts/[id]/pin
 * Body: { userId: number, pinned: boolean }
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureAllTables();

    const { id: postId } = await params;
    const body = await request.json();
    const { userId, pinned } = body;

    if (!userId) {
      return NextResponse.json(
        { error: '未授权访问' },
        { status: 401 }
      );
    }

    const db = await getDb();

    // 验证用户是否是管理员
    const userResult = await db.execute(
      `SELECT email FROM users WHERE id = ${parseInt(userId as string)}`
    );

    if (!userResult || userResult.rows.length === 0) {
      return NextResponse.json(
        { error: '用户不存在' },
        { status: 404 }
      );
    }

    const userEmail = userResult.rows[0]?.email as string;
    if (!ADMIN_EMAILS.includes(userEmail)) {
      return NextResponse.json(
        { error: '权限不足，仅管理员可以置顶帖子' },
        { status: 403 }
      );
    }

    // 检查帖子是否存在
    const postResult = await db.execute(
      `SELECT id FROM posts WHERE id = ${parseInt(postId)}`
    );

    if (!postResult || postResult.rows.length === 0) {
      return NextResponse.json(
        { error: '帖子不存在' },
        { status: 404 }
      );
    }

    // 更新置顶状态
    await db.execute(
      `UPDATE posts SET is_pinned = ${pinned}, updated_at = NOW() WHERE id = ${parseInt(postId)}`
    );

    return NextResponse.json({
      success: true,
      message: pinned ? '帖子已置顶' : '帖子已取消置顶',
      isPinned: pinned,
    });
  } catch (error) {
    console.error('置顶帖子失败:', error);
    return NextResponse.json(
      { error: '置顶帖子失败' },
      { status: 500 }
    );
  }
}
