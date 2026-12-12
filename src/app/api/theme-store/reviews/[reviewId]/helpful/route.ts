import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

/**
 * POST /api/theme-store/reviews/[reviewId]/helpful
 * 标记评价有帮助
 */
export async function POST(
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

    // 检查评价是否存在
    const reviewResult = await db.execute(
      `SELECT id FROM theme_reviews WHERE id = ${id}`
    );

    if (reviewResult.rows.length === 0) {
      return NextResponse.json(
        { error: '评价不存在' },
        { status: 404 }
      );
    }

    // 这里应该有一个 helpful_records 表来记录谁点了有帮助
    // 简化版本直接增加计数（允许重复点击）
    const result = await db.execute(`
      UPDATE theme_reviews
      SET helpful_count = helpful_count + 1
      WHERE id = ${id}
      RETURNING *
    `);

    return NextResponse.json({
      success: true,
      review: result.rows[0],
      message: '标记成功',
    });
  } catch (error) {
    console.error('标记评价失败:', error);
    return NextResponse.json(
      { error: '标记评价失败' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/theme-store/reviews/[reviewId]/helpful
 * 取消标记评价有帮助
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

    const result = await db.execute(`
      UPDATE theme_reviews
      SET helpful_count = GREATEST(0, helpful_count - 1)
      WHERE id = ${id}
      RETURNING *
    `);

    return NextResponse.json({
      success: true,
      review: result.rows[0],
      message: '取消标记成功',
    });
  } catch (error) {
    console.error('取消标记评价失败:', error);
    return NextResponse.json(
      { error: '取消标记评价失败' },
      { status: 500 }
    );
  }
}
