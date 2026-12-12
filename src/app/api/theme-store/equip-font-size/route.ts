import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { FONT_SIZES } from '@/config/themes';

/**
 * POST /api/theme-store/equip-font-size
 * 装备字体大小
 */
export async function POST(request: NextRequest) {
  try {
    const { userId, fontId } = await request.json();

    if (!userId || !fontId) {
      return NextResponse.json({
        success: false,
        error: '参数错误'
      }, { status: 400 });
    }

    const fontSize = FONT_SIZES[fontId];
    if (!fontSize) {
      return NextResponse.json({
        success: false,
        error: '字体大小不存在'
      }, { status: 404 });
    }

    const db = await getDb();

    // 检查用户是否拥有该字体大小（默认字体自动拥有）
    if (fontSize.price > 0) {
      const existingFontSize = await db.execute(`
        SELECT id FROM user_font_sizes WHERE user_id = ${userId} AND font_size_id = '${fontId}'
      `);

      if (existingFontSize.rows.length === 0) {
        return NextResponse.json({
          success: false,
          error: '您还未购买该字体大小'
        }, { status: 400 });
      }
    }

    // 更新装备的字体大小
    console.log('[装备字体] 准备执行SQL:', userId, fontId);

    // 先检查表是否存在，如果不存在则创建
    try {
      await db.execute(`
        CREATE TABLE IF NOT EXISTS user_equipped_font_size (
          id SERIAL PRIMARY KEY,
          user_id INTEGER UNIQUE NOT NULL,
          font_size_id VARCHAR(50) NOT NULL,
          equipped_at TIMESTAMP DEFAULT NOW()
        )
      `);
      console.log('[装备字体] 表检查完成');
    } catch (tableError) {
      console.error('[装备字体] 创建表失败:', tableError);
    }

    // 执行插入或更新
    try {
      await db.execute(`
        INSERT INTO user_equipped_font_size (user_id, font_size_id, equipped_at)
        VALUES (${userId}, '${fontId}', NOW())
        ON CONFLICT (user_id) DO UPDATE
        SET font_size_id = '${fontId}', equipped_at = NOW()
      `);
      console.log('[装备字体] 装备成功');
    } catch (insertError) {
      console.error('[装备字体] 装备失败:', insertError);
      throw insertError;
    }

    return NextResponse.json({
      success: true,
      message: `成功装备字体大小"${fontSize.name}"`,
      fontSize,
    });
  } catch (error) {
    console.error('装备字体大小失败:', error);
    return NextResponse.json({
      success: false,
      error: '装备字体大小失败'
    }, { status: 500 });
  }
}
