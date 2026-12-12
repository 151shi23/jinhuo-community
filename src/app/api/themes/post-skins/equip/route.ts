import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { POST_SKINS } from '@/config/themes';

/**
 * POST /api/themes/post-skins/equip
 * 装备帖子皮肤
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

    await db.execute(`
      CREATE TABLE IF NOT EXISTS user_equipped_post_skin (
        id SERIAL PRIMARY KEY,
        user_id INTEGER UNIQUE NOT NULL REFERENCES users(id),
        post_skin_id VARCHAR(100),
        equipped_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 检查用户是否拥有此皮肤
    const existingResult = await db.execute(
      `SELECT * FROM user_post_skins WHERE user_id = ${userId} AND post_skin_id = '${postSkinId}'`
    );

    if (existingResult.rows.length === 0) {
      return NextResponse.json(
        { success: false, message: '您尚未拥有此皮肤' },
        { status: 400 }
      );
    }

    // 装备皮肤（使用 UPSERT）
    const result = await db.execute(`
      INSERT INTO user_equipped_post_skin (user_id, post_skin_id)
      VALUES (${userId}, '${postSkinId}')
      ON CONFLICT (user_id) DO UPDATE SET
        post_skin_id = EXCLUDED.post_skin_id,
        equipped_time = CURRENT_TIMESTAMP
      RETURNING *
    `);

    return NextResponse.json({
      success: true,
      message: `成功装备帖子皮肤: ${skin.name}`,
      data: {
        equippedSkinId: postSkinId,
        equippedTime: result.rows[0].equipped_time
      }
    });
  } catch (error) {
    console.error('装备帖子皮肤失败:', error);
    return NextResponse.json(
      { success: false, message: '装备帖子皮肤失败' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/themes/post-skins/equip
 * 卸下帖子皮肤
 */
export async function DELETE(request: NextRequest) {
  try {
    let userId;
    try {
      const body = await request.json();
      userId = body.userId;
    } catch (e) {
      // 如果无法解析 JSON，尝试从 URL 参数获取
      const url = new URL(request.url);
      userId = url.searchParams.get('userId');
    }

    // 尝试从查询参数中获取（备选方案）
    if (!userId) {
      const url = new URL(request.url);
      userId = url.searchParams.get('userId');
    }

    if (!userId) {
      console.error('缺少用户ID，请求URL:', request.url);
      return NextResponse.json(
        { success: false, message: '缺少用户ID' },
        { status: 400 }
      );
    }

    // 转换userId为数字
    const userIdNum = parseInt(userId as string);
    if (isNaN(userIdNum)) {
      console.error('用户ID格式错误:', userId);
      return NextResponse.json(
        { success: false, message: '用户ID格式错误' },
        { status: 400 }
      );
    }

    const db = await getDb();

    // 检查表是否存在，不存在则创建
    await db.execute(`
      CREATE TABLE IF NOT EXISTS user_equipped_post_skin (
        id SERIAL PRIMARY KEY,
        user_id INTEGER UNIQUE NOT NULL REFERENCES users(id),
        post_skin_id VARCHAR(100),
        equipped_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);

    // 卸下皮肤
    await db.execute(
      `DELETE FROM user_equipped_post_skin WHERE user_id = ${userIdNum}`
    );

    return NextResponse.json({
      success: true,
      message: '成功卸下帖子皮肤'
    });
  } catch (error) {
    console.error('卸下帖子皮肤失败:', error);
    return NextResponse.json(
      { success: false, message: '卸下帖子皮肤失败' },
      { status: 500 }
    );
  }
}
