/**
 * 视频广告管理API
 * CRUD操作视频广告
 */

export const dynamic = 'force-dynamic';

import { getDb } from 'coze-coding-dev-sdk';
import { NextResponse, NextRequest } from 'next/server';
import { ensureVideoAdsTables } from '@/lib/db-init-ads';

// 获取视频广告列表
export async function GET(request: NextRequest) {
  try {
    // 确保表存在
    await ensureVideoAdsTables();
    
    const db = await getDb();
    const searchParams = request.nextUrl.searchParams;
    const activeOnly = searchParams.get('activeOnly') === 'true';
    
    let query = `
      SELECT 
        va.*,
        COUNT(vav.id) as total_views,
        COUNT(vav.id) FILTER (WHERE vav.reward_given = true) as rewarded_views
      FROM video_ads va
      LEFT JOIN video_ad_views vav ON va.id = vav.video_ad_id
    `;
    
    if (activeOnly) {
      query += ` WHERE va.is_active = true`;
    }
    
    query += ` GROUP BY va.id ORDER BY va.created_at DESC`;
    
    const result = await db.execute(query);
    
    return NextResponse.json({
      success: true,
      videos: result.rows
    });
    
  } catch (error) {
    console.error('获取视频广告列表失败:', error);
    return NextResponse.json({
      success: false,
      error: '获取视频广告列表失败'
    }, { status: 500 });
  }
}

// 创建视频广告
export async function POST(request: Request) {
  try {
    // 确保表存在
    await ensureVideoAdsTables();
    
    const db = await getDb();
    const body = await request.json();
    
    const {
      name,
      description,
      video_url,
      thumbnail_url,
      duration,
      weight,
      reward_coins,
      required_watch_time,
      link_url,
      link_text,
      creator_id
    } = body;
    
    if (!name || !video_url) {
      return NextResponse.json({
        success: false,
        error: '视频名称和视频地址不能为空'
      }, { status: 400 });
    }
    
    const result = await db.execute(`
      INSERT INTO video_ads (
        name, description, video_url, thumbnail_url, duration,
        weight, reward_coins, required_watch_time, link_url, link_text, creator_id
      ) VALUES (
        '${name.replace(/'/g, "''")}',
        ${description ? `'${description.replace(/'/g, "''")}'` : 'NULL'},
        '${video_url}',
        ${thumbnail_url ? `'${thumbnail_url}'` : 'NULL'},
        ${duration || 0},
        ${weight || 1},
        ${reward_coins || 1},
        ${required_watch_time || 0},
        ${link_url ? `'${link_url}'` : 'NULL'},
        ${link_text ? `'${link_text.replace(/'/g, "''")}'` : 'NULL'},
        ${creator_id || 'NULL'}
      ) RETURNING id
    `);
    
    return NextResponse.json({
      success: true,
      message: '视频广告创建成功',
      id: (result.rows[0] as any)?.id
    });
    
  } catch (error) {
    console.error('创建视频广告失败:', error);
    return NextResponse.json({
      success: false,
      error: '创建视频广告失败'
    }, { status: 500 });
  }
}
