/**
 * 音乐收藏API
 */

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureMusicTables } from '@/app/api/lib/music-schema';

export async function POST(request: NextRequest) {
  try {
    await ensureMusicTables();
    
    const body = await request.json();
    const { userId, trackId, action } = body; // action: 'add' | 'remove'

    if (!userId || !trackId) {
      return NextResponse.json({ error: '缺少参数' }, { status: 400 });
    }

    const db = await getDb();

    if (action === 'add') {
      await db.execute(`
        INSERT INTO music_favorites (user_id, track_id)
        VALUES (${userId}, ${trackId})
        ON CONFLICT (user_id, track_id) DO NOTHING
      `);
    } else {
      await db.execute(`
        DELETE FROM music_favorites WHERE user_id = ${userId} AND track_id = ${trackId}
      `);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('收藏操作失败:', error);
    return NextResponse.json({ error: '操作失败' }, { status: 500 });
  }
}
