import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ reviewId: string }> }
) {
  const { reviewId } = await params;
  try {
    const db = await getDb();
    const id = parseInt(reviewId);
    const body = await request.json();
    const { reviewerId, comment } = body;

    if (!reviewerId || isNaN(id)) {
      return NextResponse.json(
        { error: '缺少必要参数' },
        { status: 400 }
      );
    }

    const now = new Date();

    // 开始事务
    await db.execute('BEGIN');

    try {
      // 获取审核记录
      const reviewResult = await db.execute(
        `SELECT * FROM review_queue WHERE id = ${id}`
      );
      const review = reviewResult.rows[0];

      if (!review) {
        await db.execute('ROLLBACK');
        return NextResponse.json(
          { error: '审核记录不存在' },
          { status: 404 }
        );
      }

      // 更新审核队列状态
      await db.execute(`
        UPDATE review_queue
        SET status = 'approved', reviewer_id = ${reviewerId}, reviewed_at = '${now.toISOString()}'
        WHERE id = ${id}
      `);

      // 更新主题状态为已发布
      await db.execute(`
        UPDATE themes
        SET status = 'published'
        WHERE id = ${review.theme_id}
      `);

      // 创建审核结果记录
      await db.execute(`
        INSERT INTO review_results (theme_id, reviewer_id, status, comment, created_at)
        VALUES (${review.theme_id}, ${reviewerId}, 'approved', ${comment ? `'${comment.replace(/'/g, "''")}'` : 'NULL'}, '${now.toISOString()}')
      `);

      await db.execute('COMMIT');

      return NextResponse.json({
        success: true,
        message: '审核通过',
      });
    } catch (error) {
      await db.execute('ROLLBACK');
      throw error;
    }
  } catch (error) {
    console.error('审核通过失败:', error);
    return NextResponse.json(
      { error: '审核通过失败' },
      { status: 500 }
    );
  }
}
