export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { POST_SKINS } from '@/config/themes';

/**
 * GET /api/themes/post-skins/user/[userId]
 * 获取用户的帖子皮肤状态
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    const { userId } = await params;
    const userIdNum = parseInt(userId);

    if (isNaN(userIdNum)) {
      return NextResponse.json(
        { success: false, message: '无效的用户ID' },
        { status: 400 }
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

    // 获取用户拥有的所有皮肤
    const ownedResult = await db.execute(
      `SELECT post_skin_id, purchase_time FROM user_post_skins WHERE user_id = ${userIdNum} ORDER BY purchase_time DESC`
    );

    // 获取用户当前装备的皮肤
    const equippedResult = await db.execute(
      `SELECT post_skin_id, equipped_time FROM user_equipped_post_skin WHERE user_id = ${userIdNum}`
    );

    const ownedSkins = ownedResult.rows.map(row => {
      const skinId = row.post_skin_id as string;
      return {
        ...POST_SKINS[skinId],
        purchaseTime: row.purchase_time
      };
    });

    const equippedSkin = equippedResult.rows.length > 0
      ? {
          ...POST_SKINS[equippedResult.rows[0].post_skin_id as string],
          equippedTime: equippedResult.rows[0].equipped_time
        }
      : null;

    return NextResponse.json({
      success: true,
      data: {
        ownedSkins,
        equippedSkin
      }
    });
  } catch (error) {
    console.error('获取用户帖子皮肤状态失败:', error);
    return NextResponse.json(
      { success: false, message: '获取用户帖子皮肤状态失败' },
      { status: 500 }
    );
  }
}
