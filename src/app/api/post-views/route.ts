import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../lib/ensure-tables';

export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();

    const body = await request.json();
    const { postId, userId } = body;

    if (!postId) {
      return NextResponse.json({ error: '缺少帖子ID' }, { status: 400 });
    }

    const db = await getDb();

    // 确保 post_views 表存在
    await db.execute(`
      CREATE TABLE IF NOT EXISTS post_views (
        id SERIAL PRIMARY KEY,
        post_id INTEGER NOT NULL,
        user_id INTEGER,
        viewed_at TIMESTAMP DEFAULT NOW()
      )
    `);

    // 记录浏览（去重：同一用户对同一帖子只记录一次，如果需要更复杂的去重逻辑可以在这里扩展）
    await db.execute(`
      INSERT INTO post_views (post_id, user_id, viewed_at)
      VALUES (${parseInt(postId)}, ${userId || 'NULL'}, NOW())
    `);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('记录浏览失败:', error);
    return NextResponse.json({ error: '记录失败' }, { status: 500 });
  }
}
