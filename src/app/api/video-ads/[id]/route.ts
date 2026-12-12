/**
 * 单个视频广告API
 * 更新、删除操作
 */

export const dynamic = 'force-dynamic';

import { getDb } from 'coze-coding-dev-sdk';
import { NextResponse, NextRequest } from 'next/server';
import { ensureVideoAdsTables } from '@/lib/db-init-ads';

// 获取单个视频广告
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // 确保表存在
    await ensureVideoAdsTables();
    
    const db = await getDb();
    const { id } = await params;
    
    const result = await db.execute(`
      SELECT * FROM video_ads WHERE id = ${parseInt(id)}
    `);
    
    if (result.rows.length === 0) {
      return NextResponse.json({
        success: false,
        error: '视频广告不存在'
      }, { status: 404 });
    }
    
    return NextResponse.json({
      success: true,
      video: result.rows[0]
    });
    
  } catch (error) {
    console.error('获取视频广告失败:', error);
    return NextResponse.json({
      success: false,
      error: '获取视频广告失败'
    }, { status: 500 });
  }
}

// 更新视频广告
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // 确保表存在
    await ensureVideoAdsTables();
    
    const db = await getDb();
    const { id } = await params;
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
      is_active
    } = body;
    
    const updates: string[] = ['updated_at = CURRENT_TIMESTAMP'];
    
    if (name !== undefined) updates.push(`name = '${name.replace(/'/g, "''")}'`);
    if (description !== undefined) updates.push(`description = ${description ? `'${description.replace(/'/g, "''")}'` : 'NULL'}`);
    if (video_url !== undefined) updates.push(`video_url = '${video_url}'`);
    if (thumbnail_url !== undefined) updates.push(`thumbnail_url = ${thumbnail_url ? `'${thumbnail_url}'` : 'NULL'}`);
    if (duration !== undefined) updates.push(`duration = ${duration}`);
    if (weight !== undefined) updates.push(`weight = ${weight}`);
    if (reward_coins !== undefined) updates.push(`reward_coins = ${reward_coins}`);
    if (required_watch_time !== undefined) updates.push(`required_watch_time = ${required_watch_time}`);
    if (link_url !== undefined) updates.push(`link_url = ${link_url ? `'${link_url}'` : 'NULL'}`);
    if (link_text !== undefined) updates.push(`link_text = ${link_text ? `'${link_text.replace(/'/g, "''")}'` : 'NULL'}`);
    if (is_active !== undefined) updates.push(`is_active = ${is_active ? 'true' : 'false'}`);
    
    await db.execute(`
      UPDATE video_ads SET ${updates.join(', ')} WHERE id = ${parseInt(id)}
    `);
    
    return NextResponse.json({
      success: true,
      message: '视频广告已更新'
    });
    
  } catch (error) {
    console.error('更新视频广告失败:', error);
    return NextResponse.json({
      success: false,
      error: '更新视频广告失败'
    }, { status: 500 });
  }
}

// 删除视频广告
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // 确保表存在
    await ensureVideoAdsTables();
    
    const db = await getDb();
    const { id } = await params;
    
    await db.execute(`DELETE FROM video_ads WHERE id = ${parseInt(id)}`);
    
    return NextResponse.json({
      success: true,
      message: '视频广告已删除'
    });
    
  } catch (error) {
    console.error('删除视频广告失败:', error);
    return NextResponse.json({
      success: false,
      error: '删除视频广告失败'
    }, { status: 500 });
  }
}
