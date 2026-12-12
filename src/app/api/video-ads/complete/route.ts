/**
 * 视频广告观看完成和奖励领取API
 */

import { getDb } from 'coze-coding-dev-sdk';
import { NextResponse, NextRequest } from 'next/server';
import { ensureVideoAdsTables } from '@/lib/db-init-ads';
import { checkUserBanStatus } from '@/app/api/lib/ban-check';
import { guardFeature } from '@/lib/aegis/punish';

// 记录观看完成并发放奖励
export async function POST(request: NextRequest) {
  try {
    // 确保表存在
    await ensureVideoAdsTables();
    
    const db = await getDb();
    const body = await request.json();
    
    const { userId, videoAdId, watchDuration, clickedAction } = body;
    
    if (!userId || !videoAdId) {
      return NextResponse.json({
        success: false,
        error: '参数不完整'
      }, { status: 400 });
    }
    
    // 检查用户是否被封禁
    const banCheck = await checkUserBanStatus(userId);
    if (banCheck.banned) {
      return NextResponse.json({
        success: false,
        error: `无法领取奖励：${banCheck.reason}`
      }, { status: 403 });
    }

    // AEGIS 处罚检查
    const aegisDenied = await guardFeature(parseInt(userId), 'ad_reward');
    if (aegisDenied) return aegisDenied;
    
    // 获取视频广告信息
    const videoResult = await db.execute(`
      SELECT * FROM video_ads WHERE id = ${parseInt(videoAdId)}
    `);
    
    if (videoResult.rows.length === 0) {
      return NextResponse.json({
        success: false,
        error: '视频广告不存在'
      }, { status: 404 });
    }
    
    const video = videoResult.rows[0] as any;
    
    // 获取全局设置
    const settingsResult = await db.execute(`SELECT * FROM video_ad_settings WHERE id = 1`);
    const settings = settingsResult.rows[0] as any || {
      require_click_action: false,
      daily_view_limit: 10
    };
    
    // 检查是否需要点击操作
    if (settings.require_click_action && video.link_url && !clickedAction) {
      return NextResponse.json({
        success: false,
        error: 'need_click_action',
        requireClick: true,
        linkUrl: video.link_url,
        linkText: video.link_text || '了解详情'
      });
    }
    
    // 检查今日观看次数
    const today = new Date().toISOString().split('T')[0];
    const dailyResult = await db.execute(`
      SELECT * FROM user_daily_video_views 
      WHERE user_id = ${parseInt(userId)} AND view_date = '${today}'
    `);
    
    const dailyData = dailyResult.rows[0] as any;
    if (dailyData && dailyData.view_count >= settings.daily_view_limit) {
      return NextResponse.json({
        success: false,
        error: '今日观看次数已达上限'
      }, { status: 400 });
    }
    
    // 计算奖励
    const rewardAmount = video.reward_coins || 1;
    
    // 记录观看
    await db.execute(`
      INSERT INTO video_ad_views (user_id, video_ad_id, watch_duration, reward_given, reward_amount, clicked_action)
      VALUES (${parseInt(userId)}, ${parseInt(videoAdId)}, ${watchDuration || 0}, true, ${rewardAmount}, ${clickedAction ? true : false})
    `);
    
    // 更新用户每日观看统计
    if (dailyData) {
      await db.execute(`
        UPDATE user_daily_video_views 
        SET view_count = view_count + 1, 
            total_reward = total_reward + ${rewardAmount},
            last_view_at = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP
        WHERE user_id = ${parseInt(userId)} AND view_date = '${today}'
      `);
    } else {
      await db.execute(`
        INSERT INTO user_daily_video_views (user_id, view_date, view_count, total_reward, last_view_at)
        VALUES (${parseInt(userId)}, '${today}', 1, ${rewardAmount}, CURRENT_TIMESTAMP)
      `);
    }
    
    // 给用户发放火币
    await db.execute(`
      UPDATE users SET fire_coins = COALESCE(fire_coins, 0) + ${rewardAmount} WHERE id = ${parseInt(userId)}
    `);
    
    // 获取更新后的火币余额
    const userResult = await db.execute(`
      SELECT fire_coins FROM users WHERE id = ${parseInt(userId)}
    `);
    const newBalance = (userResult.rows[0] as any)?.fire_coins || rewardAmount;
    
    return NextResponse.json({
      success: true,
      message: '奖励已发放',
      reward: rewardAmount,
      newBalance
    });
    
  } catch (error) {
    console.error('发放奖励失败:', error);
    return NextResponse.json({
      success: false,
      error: '发放奖励失败'
    }, { status: 500 });
  }
}
