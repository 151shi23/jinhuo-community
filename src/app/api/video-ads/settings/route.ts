/**
 * 视频广告设置API
 * 管理视频广告全局设置
 */

export const dynamic = 'force-dynamic';

import { getDb } from 'coze-coding-dev-sdk';
import { NextResponse } from 'next/server';
import { ensureVideoAdsTables } from '@/lib/db-init-ads';

// 获取设置
export async function GET() {
  try {
    // 确保表存在
    await ensureVideoAdsTables();
    
    const db = await getDb();
    
    const result = await db.execute(`
      SELECT * FROM video_ad_settings WHERE id = 1
    `);
    
    if (result.rows.length === 0) {
      // 返回默认设置
      return NextResponse.json({
        success: true,
        settings: {
          play_mode: 'random',
          require_click_action: false,
          daily_view_limit: 10,
          cooldown_seconds: 30
        }
      });
    }
    
    return NextResponse.json({
      success: true,
      settings: result.rows[0]
    });
    
  } catch (error) {
    console.error('获取视频广告设置失败:', error);
    return NextResponse.json({
      success: false,
      error: '获取设置失败'
    }, { status: 500 });
  }
}

// 更新设置
export async function PUT(request: Request) {
  try {
    // 确保表存在
    await ensureVideoAdsTables();
    
    const db = await getDb();
    const body = await request.json();
    
    const { play_mode, require_click_action, daily_view_limit, cooldown_seconds } = body;
    
    // 验证参数
    if (play_mode && !['random', 'weighted'].includes(play_mode)) {
      return NextResponse.json({
        success: false,
        error: '无效的播放模式'
      }, { status: 400 });
    }
    
    await db.execute(`
      INSERT INTO video_ad_settings (id, play_mode, require_click_action, daily_view_limit, cooldown_seconds)
      VALUES (1, '${play_mode || 'random'}', ${require_click_action ? true : false}, ${daily_view_limit || 10}, ${cooldown_seconds || 30})
      ON CONFLICT (id) DO UPDATE SET
        play_mode = EXCLUDED.play_mode,
        require_click_action = EXCLUDED.require_click_action,
        daily_view_limit = EXCLUDED.daily_view_limit,
        cooldown_seconds = EXCLUDED.cooldown_seconds,
        updated_at = CURRENT_TIMESTAMP
    `);
    
    return NextResponse.json({
      success: true,
      message: '设置已更新'
    });
    
  } catch (error) {
    console.error('更新视频广告设置失败:', error);
    return NextResponse.json({
      success: false,
      error: '更新设置失败'
    }, { status: 500 });
  }
}
