export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { POST_SKINS, POST_SKIN_RARITY_CONFIG } from '@/config/themes';
import { getDb } from 'coze-coding-dev-sdk';

/**
 * GET /api/themes/post-skins
 * 获取所有可用的帖子皮肤
 */
export async function GET() {
  try {
    const skins = Object.values(POST_SKINS).map(skin => ({
      ...skin,
      rarityConfig: POST_SKIN_RARITY_CONFIG[skin.rarity]
    }));

    return NextResponse.json({
      success: true,
      data: skins
    });
  } catch (error) {
    console.error('获取帖子皮肤列表失败:', error);
    return NextResponse.json(
      { success: false, message: '获取帖子皮肤列表失败' },
      { status: 500 }
    );
  }
}
