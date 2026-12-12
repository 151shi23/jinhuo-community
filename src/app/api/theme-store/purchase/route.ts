import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { Validator } from '@/lib/security';
import { guardFeature } from '@/lib/aegis/punish';

// 手续费配置
const COMMISSION_CONFIG = {
  PLATFORM_FEE_PERCENTAGE: 0.3,      // 30%
};

/**
 * POST /api/theme-store/purchase
 * 购买主题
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

    const safeUserId = Validator.parsePositiveInt(String(userId));
    const safeThemeId = Validator.parsePositiveInt(String(themeId));
    const db = await getDb();

    // AEGIS 处罚检查
    const aegisDenied = await guardFeature(safeUserId, 'purchase');
    if (aegisDenied) return aegisDenied;

    // 检查主题是否存在
    const themeCheck = await db.execute(`
      SELECT * FROM themes WHERE id = ${safeThemeId}
    `);

    if (themeCheck.rows.length === 0) {
      return NextResponse.json({
        success: false,
        error: '主题不存在'
      }, { status: 404 });
    }

    const theme = themeCheck.rows[0];

    // 检查用户是否已经拥有该主题
    const ownershipCheck = await db.execute(`
      SELECT id FROM theme_ownership
      WHERE user_id = ${safeUserId} AND theme_id = ${safeThemeId}
    `);

    if (ownershipCheck.rows.length > 0) {
      return NextResponse.json({
        success: false,
        error: '您已经拥有该主题'
      }, { status: 400 });
    }

    // 免费主题不需要购买
    if (parseFloat(String(theme.price)) === 0) {
      await db.execute(`
        INSERT INTO theme_ownership (user_id, theme_id, source)
        VALUES (${safeUserId}, ${safeThemeId}, 'claim')
      `);

      return NextResponse.json({
        success: true,
        message: '免费主题领取成功'
      });
    }

    // 获取用户的火币余额
    const userCheck = await db.execute(`
      SELECT fire_coins FROM users WHERE id = ${safeUserId}
    `);

    if (userCheck.rows.length === 0) {
      return NextResponse.json({
        success: false,
        error: '用户不存在'
      }, { status: 404 });
    }

    const user = userCheck.rows[0];
    const userBalance = parseInt(String((user as any).fire_coins || '0'));
    const themePrice = parseFloat(String(theme.price));

    // 检查余额是否足够
    if (userBalance < themePrice) {
      return NextResponse.json({
        success: false,
        error: '火币余额不足'
      }, { status: 400 });
    }

    // 计算手续费
    const platformFee = themePrice * COMMISSION_CONFIG.PLATFORM_FEE_PERCENTAGE;
    const creatorEarnings = themePrice - platformFee;

    // 开始事务
    await db.execute('BEGIN');

    try {
      // 扣除用户火币
      await db.execute(`
        UPDATE users SET fire_coins = fire_coins - ${themePrice} WHERE id = ${safeUserId}
      `);

      // 添加主题到用户所有权表
      await db.execute(`
        INSERT INTO theme_ownership (user_id, theme_id, source)
        VALUES (${safeUserId}, ${safeThemeId}, 'purchase')
      `);

      // 更新主题购买统计
      await db.execute(`
        UPDATE themes SET purchases = purchases + 1 WHERE id = ${safeThemeId}
      `);

      await db.execute('COMMIT');

      // 如果不是官方主题，更新创作者收益
      if (!theme.is_official && Number(theme.creator_id) > 0) {
        try {
          const revenueCheck = await db.execute(`
            SELECT id, total_earnings FROM creator_stats
            WHERE creator_id = ${Number(theme.creator_id)}
          `);

          if (revenueCheck.rows.length > 0) {
            await db.execute(`
              UPDATE creator_stats
              SET total_earnings = total_earnings + ${creatorEarnings},
                  total_sales = total_sales + 1,
                  updated_at = NOW()
              WHERE creator_id = ${Number(theme.creator_id)}
            `);
          } else {
            await db.execute(`
              INSERT INTO creator_stats (creator_id, total_earnings, total_sales)
              VALUES (${Number(theme.creator_id)}, ${creatorEarnings}, 1)
            `);
          }

          await db.execute(`
            INSERT INTO revenue_records (creator_id, theme_id, amount, platform_fee, type)
            VALUES (${Number(theme.creator_id)}, ${safeThemeId}, ${creatorEarnings}, ${platformFee}, 'sale')
          `);
        } catch (err) {
          console.warn('更新创作者收益失败:', err);
        }
      }

      return NextResponse.json({
        success: true,
        message: '主题购买成功',
        data: {
          themePrice,
          platformFee,
          creatorEarnings,
          remainingBalance: userBalance - themePrice
        }
      });
    } catch (error) {
      await db.execute('ROLLBACK');
      throw error;
    }
  } catch (error) {
    console.error('购买主题失败:', error);
    return NextResponse.json({
      success: false,
      error: '购买主题失败',
      details: error instanceof Error ? error.message : String(error),
    }, { status: 500 });
  }
}
