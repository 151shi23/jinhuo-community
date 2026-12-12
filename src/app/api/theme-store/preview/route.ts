export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

/**
 * GET /api/theme-store/preview
 * 获取主题预览信息
 */
export async function GET(request: NextRequest) {
  try {
    const db = await getDb();
    const { searchParams } = new URL(request.url);
    const themeId = searchParams.get('themeId');

    if (!themeId) {
      return NextResponse.json(
        { error: '缺少主题ID' },
        { status: 400 }
      );
    }

    const result = await db.execute(`
      SELECT * FROM themes WHERE id = ${themeId}
    `);

    if (result.rows.length === 0) {
      return NextResponse.json(
        { error: '主题不存在' },
        { status: 404 }
      );
    }

    const theme = result.rows[0];

    // 检查是否是付费主题
    if (Number(theme.price) > 0) {
      // 返回部分预览信息
      return NextResponse.json({
        success: true,
        theme: {
          id: theme.id,
          name: theme.name,
          type: theme.type,
          subType: (theme as any).sub_type,
          previewUrls: (theme as any).preview_urls || [],
          description: theme.description,
          tags: theme.tags,
          price: theme.price,
          priceTier: (theme as any).price_tier,
          rarity: theme.rarity,
          creatorName: (theme as any).creator_name,
          creatorId: (theme as any).creator_id,
          creatorLevel: (theme as any).creator_level,
          isOfficial: (theme as any).is_official,
        },
        isPaid: true,
        message: '此主题需要购买后才能完整使用',
      });
    }

    // 免费主题返回完整信息
    // 转换字段名：数据库蛇形命名 -> 前端驼峰命名
    const transformedTheme = {
      ...theme,
      creatorName: (theme as any).creator_name,
      creatorId: (theme as any).creator_id,
      creatorLevel: (theme as any).creator_level,
      isOfficial: (theme as any).is_official,
      reviewStatus: (theme as any).review_status,
      previewUrls: (theme as any).preview_urls || [],
      priceTier: (theme as any).price_tier,
      subType: (theme as any).sub_type,
      ratingCount: (theme as any).rating_count || 0,
    };

    return NextResponse.json({
      success: true,
      theme: transformedTheme,
      isPaid: false,
    });
  } catch (error) {
    console.error('获取主题预览失败:', error);
    return NextResponse.json(
      { error: '获取主题预览失败' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/theme-store/preview/apply
 * 应用主题预览（仅用于本地预览，不保存到数据库）
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { themeId } = body;

    if (!themeId) {
      return NextResponse.json(
        { error: '缺少主题ID' },
        { status: 400 }
      );
    }

    const db = await getDb();
    const result = await db.execute(`
      SELECT * FROM themes WHERE id = ${themeId}
    `);

    if (result.rows.length === 0) {
      return NextResponse.json(
        { error: '主题不存在' },
        { status: 404 }
      );
    }

    const theme = result.rows[0];

    // 转换字段名：数据库蛇形命名 -> 前端驼峰命名
    const transformedTheme = {
      ...theme,
      creatorName: (theme as any).creator_name,
      creatorId: (theme as any).creator_id,
      creatorLevel: (theme as any).creator_level,
      isOfficial: (theme as any).is_official,
      reviewStatus: (theme as any).review_status,
      previewUrls: (theme as any).preview_urls || [],
      priceTier: (theme as any).price_tier,
      subType: (theme as any).sub_type,
      ratingCount: (theme as any).rating_count || 0,
    };

    // 返回完整的主题元数据，用于前端预览
    return NextResponse.json({
      success: true,
      theme: transformedTheme,
      previewData: {
        css: (theme as any).metadata?.css || '',
        variables: (theme as any).metadata?.variables || {},
        svg: (theme as any).metadata?.svg || '',
        gifs: (theme as any).metadata?.gifs || [],
      },
    });
  } catch (error) {
    console.error('应用主题预览失败:', error);
    return NextResponse.json(
      { error: '应用主题预览失败' },
      { status: 500 }
    );
  }
}
