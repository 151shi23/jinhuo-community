/**
 * 广告统计API
 * 记录广告展示和点击
 */

import { getDb } from 'coze-coding-dev-sdk';
import { NextRequest, NextResponse } from 'next/server';
import { ensureAdsTables } from '@/lib/db-init-ads';

// POST: 记录广告展示
export async function POST(request: NextRequest) {
  try {
    // 确保表存在
    await ensureAdsTables();
    
    const body = await request.json();
    const { adId, slotId, userId } = body;
    
    if (!adId || !slotId) {
      return NextResponse.json({ 
        success: false, 
        error: '缺少广告ID或广告位ID' 
      }, { status: 400 });
    }
    
    const db = await getDb();
    
    // 1. 记录展示日志
    await db.execute(`
      INSERT INTO ad_impressions (ad_id, user_id, slot_id)
      VALUES (${adId}, ${userId || 'NULL'}, '${slotId}')
    `);
    
    // 2. 更新统计表
    const today = new Date().toISOString().split('T')[0];
    await db.execute(`
      INSERT INTO ad_stats (ad_id, date, impressions, created_at, updated_at)
      VALUES (${adId}, '${today}', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      ON CONFLICT (ad_id, date) 
      DO UPDATE SET 
        impressions = ad_stats.impressions + 1,
        updated_at = CURRENT_TIMESTAMP
    `);
    
    return NextResponse.json({
      success: true,
      message: '展示记录成功'
    });
    
  } catch (error) {
    console.error('记录广告展示失败:', error);
    return NextResponse.json({
      success: false,
      error: '记录广告展示失败'
    }, { status: 500 });
  }
}
