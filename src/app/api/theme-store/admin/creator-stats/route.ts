export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

/**
 * GET /api/theme-store/admin/creator-stats
 * 获取创作者统计
 */
export async function GET(request: NextRequest) {
  try {
    const db = await getDb();
    const { searchParams } = new URL(request.url);
    const creatorId = searchParams.get('creatorId');

    if (!creatorId) {
      return NextResponse.json(
        { error: '缺少创作者ID' },
        { status: 400 }
      );
    }

    // 获取创作者基本信息
    const creatorResult = await db.execute(
      `SELECT * FROM creator_stats WHERE creator_id = ${creatorId}`
    );
    const creator = creatorResult.rows[0];

    // 获取收益记录
    const revenueResult = await db.execute(`
      SELECT * FROM revenue_records
      WHERE creator_id = ${creatorId}
      ORDER BY created_at DESC
      LIMIT 50
    `);

    // 获取主题列表
    const themesResult = await db.execute(`
      SELECT
        id,
        name,
        type,
        price,
        download_count,
        purchase_count,
        rating,
        status,
        created_at
      FROM themes
      WHERE creator_id = ${creatorId}
      ORDER BY created_at DESC
    `);

    // 计算本月收益
    const currentMonth = new Date();
    const firstDayOfMonth = new Date(currentMonth.getFullYear(), currentMonth.getMonth(), 1);

    const monthlyRevenueResult = await db.execute(`
      SELECT SUM(amount) as total
      FROM revenue_records
      WHERE creator_id = ${creatorId}
        AND created_at >= '${firstDayOfMonth.toISOString()}'
    `);

    // 计算本周收益
    const currentWeek = new Date();
    const firstDayOfWeek = new Date(currentWeek);
    firstDayOfWeek.setDate(currentWeek.getDate() - currentWeek.getDay());

    const weeklyRevenueResult = await db.execute(`
      SELECT SUM(amount) as total
      FROM revenue_records
      WHERE creator_id = ${creatorId}
        AND created_at >= '${firstDayOfWeek.toISOString()}'
    `);

    // 获取待审核主题数
    const pendingReviewResult = await db.execute(`
      SELECT COUNT(*) as count
      FROM review_queue rq
      INNER JOIN themes t ON rq.theme_id = t.id
      WHERE t.creator_id = ${creatorId} AND rq.status = 'pending'
    `);

    // 获取提现记录
    const withdrawalResult = await db.execute(`
      SELECT * FROM withdrawal_requests
      WHERE creator_id = ${creatorId}
      ORDER BY created_at DESC
      LIMIT 20
    `);

    return NextResponse.json({
      success: true,
      creator: {
        ...creator,
        level: getCreatorLevel(Number(creator?.total_earnings || 0)),
      },
      revenueRecords: revenueResult.rows,
      themes: themesResult.rows,
      stats: {
        totalThemes: themesResult.rows.length,
        publishedThemes: themesResult.rows.filter((t: any) => t.status === 'published').length,
        pendingReview: parseInt(String(pendingReviewResult.rows[0]?.count || '0')),
        monthlyRevenue: parseFloat(String(monthlyRevenueResult.rows[0]?.total || '0')),
        weeklyRevenue: parseFloat(String(weeklyRevenueResult.rows[0]?.total || '0')),
      },
      withdrawals: withdrawalResult.rows,
    });
  } catch (error) {
    console.error('获取创作者统计失败:', error);
    return NextResponse.json(
      { error: '获取创作者统计失败' },
      { status: 500 }
    );
  }
}

/**
 * GET /api/theme-store/admin/creator-stats/all
 * 获取所有创作者统计
 */
export async function getAllCreators(request: NextRequest) {
  try {
    const db = await getDb();
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const sortBy = searchParams.get('sortBy') || 'total_earnings'; // total_earnings, total_sales, upload_count
    const offset = (page - 1) * limit;

    // 构建排序子句
    let orderByClause = 'ORDER BY total_earnings DESC';
    if (sortBy === 'total_sales') {
      orderByClause = 'ORDER BY total_sales DESC';
    } else if (sortBy === 'upload_count') {
      orderByClause = 'ORDER BY upload_count DESC';
    }

    const result = await db.execute(`
      SELECT
        cs.*,
        u.username,
        u.avatar_url,
        u.level as user_level,
        u.created_at as joined_at
      FROM creator_stats cs
      INNER JOIN users u ON cs.creator_id = u.id
      ${orderByClause}
      LIMIT ${limit} OFFSET ${offset}
    `);

    const countResult = await db.execute(
      `SELECT COUNT(*) as total FROM creator_stats`
    );

    return NextResponse.json({
      success: true,
      creators: result.rows.map((creator: any) => ({
        ...creator,
        level: getCreatorLevel(Number(creator.total_earnings || 0)),
      })),
      pagination: {
        page,
        limit,
        total: parseInt(String(countResult.rows[0]?.total || '0')),
        totalPages: Math.ceil(parseInt(String(countResult.rows[0]?.total || '0')) / limit),
      },
    });
  } catch (error) {
    console.error('获取所有创作者统计失败:', error);
    return NextResponse.json(
      { error: '获取所有创作者统计失败' },
      { status: 500 }
    );
  }
}

/**
 * 获取创作者等级
 */
function getCreatorLevel(totalEarnings: number): string {
  if (totalEarnings >= 20000) return 'top';
  if (totalEarnings >= 5000) return 'advanced';
  if (totalEarnings >= 1000) return 'intermediate';
  return 'beginner';
}
