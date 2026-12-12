import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { FONT_SIZES } from '@/config/themes';

/**
 * POST /api/theme-store/purchase-font-size
 * 购买字体大小
 */
export async function POST(request: NextRequest) {
  try {
    console.log('[购买字体大小] 开始处理请求');
    const { userId, fontId } = await request.json();
    console.log('[购买字体大小] userId:', userId, 'fontId:', fontId);

    if (!userId || !fontId) {
      console.log('[购买字体大小] 参数错误');
      return NextResponse.json({
        success: false,
        error: '参数错误'
      }, { status: 400 });
    }

    const fontSize = FONT_SIZES[fontId];
    if (!fontSize) {
      console.log('[购买字体大小] 字体大小不存在:', fontId);
      return NextResponse.json({
        success: false,
        error: '字体大小不存在'
      }, { status: 404 });
    }

    console.log('[购买字体大小] 字体信息:', fontSize.name, '价格:', fontSize.price);

    // 默认字体不需要购买
    if (fontSize.price === 0) {
      console.log('[购买字体大小] 默认字体无需购买');
      return NextResponse.json({
        success: false,
        error: '默认字体无需购买'
      }, { status: 400 });
    }

    console.log('[购买字体大小] 开始连接数据库');
    const db = await getDb();

    // 确保表存在
    try {
      await db.execute(`
        CREATE TABLE IF NOT EXISTS user_font_sizes (
          id SERIAL PRIMARY KEY,
          user_id INTEGER NOT NULL,
          font_size_id VARCHAR(50) NOT NULL,
          purchased_at TIMESTAMP DEFAULT NOW(),
          UNIQUE (user_id, font_size_id)
        )
      `);
    } catch (tableError) {
      console.error('[购买字体大小] 创建表失败:', tableError);
    }

    // 检查用户是否已拥有该字体大小
    console.log('[购买字体大小] 检查是否已拥有');
    const existingFontSize = await db.execute(`
      SELECT id FROM user_font_sizes WHERE user_id = ${userId} AND font_size_id = '${fontId}'
    `);
    console.log('[购买字体大小] 已拥有记录数:', existingFontSize.rows.length);

    if (existingFontSize.rows.length > 0) {
      console.log('[购买字体大小] 已拥有该字体大小');
      return NextResponse.json({
        success: false,
        error: '您已拥有该字体大小'
      }, { status: 400 });
    }

    // 检查用户🔥币余额
    console.log('[购买字体大小] 检查用户余额');
    const userResult = await db.execute(`
      SELECT fire_coins FROM users WHERE id = ${userId}
    `);
    console.log('[购买字体大小] 用户查询结果行数:', userResult.rows.length);

    if (userResult.rows.length === 0) {
      console.log('[购买字体大小] 用户不存在');
      return NextResponse.json({
        success: false,
        error: '用户不存在'
      }, { status: 404 });
    }

    const fireCoins = (userResult.rows[0].fire_coins || 0) as number;
    console.log('[购买字体大小] 当前余额:', fireCoins, '需要:', fontSize.price);

    if (fireCoins < fontSize.price) {
      console.log('[购买字体大小] 余额不足');
      return NextResponse.json({
        success: false,
        error: `🔥币余额不足，需要 ${fontSize.price}🔥币，当前仅有 ${fireCoins}🔥币`
      }, { status: 400 });
    }

    // 扣除🔥币并添加字体大小
    console.log('[购买字体大小] 开始交易');
    await db.execute(`
      BEGIN;
      UPDATE users SET fire_coins = fire_coins - ${fontSize.price} WHERE id = ${userId};
      INSERT INTO user_font_sizes (user_id, font_size_id) VALUES (${userId}, '${fontId}');
      COMMIT;
    `);
    console.log('[购买字体大小] 交易完成');

    return NextResponse.json({
      success: true,
      message: `成功购买字体大小"${fontSize.name}"`,
      fontSize,
      remainingFireCoins: fireCoins - fontSize.price,
    });
  } catch (error) {
    console.error('[购买字体大小] 失败:', error);
    return NextResponse.json({
      success: false,
      error: '购买字体大小失败'
    }, { status: 500 });
  }
}
