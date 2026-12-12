import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

/**
 * DELETE /api/theme-store/reviews/[reviewId]
 * 删除主题评价
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ reviewId: string }> }
) {
  const { reviewId } = await params;
  try {
    const db = await getDb();
    const id = parseInt(reviewId);
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    if (!userId || isNaN(id)) {
      return NextResponse.json(
        { error: '缺少必要参数' },
        { status: 400 }
      );
    }

    // 检查是否是评价作者
    const reviewResult = await db.execute(
      `SELECT user_id FROM theme_reviews WHERE id = ${id}`
    );

    if (reviewResult.rows.length === 0) {
      return NextResponse.json(
        { error: '评价不存在' },
        { status: 404 }
      );
    }

    if (reviewResult.rows[0].user_id !== parseInt(userId)) {
      return NextResponse.json(
        { error: '无权删除此评价' },
        { status: 403 }
      );
    }

    // 删除评价
    const result = await db.execute(
      `DELETE FROM theme_reviews WHERE id = ${id}`
    );

    if (result.rowCount === 0) {
      return NextResponse.json(
        { error: '删除失败' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: '评价删除成功',
    });
  } catch (error) {
    console.error('删除评价失败:', error);
    return NextResponse.json(
      { error: '删除评价失败' },
      { status: 500 }
    );
  }
}
