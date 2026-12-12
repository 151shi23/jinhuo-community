/**
 * 用户视频广告播放API
 * 获取下一个视频、记录观看、领取奖励
 */

export const dynamic = 'force-dynamic';

import { getDb } from 'coze-coding-dev-sdk';
import { NextResponse, NextRequest } from 'next/server';
import { ensureVideoAdsTables } from '@/lib/db-init-ads';

// 获取用户观看状态和下一个视频
export async function GET(request: NextRequest) {
  try {
    // 确保表存在
    await ensureVideoAdsTables();
    
    const db = await getDb();
    const searchParams = request.nextUrl.searchParams;
    const userId = searchParams.get('userId');
    
    if (!userId) {
      return NextResponse.json({
        success: false,
        error: '用户ID不能为空'
      }, { status: 400 });
    }
    
    // 获取全局设置
    const settingsResult = await db.execute(`SELECT * FROM video_ad_settings WHERE id = 1`);
    const settings = settingsResult.rows[0] || {
      play_mode: 'random',
      require_click_action: false,
      daily_view_limit: 10,
      cooldown_seconds: 30
    };
    
    // 获取今日观看次数
    const today = new Date().toISOString().split('T')[0];
    const dailyResult = await db.execute(`
      SELECT * FROM user_daily_video_views 
      WHERE user_id = ${parseInt(userId)} AND view_date = '${today}'
    `);
    const dailyData = dailyResult.rows[0] || { view_count: 0, total_reward: 0, last_view_at: null };
    
    // 检查今日观看次数是否已达上限
    const canWatch = (dailyData as any).view_count < (settings as any).daily_view_limit;
    
    // 检查冷却时间
    let cooldownRemaining = 0;
    if ((dailyData as any).last_view_at) {
      // 使用数据库服务器时间进行比较，避免时区问题
      const nowResult = await db.execute(`SELECT CURRENT_TIMESTAMP as now`);
      const dbNow = new Date((nowResult.rows[0] as any).now).getTime();
      const lastViewTime = new Date((dailyData as any).last_view_at).getTime();
      const elapsed = Math.floor((dbNow - lastViewTime) / 1000);
      cooldownRemaining = Math.max(0, (settings as any).cooldown_seconds - elapsed);
    }
    
    // 获取活跃的视频广告
    const videosResult = await db.execute(`
      SELECT * FROM video_ads WHERE is_active = true ORDER BY weight DESC
    `);
    
    if (videosResult.rows.length === 0) {
      return NextResponse.json({
        success: true,
        canWatch: false,
        reason: 'no_videos',
        dailyViews: (dailyData as any).view_count,
        dailyLimit: (settings as any).daily_view_limit,
        totalReward: (dailyData as any).total_reward,
        cooldownRemaining,
        cooldownSeconds: (settings as any).cooldown_seconds || 30
      });
    }
    
    // 根据播放模式选择视频
    let selectedVideo: any;
    const videos = videosResult.rows;
    
    if ((settings as any).play_mode === 'weighted') {
      // 权重播放
      const totalWeight = videos.reduce((sum: number, v: any) => sum + (v.weight || 1), 0);
      let random = Math.random() * totalWeight;
      for (const video of videos) {
        random -= (video as any).weight || 1;
        if (random <= 0) {
          selectedVideo = video;
          break;
        }
      }
      if (!selectedVideo) selectedVideo = videos[0];
    } else {
      // 随机播放
      selectedVideo = videos[Math.floor(Math.random() * videos.length)];
    }
    
    return NextResponse.json({
      success: true,
      canWatch: canWatch && cooldownRemaining === 0,
      reason: !canWatch ? 'daily_limit' : (cooldownRemaining > 0 ? 'cooldown' : null),
      dailyViews: (dailyData as any).view_count,
      dailyLimit: (settings as any).daily_view_limit,
      totalReward: (dailyData as any).total_reward,
      cooldownRemaining,
      cooldownSeconds: (settings as any).cooldown_seconds || 30,
      settings: {
        require_click_action: (settings as any).require_click_action
      },
      video: {
        id: (selectedVideo as any).id,
        name: (selectedVideo as any).name,
        video_url: (selectedVideo as any).video_url,
        thumbnail_url: (selectedVideo as any).thumbnail_url,
        duration: (selectedVideo as any).duration,
        reward_coins: (selectedVideo as any).reward_coins,
        required_watch_time: (selectedVideo as any).required_watch_time,
        link_url: (selectedVideo as any).link_url,
        link_text: (selectedVideo as any).link_text
      }
    });
    
  } catch (error) {
    console.error('获取视频广告失败:', error);
    return NextResponse.json({
      success: false,
      error: '获取视频广告失败'
    }, { status: 500 });
  }
}
