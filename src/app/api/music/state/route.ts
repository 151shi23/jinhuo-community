/**
 * 全局播放状态API
 * 用于同步所有用户的播放状态
 */

export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb, S3Storage } from 'coze-coding-dev-sdk';
import { ensureMusicTables } from '@/app/api/lib/music-schema';

// 初始化 S3Storage
const s3Storage = new S3Storage({
  endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
  accessKey: "",
  secretKey: "",
  bucketName: process.env.COZE_BUCKET_NAME,
  region: "cn-beijing",
});

export async function GET() {
  try {
    await ensureMusicTables();
    
    const db = await getDb();
    
    const result = await db.execute(`
      SELECT 
        g.current_track_id,
        g.is_playing,
        g.started_at,
        g.updated_at,
        t.title,
        t.artist,
        t.file_key,
        t.uploader_name
      FROM music_global_state g
      LEFT JOIN music_tracks t ON t.id = g.current_track_id
      WHERE g.id = 1
    `);

    const state = result.rows[0] as any;
    
    if (state && state.file_key) {
      try {
        state.url = await s3Storage.generatePresignedUrl({
          key: state.file_key,
          expireTime: 86400, // 1天有效期
        });
      } catch (e) {
        // 如果签名失败，使用直接URL
        const baseUrl = process.env.COZE_BUCKET_ENDPOINT_URL;
        const bucketName = process.env.COZE_BUCKET_NAME;
        state.url = `${baseUrl}/${bucketName}/${state.file_key}`;
      }
    }

    return NextResponse.json({
      success: true,
      state: state || { current_track_id: null, is_playing: false },
    });
  } catch (error) {
    console.error('获取播放状态失败:', error);
    return NextResponse.json({ error: '获取失败' }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureMusicTables();
    
    const body = await request.json();
    const { trackId, isPlaying, userId } = body;

    const db = await getDb();

    if (trackId) {
      // 播放指定音乐
      await db.execute(`
        UPDATE music_global_state 
        SET 
          current_track_id = ${trackId},
          is_playing = ${isPlaying},
          started_at = NOW(),
          updated_at = NOW()
        WHERE id = 1
      `);

      // 更新播放次数
      if (isPlaying) {
        await db.execute(`
          UPDATE music_tracks SET play_count = play_count + 1 WHERE id = ${trackId}
        `);
      }
    } else if (isPlaying !== undefined) {
      // 只更新播放状态
      await db.execute(`
        UPDATE music_global_state 
        SET is_playing = ${isPlaying}, updated_at = NOW()
        WHERE id = 1
      `);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('更新播放状态失败:', error);
    return NextResponse.json({ error: '操作失败' }, { status: 500 });
  }
}
