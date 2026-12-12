import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { POST_SKINS } from '@/config/themes';

/**
 * POST /api/themes/post-skins/purchase
 * 购买帖子皮肤
 */
export async function POST(request: NextRequest) {
  try {
    const { userId, postSkinId } = await request.json();

    if (!userId || !postSkinId) {
      return NextResponse.json(
        { success: false, message: '缺少必要参数' },
        { status: 400 }
      );
    }

    // 检查皮肤是否存在
    const skin = POST_SKINS[postSkinId];
    if (!skin) {
      return NextResponse.json(
        { success: false, message: '帖子皮肤不存在' },
        { status: 404 }
      );
    }

    const db = await getDb();

    // 检查表是否存在，不存在则创建
    await db.execute(`
      CREATE TABLE IF NOT EXISTS user_post_skins (
        id SERIAL PRIMARY KEY,
        user_id INTEGER NOT NULL REFERENCES users(id),
        post_skin_id VARCHAR(100) NOT NULL,
        purchase_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(user_id, post_skin_id)
      )
    `);

    // 检查用户是否已拥有此皮肤
    const existingResult = await db.execute(
      `SELECT * FROM user_post_skins WHERE user_id = ${userId} AND post_skin_id = '${postSkinId}'`
    );

    if (existingResult.rows.length > 0) {
      return NextResponse.json(
        { success: false, message: '您已拥有此皮肤' },
        { status: 400 }
      );
    }

    // 检查用户余额
    const userResult = await db.execute(
      `SELECT fire_coins FROM users WHERE id = ${userId}`
    );

    if (userResult.rows.length === 0) {
      return NextResponse.json(
        { success: false, message: '用户不存在' },
        { status: 404 }
      );
    }

    // 类型断言：确保 fire_coins 是 number 类型
    const userRow = userResult.rows[0] as { fire_coins: number };
    const currentFireCoins: number = userRow.fire_coins || 0;

    if (currentFireCoins < skin.price) {
      return NextResponse.json(
        { success: false, message: '🔥币余额不足' },
        { status: 400 }
      );
    }

    // 扣除🔥币
    await db.execute(
      `UPDATE users SET fire_coins = fire_coins - ${skin.price} WHERE id = ${userId}`
    );

    // 添加皮肤到用户库存
    await db.execute(
      `INSERT INTO user_post_skins (user_id, post_skin_id) VALUES (${userId}, '${postSkinId}')`
    );

    // 记录交易历史
    await db.execute(
      `INSERT INTO point_histories (user_id, points, type, reason, created_at)
       VALUES (${userId}, ${skin.price}, 'expense', '购买帖子皮肤: ${skin.name}', NOW())`
    );

    return NextResponse.json({
      success: true,
      message: `成功购买帖子皮肤: ${skin.name}`,
      data: {
        postSkinId,
        price: skin.price,
        newBalance: currentFireCoins - skin.price
      }
    });
  } catch (error) {
    console.error('购买帖子皮肤失败:', error);
    return NextResponse.json(
      { success: false, message: '购买帖子皮肤失败' },
      { status: 500 }
    );
  }
}
