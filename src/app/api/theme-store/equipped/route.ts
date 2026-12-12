export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { Validator } from '@/lib/security';

/**
 * GET /api/theme-store/equipped
 * 获取用户已装备的主题（返回格式化的 metadata/css 数据）
 */
export async function GET(request: NextRequest) {
  try {
    const db = await getDb();
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    if (!userId || !Validator.isPositiveInteger(userId)) {
      return NextResponse.json(
        { error: '缺少或无效的用户ID' },
        { status: 400 }
      );
    }
    const safeUserId = Validator.parsePositiveInt(userId);

    // 从 theme_equipments 查询已装备的主题
    const equippedResult = await db.execute(`
      SELECT
        e.id as equipment_id,
        e.theme_id,
        e.target,
        e.priority,
        e.equipped_at,
        o.source,
        o.expires_at,
        t.name as theme_name,
        t.type as theme_type,
        t.sub_type as theme_sub_type,
        t.metadata,
        t.preview_urls,
        t.rarity
      FROM theme_equipments e
      INNER JOIN themes t ON t.id = e.theme_id
      LEFT JOIN theme_ownership o ON o.id = e.ownership_id
      WHERE e.user_id = ${safeUserId} AND e.unequipped_at IS NULL
      ORDER BY e.priority DESC, t.type, t.sub_type
    `);

    const themes = equippedResult.rows.map((row: any) => {
      // 解析 metadata
      let metadata: any = row.metadata;
      if (typeof metadata === 'string') {
        try { metadata = JSON.parse(metadata); } catch { metadata = {}; }
      }
      if (!metadata) metadata = {};

      // 检查所有权是否过期
      let isExpiredTrial = false;
      if (row.expires_at) {
        isExpiredTrial = new Date(row.expires_at as string) < new Date();
      }

      return {
        themeId: Number(row.theme_id),
        themeName: row.theme_name,
        themeType: row.theme_type,
        themeSubType: row.theme_sub_type,
        target: row.target,
        priority: row.priority,
        isTrial: row.source === 'trial',
        isExpiredTrial,
        trialEndsAt: row.expires_at,
        metadata,
        css: metadata.css || '',
        keyframes: metadata.keyframes || '',
        svg: metadata.svg || '',
        gifs: metadata.gifs || [],
        variables: metadata.variables || {},
        previewUrls: row.preview_urls,
        rarity: row.rarity,
      };
    });

    return NextResponse.json({
      success: true,
      themes,
      total: themes.length,
    });
  } catch (error) {
    console.error('获取已装备主题失败:', error);
    return NextResponse.json(
      { error: '获取已装备主题失败' },
      { status: 500 }
    );
  }
}
