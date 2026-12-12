export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';

export async function GET(request: NextRequest) {
  try {
    await ensureAllTables();

    const searchParams = request.nextUrl.searchParams;
    const limit = parseInt(searchParams.get('limit') || '50');
    const offset = parseInt(searchParams.get('offset') || '0');

    const db = await getDb();

    // 获取所有评论
    const result = await db.execute(
      `SELECT pc.*, u.email as author_email, p.title as post_title
       FROM post_comments pc
       LEFT JOIN users u ON pc.user_id = u.id
       LEFT JOIN posts p ON pc.post_id = p.id
       ORDER BY pc.created_at DESC
       LIMIT ${limit} OFFSET ${offset}`
    );

    // 获取总数
    const countResult = await db.execute(
      `SELECT COUNT(*) as total FROM post_comments`
    );

    const comments = (result?.rows || []).map((comment: any) => {
      const isMascot = comment.author_email === 'mascot@example.com';
      return {
        id: comment.id,
        postId: comment.post_id,
        postTitle: comment.post_title || '未知帖子',
        author: comment.author_email || '未知用户',
        content: comment.content,
        createdAt: new Date(comment.created_at).toLocaleString('zh-CN'),
        likes: comment.likes || 0,
        isMascot,  // 是否是吉祥物的评论
      };
    });

    return NextResponse.json({
      success: true,
      comments,
      total: parseInt(String(countResult?.rows?.[0]?.total || '0')),
    });
  } catch (error) {
    console.error('获取评论列表失败:', error);
    return NextResponse.json(
      { error: '获取评论列表失败' },
      { status: 500 }
    );
  }
}
