export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

/**
 * GET /api/theme-store/reviews
 * 获取主题评价列表
 */
export async function GET(request: NextRequest) {
  try {
    const db = await getDb();
    const { searchParams } = new URL(request.url);
    const themeId = searchParams.get('themeId');
    const userId = searchParams.get('userId');
    const sortBy = searchParams.get('sortBy') || 'created_at'; // created_at, rating, helpful

    if (!themeId) {
      return NextResponse.json(
        { error: '缺少主题ID' },
        { status: 400 }
      );
    }

    // 构建排序子句
    let orderByClause = 'ORDER BY tr.created_at DESC';
    if (sortBy === 'rating') {
      orderByClause = 'ORDER BY tr.rating DESC, tr.created_at DESC';
    } else if (sortBy === 'helpful') {
      orderByClause = 'ORDER BY tr.helpful_count DESC, tr.created_at DESC';
    }

    // 检查当前数据库和表
    const dbCheck = await db.execute(`SELECT current_database() as current_db`);
    const tableCheck = await db.execute(`
      SELECT table_name FROM information_schema.tables
      WHERE table_name = 'theme_reviews'
    `);

    if (!tableCheck.rows || tableCheck.rows.length === 0) {
      const allTablesResult = await db.execute(`SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name`);
      return NextResponse.json(
        {
          error: 'theme_reviews 表不存在',
          currentDatabase: dbCheck.rows[0],
          tableCheck: tableCheck.rows,
          themeTables: (await db.execute(`SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name LIKE 'theme_%' ORDER BY table_name`)).rows,
          allTablesCount: allTablesResult.rows.length,
          allTables: allTablesResult.rows.slice(0, 20) // 只返回前20个表名
        },
        { status: 500 }
      );
    }

    // 获取评价列表
    let reviewsResult: any;
    try {
      reviewsResult = await db.execute(`
        SELECT
          tr.*
        FROM theme_reviews tr
        WHERE tr.theme_id = ${themeId}
        ${orderByClause}
      `);
    } catch (err) {
      return NextResponse.json(
        { error: '查询评价列表失败', details: String(err) },
        { status: 500 }
      );
    }

    const reviews = reviewsResult.rows;

    // 计算平均评分
    const avgRatingResult = await db.execute(`
      SELECT
        COUNT(*) as total,
        AVG(rating) as avg_rating,
        COUNT(*) FILTER (WHERE rating >= 5) as five_star,
        COUNT(*) FILTER (WHERE rating >= 4 AND rating < 5) as four_star,
        COUNT(*) FILTER (WHERE rating >= 3 AND rating < 4) as three_star,
        COUNT(*) FILTER (WHERE rating >= 2 AND rating < 3) as two_star,
        COUNT(*) FILTER (WHERE rating >= 1 AND rating < 2) as one_star
      FROM theme_reviews
      WHERE theme_id = ${themeId}
    `);

    const stats = avgRatingResult.rows[0];

    // 如果提供了userId，检查用户是否已评价
    let userReview = null;
    if (userId) {
      const userReviewResult = await db.execute(
        `SELECT * FROM theme_reviews WHERE user_id = ${userId} AND theme_id = ${themeId}`
      );
      if (userReviewResult.rows.length > 0) {
        userReview = userReviewResult.rows[0];
      }
    }

    return NextResponse.json({
      success: true,
      reviews,
      stats: {
        total: parseInt(String((stats as any).total || '0')),
        avgRating: parseFloat(String((stats as any).avg_rating || '0')).toFixed(1),
        distribution: {
          fiveStar: parseInt(String((stats as any).five_star || '0')),
          fourStar: parseInt(String((stats as any).four_star || '0')),
          threeStar: parseInt(String((stats as any).three_star || '0')),
          twoStar: parseInt(String((stats as any).two_star || '0')),
          oneStar: parseInt(String((stats as any).one_star || '0')),
        },
      },
      userReview,
    });
  } catch (error) {
    console.error('获取评价列表失败:', error);
    return NextResponse.json(
      { error: '获取评价列表失败' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/theme-store/reviews
 * 添加主题评价
 */
  export async function POST(request: NextRequest) {
  try {
    const db = await getDb();
    const body = await request.json();
    const { userId, themeId, rating, comment, images } = body;

    if (!userId || !themeId || !rating) {
      return NextResponse.json(
        { error: '缺少必要参数' },
        { status: 400 }
      );
    }

    if (rating < 1 || rating > 5) {
      return NextResponse.json(
        { error: '评分必须在1-5之间' },
        { status: 400 }
      );
    }

    // 检查用户是否已评价
    const existsResult = await db.execute(
      `SELECT id FROM theme_reviews WHERE user_id = ${userId} AND theme_id = ${themeId}`
    );

    if (existsResult.rows.length > 0) {
      return NextResponse.json(
        { error: '您已经评价过该主题' },
        { status: 400 }
      );
    }

    // 获取用户名
    let userName = '匿名用户';
    try {
      const userResult = await db.execute(`SELECT username FROM users WHERE id = ${userId}`);
      if (userResult.rows.length > 0) {
        userName = String((userResult.rows[0] as any).username || '匿名用户');
      }
    } catch (err) {
      console.warn('获取用户名失败，使用默认值:', err);
    }

    // 添加评价
    const result = await db.execute(`
      INSERT INTO theme_reviews (user_id, theme_id, user_name, rating, comment, images, helpful_count, created_at)
      VALUES (
        ${userId},
        ${themeId},
        '${userName.replace(/'/g, "''")}',
        ${rating},
        ${comment ? `'${comment.replace(/'/g, "''")}'` : 'NULL'},
        ${images ? `'${JSON.stringify(images).replace(/'/g, "''")}'` : 'NULL'},
        0,
        NOW()
      )
      RETURNING *
    `);

    return NextResponse.json({
      success: true,
      review: result.rows[0],
      message: '评价成功',
    });
  } catch (error) {
    console.error('添加评价失败:', error);
    return NextResponse.json(
      { error: '添加评价失败' },
      { status: 500 }
    );
  }
}
