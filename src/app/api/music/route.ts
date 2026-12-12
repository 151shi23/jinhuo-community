/**
 * 音乐API
 * GET: 获取音乐列表
 * DELETE: 删除音乐
 */

export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb, S3Storage } from 'coze-coding-dev-sdk';
import { ensureMusicTables } from '@/app/api/lib/music-schema';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';

// 初始化 S3Storage
const s3Storage = new S3Storage({
  endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
  accessKey: "",
  secretKey: "",
  bucketName: process.env.COZE_BUCKET_NAME,
  region: "cn-beijing",
});

export async function GET(request: NextRequest) {
  try {
    await ensureMusicTables();
    
    const { searchParams } = new URL(request.url);
    const userId = searchParams.get('userId');
    const search = searchParams.get('search');
    const favorites = searchParams.get('favorites');
    const limit = parseInt(searchParams.get('limit') || '50');
    const offset = parseInt(searchParams.get('offset') || '0');

    const db = await getDb();

    let whereClause = 'WHERE is_active = TRUE';
    
    // 搜索
    if (search) {
      whereClause += ` AND (title ILIKE '%${search.replace(/'/g, "''")}%' OR artist ILIKE '%${search.replace(/'/g, "''")}%')`;
    }

    // 只显示收藏
    if (favorites === 'true' && userId) {
      whereClause += ` AND EXISTS (SELECT 1 FROM music_favorites WHERE user_id = ${userId} AND track_id = music_tracks.id)`;
    }

    // 获取音乐列表
    const result = await db.execute(`
      SELECT 
        t.*,
        CASE WHEN f.id IS NOT NULL THEN TRUE ELSE FALSE END as is_favorited
      FROM music_tracks t
      LEFT JOIN music_favorites f ON f.track_id = t.id AND f.user_id = ${userId || 0}
      ${whereClause}
      ORDER BY t.created_at DESC
      LIMIT ${limit} OFFSET ${offset}
    `);

    // 获取总数
    const countResult = await db.execute(`
      SELECT COUNT(*) as total FROM music_tracks ${whereClause}
    `);

    // 获取当前播放状态
    const stateResult = await db.execute(`
      SELECT current_track_id, is_playing, started_at FROM music_global_state WHERE id = 1
    `);

    // 为每个音乐生成签名URL
    const tracks = await Promise.all(
      result.rows.map(async (track: any) => {
        let url = '';
        try {
          url = await s3Storage.generatePresignedUrl({
            key: track.file_key,
            expireTime: 86400, // 1天有效期
          });
        } catch (e) {
          // 如果签名失败，使用直接URL
          const baseUrl = process.env.COZE_BUCKET_ENDPOINT_URL;
          const bucketName = process.env.COZE_BUCKET_NAME;
          url = `${baseUrl}/${bucketName}/${track.file_key}`;
        }
        
        return {
          ...track,
          url,
          is_favorited: track.is_favorited || false,
        };
      })
    );

    return NextResponse.json({
      success: true,
      tracks,
      total: parseInt(String((countResult.rows[0] as any)?.total || 0)),
      currentState: stateResult.rows[0] || { current_track_id: null, is_playing: false },
    });
  } catch (error) {
    console.error('获取音乐列表失败:', error);
    return NextResponse.json({ error: '获取失败' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    await ensureMusicTables();
    
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const userId = searchParams.get('userId');
    const userEmail = searchParams.get('userEmail');

    if (!id) {
      return NextResponse.json({ error: '缺少音乐ID' }, { status: 400 });
    }

    const db = await getDb();

    // 获取音乐信息
    const trackResult = await db.execute(`
      SELECT * FROM music_tracks WHERE id = ${id}
    `);

    if (trackResult.rows.length === 0) {
      return NextResponse.json({ error: '音乐不存在' }, { status: 404 });
    }

    const track = trackResult.rows[0] as any;
    const isAdmin = ADMIN_EMAILS.includes(userEmail || '');

    // 验证权限：管理员或上传者
    if (!isAdmin && track.uploader_id !== parseInt(userId || '0')) {
      return NextResponse.json({ error: '无权限删除' }, { status: 403 });
    }

    // 软删除
    await db.execute(`
      UPDATE music_tracks SET is_active = FALSE, updated_at = NOW() WHERE id = ${id}
    `);

    // 如果当前正在播放这首音乐，停止播放
    await db.execute(`
      UPDATE music_global_state 
      SET current_track_id = NULL, is_playing = FALSE, updated_at = NOW()
      WHERE current_track_id = ${id}
    `);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('删除音乐失败:', error);
    return NextResponse.json({ error: '删除失败' }, { status: 500 });
  }
}
