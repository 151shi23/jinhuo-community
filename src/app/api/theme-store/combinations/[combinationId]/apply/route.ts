import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';

/**
 * POST /api/theme-store/combinations/[combinationId]/apply
 * 应用主题组合
 */
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ combinationId: string }> }
) {
  const { combinationId } = await params;
  try {
    const db = await getDb();
    const id = parseInt(combinationId);
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');

    if (!userId || isNaN(id)) {
      return NextResponse.json(
        { error: '缺少必要参数' },
        { status: 400 }
      );
    }

    const safeUserId = parseInt(userId);

    // 获取组合信息
    const combinationResult = await db.execute(
      `SELECT * FROM theme_combinations WHERE id = ${id} AND user_id = ${safeUserId}`
    );
    const combination = combinationResult.rows[0];

    if (!combination) {
      return NextResponse.json(
        { error: '主题组合不存在' },
        { status: 404 }
      );
    }

    // 卸载用户所有当前装备
    await db.execute(`
      UPDATE theme_equipments SET unequipped_at = NOW(), updated_at = NOW()
      WHERE user_id = ${safeUserId} AND unequipped_at IS NULL
    `);

    // 获取主题信息
    const themesResult = await db.execute(`
      SELECT * FROM themes WHERE id = ANY(ARRAY[${(combination as any).theme_ids.join(',')}])
    `);
    const themes = themesResult.rows;

    // 批量装备主题
    for (let i = 0; i < themes.length; i++) {
      const theme = themes[i];
      const safeThemeId = theme.id;
      const targetValue = (String(theme.target || 'desktop')).replace(/'/g, "''");
      const priority = 100 - i * 10;

      // 查找 ownership
      const ownershipResult = await db.execute(`
        SELECT id FROM theme_ownership
        WHERE user_id = ${safeUserId} AND theme_id = ${safeThemeId}
      `);
      const ownershipId = ownershipResult.rows.length > 0 ? ownershipResult.rows[0].id : 'NULL';

      await db.execute(`
        INSERT INTO theme_equipments (user_id, theme_id, ownership_id, target, priority, equipped_at)
        VALUES (${safeUserId}, ${safeThemeId}, ${ownershipId}, '${targetValue}', ${priority}, NOW())
      `);
    }

    return NextResponse.json({
      success: true,
      message: '主题组合应用成功',
      appliedCount: themes.length,
    });
  } catch (error) {
    console.error('应用主题组合失败:', error);
    return NextResponse.json(
      { error: '应用主题组合失败' },
      { status: 500 }
    );
  }
}
