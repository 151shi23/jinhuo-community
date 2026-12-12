export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureAllTables } from '../lib/ensure-tables';

/**
 * GET /api/theme-store
 * 获取主题列表（支持筛选、搜索、排序）
 */
export async function GET(request: NextRequest) {
  try {
    // 确保所有表存在
    await ensureAllTables();

    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    // 获取筛选参数
    const type = searchParams.get('type');
    const subType = searchParams.get('subType');
    const rarity = searchParams.get('rarity');
    const category = searchParams.get('category');
    const isFree = searchParams.get('isFree');
    const isOfficial = searchParams.get('isOfficial');
    const creatorId = searchParams.get('creatorId');
    const tags = searchParams.get('tags');
    const search = searchParams.get('search');
    const sortBy = searchParams.get('sortBy') || 'popular'; // popular, newest, rating, price, downloads

    const db = await getDb();

    // 构建WHERE条件
    const conditions = [];

    // 只显示已审核通过的主题
    conditions.push("review_status = 'approved'");

    if (type) {
      conditions.push(`type = '${type.replace(/'/g, "''")}'`);
    }
    if (subType) {
      conditions.push(`sub_type = '${subType.replace(/'/g, "''")}'`);
    }
    if (rarity) {
      conditions.push(`rarity = '${rarity.replace(/'/g, "''")}'`);
    }
    if (category) {
      conditions.push(`category = '${category.replace(/'/g, "''")}'`);
    }
    if (isFree === 'true') {
      conditions.push("price = 0");
    }
    if (isOfficial === 'true') {
      conditions.push("is_official = TRUE");
    }
    if (creatorId) {
      conditions.push(`creator_id = ${parseInt(creatorId)}`);
    }
    if (search) {
      conditions.push(`(name ILIKE '%${search.replace(/'/g, "''")}%' OR description ILIKE '%${search.replace(/'/g, "''")}%')`);
    }

    // 标签筛选
    if (tags) {
      const tagArray = tags.split(',').map(t => t.trim());
      const tagConditions = tagArray.map(tag => `'${tag.replace(/'/g, "''")}'`);
      conditions.push(`tags && ARRAY[${tagConditions.join(', ')}]`);
    }

    // 构建ORDER BY
    let orderBy = '';
    switch (sortBy) {
      case 'newest':
        orderBy = 'ORDER BY created_at DESC';
        break;
      case 'rating':
        orderBy = 'ORDER BY rating DESC';
        break;
      case 'price':
        orderBy = 'ORDER BY price ASC';
        break;
      case 'downloads':
        orderBy = 'ORDER BY downloads DESC';
        break;
      case 'popular':
      default:
        // 综合热度：下载量 + 购买量 * 2 + 评分 * 10
        orderBy = 'ORDER BY (downloads + purchases * 2 + rating * 10) DESC';
        break;
    }

    // 构建SQL查询
    const whereClause = conditions.length > 0 ? 'WHERE ' + conditions.join(' AND ') : '';
    const sql = `
      SELECT
        id, name, description, type, sub_type, rarity, category, tags,
        price, price_tier, creator_id, creator_name, creator_level, is_official,
        preview_urls, target, downloads, purchases, rating, rating_count, created_at,
        metadata
      FROM themes
      ${whereClause}
      ${orderBy}
    `;

    const result = await db.execute(sql);
    const themeList = result.rows;

    // 如果提供了userId，添加拥有和装备状态
    if (userId) {
      // 获取用户拥有的主题
      const ownershipResult = await db.execute(
        `SELECT theme_id FROM theme_ownership WHERE user_id = ${parseInt(userId)} AND is_active = true`
      );
      const ownedThemeIds = new Set(ownershipResult.rows.map((r: any) => r.theme_id));

      // 获取用户已装备的主题
      const equippedResult = await db.execute(
        `SELECT theme_id FROM theme_equipments WHERE user_id = ${parseInt(userId)} AND unequipped_at IS NULL`
      );
      const equippedThemeIds = new Set(equippedResult.rows.map((r: any) => r.theme_id));

      // 添加状态
      const themeListWithStatus = themeList.map((theme: any) => ({
        ...theme,
        owned: ownedThemeIds.has(theme.id),
        equipped: equippedThemeIds.has(theme.id),
      }));

      return NextResponse.json({
        success: true,
        themes: themeListWithStatus,
        total: themeListWithStatus.length,
      });
    }

    return NextResponse.json({
      success: true,
      themes: themeList,
      total: themeList.length,
    });
  } catch (error) {
    console.error('获取主题列表失败:', error);
    return NextResponse.json(
      { error: '获取主题列表失败' },
      { status: 500 }
    );
  }
}

/**
 * GET /api/theme-store/stats
 * 获取主题统计信息
 */
export async function POST(request: NextRequest) {
  try {
    const db = await getDb();

    // 获取总体统计
    const totalStatsResult = await db.execute(`
      SELECT
        COUNT(*) as total,
        SUM(downloads) as total_downloads,
        SUM(purchases) as total_purchases
      FROM themes
      WHERE review_status = 'approved'
    `);
    const totalStats = totalStatsResult.rows[0];

    // 获取稀有度分布
    const rarityStatsResult = await db.execute(`
      SELECT
        rarity,
        COUNT(*) as count
      FROM themes
      WHERE review_status = 'approved'
      GROUP BY rarity
    `);
    const rarityDistribution = rarityStatsResult.rows;

    // 获取类型分布
    const typeStatsResult = await db.execute(`
      SELECT
        type,
        COUNT(*) as count
      FROM themes
      WHERE review_status = 'approved'
      GROUP BY type
    `);
    const typeDistribution = typeStatsResult.rows;

    // 获取创作者统计
    const creatorStatsResult = await db.execute(`
      SELECT COUNT(*) as total_creators
      FROM creator_stats
    `);
    const creatorStats = creatorStatsResult.rows[0];

    return NextResponse.json({
      success: true,
      stats: {
        totalThemes: parseInt(String((totalStats as any).total || '0')) || 0,
        totalDownloads: parseInt(String((totalStats as any).total_downloads || '0')) || 0,
        totalPurchases: parseInt(String((totalStats as any).total_purchases || '0')) || 0,
        totalCreators: parseInt(String((creatorStats as any).total_creators || '0')) || 0,
        rarityDistribution,
        typeDistribution,
      },
    });
  } catch (error) {
    console.error('获取主题统计失败:', error);
    return NextResponse.json(
      { error: '获取主题统计失败' },
      { status: 500 }
    );
  }
}
