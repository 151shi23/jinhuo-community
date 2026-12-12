export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

/**
 * GET /api/theme-store/admin/review-queue
 * 获取审核队列
 */
export async function GET(request: NextRequest) {
  try {
    const db = await getDb();
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') || 'pending'; // pending, processing, approved, rejected
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const offset = (page - 1) * limit;

    const result = await db.execute(`
      SELECT
        rq.*,
        t.name as theme_name,
        t.type as theme_type,
        t.sub_type as theme_sub_type,
        t.price as theme_price,
        u.username as creator_name,
        u.avatar_url as creator_avatar
      FROM review_queue rq
      INNER JOIN themes t ON rq.theme_id = t.id
      INNER JOIN users u ON rq.submitter_id = u.id
      WHERE rq.status = '${status}'
      ORDER BY rq.created_at ASC
      LIMIT ${limit} OFFSET ${offset}
    `);

    const countResult = await db.execute(
      `SELECT COUNT(*) as total FROM review_queue WHERE status = '${status}'`
    );

    return NextResponse.json({
      success: true,
      reviews: result.rows,
      pagination: {
        page,
        limit,
        total: parseInt(String(countResult.rows[0]?.total || '0')),
        totalPages: Math.ceil(parseInt(String(countResult.rows[0]?.total || '0')) / limit),
      },
    });
  } catch (error) {
    console.error('获取审核队列失败:', error);
    return NextResponse.json(
      { error: '获取审核队列失败' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/theme-store/admin/review-queue/[reviewId]/approve
 * 审核通过
 */
export async function approveReview(
  request: NextRequest,
  { params }: { params: { reviewId: string } }
) {
  try {
    const db = await getDb();
    const reviewId = parseInt(params.reviewId);
    const body = await request.json();
    const { reviewerId, comment } = body;

    if (!reviewerId || isNaN(reviewId)) {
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
        `SELECT * FROM review_queue WHERE id = ${reviewId}`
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
        WHERE id = ${reviewId}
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

/**
 * POST /api/theme-store/admin/review-queue/[reviewId]/reject
 * 审核拒绝
 */
export async function rejectReview(
  request: NextRequest,
  { params }: { params: { reviewId: string } }
) {
  try {
    const db = await getDb();
    const reviewId = parseInt(params.reviewId);
    const body = await request.json();
    const { reviewerId, reason } = body;

    if (!reviewerId || isNaN(reviewId)) {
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
        `SELECT * FROM review_queue WHERE id = ${reviewId}`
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
        SET status = 'rejected', reviewer_id = ${reviewerId}, reviewed_at = '${now.toISOString()}'
        WHERE id = ${reviewId}
      `);

      // 更新主题状态为已拒绝
      await db.execute(`
        UPDATE themes
        SET status = 'rejected'
        WHERE id = ${review.theme_id}
      `);

      // 创建审核结果记录
      await db.execute(`
        INSERT INTO review_results (theme_id, reviewer_id, status, comment, created_at)
        VALUES (${review.theme_id}, ${reviewerId}, 'rejected', '${reason.replace(/'/g, "''")}', '${now.toISOString()}')
      `);

      await db.execute('COMMIT');

      return NextResponse.json({
        success: true,
        message: '已拒绝',
      });
    } catch (error) {
      await db.execute('ROLLBACK');
      throw error;
    }
  } catch (error) {
    console.error('审核拒绝失败:', error);
    return NextResponse.json(
      { error: '审核拒绝失败' },
      { status: 500 }
    );
  }
}
