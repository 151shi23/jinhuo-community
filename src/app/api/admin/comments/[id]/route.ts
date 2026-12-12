import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';

// 管理员邮箱列表
const ADMIN_EMAILS = [
  'admin1@example.com',
  'admin2@example.com',
  'superadmin@example.com',
  'admin3@example.com',
];

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureAllTables();

    const { id: commentId } = await params;
    const searchParams = request.nextUrl.searchParams;
    const adminId = searchParams.get('adminId');

    if (!adminId) {
      return NextResponse.json(
        { error: '缺少管理员ID' },
        { status: 400 }
      );
    }

    const db = await getDb();

    // 验证操作者是否是管理员
    const adminResult = await db.execute(
      `SELECT email FROM users WHERE id = ${parseInt(adminId)}`
    );

    if (!adminResult || adminResult.rows.length === 0) {
      return NextResponse.json(
        { error: '操作者不存在' },
        { status: 404 }
      );
    }

    const adminEmail = adminResult.rows[0].email as string;

    if (!ADMIN_EMAILS.includes(adminEmail)) {
      return NextResponse.json(
        { error: '只有管理员可以删除评论' },
        { status: 403 }
      );
    }

    // 检查评论是否存在
    const commentResult = await db.execute(
      `SELECT * FROM post_comments WHERE id = ${parseInt(commentId)}`
    );

    if (!commentResult || commentResult.rows.length === 0) {
      return NextResponse.json(
        { error: '评论不存在' },
        { status: 404 }
      );
    }

    // 删除评论
    await db.execute(
      `DELETE FROM post_comments WHERE id = ${parseInt(commentId)}`
    );

    // 更新帖子的评论数
    const comment = commentResult.rows[0];
    await db.execute(
      `UPDATE posts SET comments_count = comments_count - 1 WHERE id = ${comment.post_id}`
    );

    return NextResponse.json({
      success: true,
      message: '评论已删除',
    });
  } catch (error) {
    console.error('删除评论失败:', error);
    return NextResponse.json(
      { error: '删除评论失败' },
      { status: 500 }
    );
  }
}
