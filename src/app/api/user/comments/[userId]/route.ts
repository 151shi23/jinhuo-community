export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';

/**
 * 获取当前用户发布的评论列表
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    await ensureAllTables();

    const { userId } = await params;
    const uid = parseInt(userId);

    if (isNaN(uid)) {
      return NextResponse.json({ success: false, error: '无效的用户ID' }, { status: 400 });
    }

    const db = await getDb();

    // 检查评论表是否存在
    const checkTable = await db.execute(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_name = 'post_comments'
      );
    `);

    if (!checkTable?.rows?.[0]?.exists) {
      return NextResponse.json({ success: true, comments: [] });
    }

    // 获取用户的评论
    const result = await db.execute(
      `SELECT pc.*, p.title as post_title
       FROM post_comments pc
       LEFT JOIN posts p ON pc.post_id = p.id
       WHERE pc.user_id = ${uid}
       ORDER BY pc.created_at DESC`
    );

    const comments = (result?.rows || []).map((comment: any) => ({
      id: comment.id,
      post_id: comment.post_id,
      post_title: comment.post_title || '未知帖子',
      content: comment.content,
      createdAt: formatTime(comment.created_at),
    }));

    return NextResponse.json({
      success: true,
      comments,
    });
  } catch (error) {
    console.error('获取用户评论失败:', error);
    return NextResponse.json(
      { success: false, error: '获取用户评论失败' },
      { status: 500 }
    );
  }
}

function formatTime(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diff = now.getTime() - date.getTime();
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) return '刚刚';
  if (minutes < 60) return `${minutes}分钟前`;
  if (hours < 24) return `${hours}小时前`;
  if (days < 7) return `${days}天前`;
  return date.toLocaleDateString('zh-CN');
}
