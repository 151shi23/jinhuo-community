export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

/**
 * GET /api/theme-store/my-themes
 * 获取用户拥有的主题列表
 */
export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json({
        success: false,
        error: '缺少用户ID'
      }, { status: 400 });
    }

    const db = await getDb();

    // 从 theme_ownership 获取用户拥有的主题，关联 theme_equipments 获取装备状态
    const result = await db.execute(`
      SELECT
        o.id as ownership_id,
        o.theme_id,
        o.source,
        o.acquired_at,
        o.expires_at,
        o.is_active,
        e.id as equipment_id,
        e.target as equip_target,
        e.priority as equip_priority,
        e.equipped_at,
        e.unequipped_at,
        t.name,
        t.description,
        t.type,
        t.sub_type,
        t.rarity,
        t.category,
        t.tags,
        t.price,
        t.price_tier,
        t.creator_name,
        t.is_official,
        t.review_status,
        t.preview_urls,
        t.downloads,
        t.purchases,
        t.rating,
        t.rating_count
      FROM theme_ownership o
      INNER JOIN themes t ON t.id = o.theme_id
      LEFT JOIN theme_equipments e ON e.ownership_id = o.id AND e.unequipped_at IS NULL
      WHERE o.user_id = ${parseInt(userId)} AND o.is_active = true
      ORDER BY o.acquired_at DESC
    `);

    const themes = result.rows.map((row: any) => ({
      id: row.theme_id,
      name: row.name,
      description: row.description,
      type: row.type,
      subType: row.sub_type,
      rarity: row.rarity,
      category: row.category,
      tags: row.tags,
      price: parseFloat(String(row.price || 0)),
      priceTier: row.price_tier,
      creatorName: row.creator_name,
      isOfficial: row.is_official,
      reviewStatus: row.review_status,
      previewUrls: row.preview_urls || [],
      downloads: parseInt(String(row.downloads || 0)),
      purchases: parseInt(String(row.purchases || 0)),
      rating: parseFloat(String(row.rating || 0)),
      ratingCount: parseInt(String(row.rating_count || 0)),
      isOwned: true,
      isEquipped: row.equipment_id !== null,
      source: row.source,
      acquiredAt: row.acquired_at,
      expiresAt: row.expires_at,
      equipTarget: row.equip_target,
      equipPriority: row.equip_priority,
      equippedAt: row.equipped_at,
    }));

    return NextResponse.json({
      success: true,
      themes,
      count: themes.length,
    });
  } catch (error) {
    console.error('获取用户主题列表失败:', error);
    return NextResponse.json({
      success: false,
      error: '获取用户主题列表失败',
      details: error instanceof Error ? error.message : String(error),
    }, { status: 500 });
  }
}
