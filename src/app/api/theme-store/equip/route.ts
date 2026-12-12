import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { Validator } from '@/lib/security';

/**
 * POST /api/theme-store/equip
 * 装备主题
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { userId, themeId } = body;

    if (!userId || !themeId) {
      return NextResponse.json({
        success: false,
        error: '缺少用户ID或主题ID'
      }, { status: 400 });
    }

    if (!Validator.isPositiveInteger(String(userId))) {
      return NextResponse.json({
        success: false,
        error: '无效的用户ID'
      }, { status: 400 });
    }
    const safeUserId = Validator.parsePositiveInt(String(userId));
    const safeThemeId = Validator.parsePositiveInt(String(themeId));

    const db = await getDb();

    // 检查用户是否拥有该主题
    const ownershipCheck = await db.execute(`
      SELECT id FROM theme_ownership
      WHERE user_id = ${safeUserId} AND theme_id = ${safeThemeId} AND is_active = true
    `);

    if (ownershipCheck.rows.length === 0) {
      return NextResponse.json({
        success: false,
        error: '用户未拥有该主题'
      }, { status: 400 });
    }

    const ownershipId = ownershipCheck.rows[0].id;

    // 获取主题信息以确定 target
    const themeInfo = await db.execute(`
      SELECT type, sub_type, target FROM themes WHERE id = ${safeThemeId}
    `);

    const targetValue = themeInfo.rows.length > 0 && (themeInfo.rows[0] as any).target
      ? Validator.sanitizeString(String((themeInfo.rows[0] as any).target))
      : 'desktop';

    // 先卸载同类型的主题（同一 type+target 只能装备一个）
    if (themeInfo.rows.length > 0) {
      const themeType = Validator.sanitizeString(String((themeInfo.rows[0] as any).type));

      // 查找同类型已装备的主题
      const sameTypeEquipped = await db.execute(`
        SELECT te.id, te.theme_id FROM theme_equipments te
        INNER JOIN themes t ON t.id = te.theme_id
        WHERE te.user_id = ${safeUserId} AND t.type = '${themeType}' AND te.unequipped_at IS NULL
      `);

      // 卸载同类型已装备的主题
      for (const row of sameTypeEquipped.rows) {
        await db.execute(`
          UPDATE theme_equipments SET unequipped_at = NOW(), updated_at = NOW()
          WHERE id = ${row.id}
        `);
      }
    }

    // 检查是否已有装备记录（可能之前被卸载过）
    const existingEquip = await db.execute(`
      SELECT id FROM theme_equipments
      WHERE user_id = ${safeUserId} AND theme_id = ${safeThemeId} AND target = '${targetValue}'
    `);

    if (existingEquip.rows.length > 0) {
      // 更新已有记录为装备状态
      await db.execute(`
        UPDATE theme_equipments
        SET unequipped_at = NULL, equipped_at = NOW(), ownership_id = ${ownershipId},
            priority = 100, updated_at = NOW()
        WHERE id = ${existingEquip.rows[0].id}
      `);
    } else {
      // 插入新装备记录
      await db.execute(`
        INSERT INTO theme_equipments (user_id, theme_id, ownership_id, target, priority, equipped_at)
        VALUES (${safeUserId}, ${safeThemeId}, ${ownershipId}, '${targetValue}', 100, NOW())
      `);
    }

    return NextResponse.json({
      success: true,
      message: '主题装备成功'
    });
  } catch (error) {
    console.error('装备主题失败:', error);
    return NextResponse.json({
      success: false,
      error: '装备主题失败',
      details: error instanceof Error ? error.message : String(error),
    }, { status: 500 });
  }
}

/**
 * DELETE /api/theme-store/equip
 * 卸载主题
 */
export async function DELETE(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const userId = searchParams.get('userId');
    const themeId = searchParams.get('themeId');

    if (!userId || !themeId) {
      return NextResponse.json({
        success: false,
        error: '缺少用户ID或主题ID'
      }, { status: 400 });
    }

    if (!Validator.isPositiveInteger(String(userId))) {
      return NextResponse.json({
        success: false,
        error: '无效的用户ID'
      }, { status: 400 });
    }
    const safeUserId = Validator.parsePositiveInt(String(userId));
    const safeThemeId = Validator.parsePositiveInt(String(themeId));

    const db = await getDb();

    // 卸载主题：设置 unequipped_at
    await db.execute(`
      UPDATE theme_equipments
      SET unequipped_at = NOW(), updated_at = NOW()
      WHERE user_id = ${safeUserId} AND theme_id = ${safeThemeId} AND unequipped_at IS NULL
    `);

    return NextResponse.json({
      success: true,
      message: '主题卸载成功'
    });
  } catch (error) {
    console.error('卸载主题失败:', error);
    return NextResponse.json({
      success: false,
      error: '卸载主题失败',
      details: error instanceof Error ? error.message : String(error),
    }, { status: 500 });
  }
}
