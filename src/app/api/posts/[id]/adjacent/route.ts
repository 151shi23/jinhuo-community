export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../../lib/ensure-tables';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureAllTables();

    const { id: postId } = await params;
    const db = await getDb();

    // 获取当前帖子的 channel_id 和 created_at
    const currentPostResult = await db.execute(
      `SELECT channel_id, created_at FROM posts WHERE id = ${parseInt(postId)}`
    );

    if (!currentPostResult || currentPostResult.rows.length === 0) {
      return NextResponse.json({ error: '帖子不存在' }, { status: 404 });
    }

    const currentPost = currentPostResult.rows[0];

    // 获取上一条帖子（同频道，比当前帖子早）
    const prevResult = await db.execute(`
      SELECT id, title FROM posts 
      WHERE channel_id = ${currentPost.channel_id} 
        AND id < ${parseInt(postId)} 
        AND deleted_at IS NULL
      ORDER BY id DESC LIMIT 1
    `);

    // 获取下一条帖子（同频道，比当前帖子晚）
    const nextResult = await db.execute(`
      SELECT id, title FROM posts 
      WHERE channel_id = ${currentPost.channel_id} 
        AND id > ${parseInt(postId)} 
        AND deleted_at IS NULL
      ORDER BY id ASC LIMIT 1
    `);

    return NextResponse.json({
      success: true,
      prev: prevResult.rows?.[0] || null,
      next: nextResult.rows?.[0] || null,
    });
  } catch (error) {
    console.error('获取相邻帖子失败:', error);
    return NextResponse.json({ error: '获取失败' }, { status: 500 });
  }
}
