/**
 * 广告点击记录API
 */

import { getDb } from 'coze-coding-dev-sdk';
import { NextRequest, NextResponse } from 'next/server';
import { ensureAdsTables } from '@/lib/db-init-ads';

// POST: 记录广告点击
export async function POST(request: NextRequest) {
  try {
    // 确保表存在
    await ensureAdsTables();
    
    const body = await request.json();
    const { adId, userId, ipAddress, userAgent } = body;
    
    if (!adId) {
      return NextResponse.json({ 
        success: false, 
        error: '缺少广告ID' 
      }, { status: 400 });
    }
    
    const db = await getDb();
    
    // 1. 记录点击日志
    await db.execute(`
      INSERT INTO ad_clicks (ad_id, user_id, ip_address, user_agent)
      VALUES (${adId}, ${userId || 'NULL'}, ${ipAddress ? `'${ipAddress}'` : 'NULL'}, ${userAgent ? `'${userAgent.replace(/'/g, "''")}'` : 'NULL'})
    `);
    
    // 2. 更新统计表
    const today = new Date().toISOString().split('T')[0];
    await db.execute(`
      INSERT INTO ad_stats (ad_id, date, clicks, created_at, updated_at)
      VALUES (${adId}, '${today}', 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      ON CONFLICT (ad_id, date) 
      DO UPDATE SET 
        clicks = ad_stats.clicks + 1,
        updated_at = CURRENT_TIMESTAMP
    `);
    
    // 3. 获取广告的链接地址
    const adResult = await db.execute(
      `SELECT link_url FROM ads WHERE id = ${adId}`
    );
    
    return NextResponse.json({
      success: true,
      message: '点击记录成功',
      linkUrl: adResult.rows[0]?.link_url || null
    });
    
  } catch (error) {
    console.error('记录广告点击失败:', error);
    return NextResponse.json({
      success: false,
      error: '记录广告点击失败'
    }, { status: 500 });
  }
}
