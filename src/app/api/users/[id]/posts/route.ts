export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';

/**
 * 获取指定用户发布的帖子列表
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureAllTables();

    const { id } = await params;
    const userId = parseInt(id);

    if (isNaN(userId)) {
      return NextResponse.json({ error: '无效的用户ID' }, { status: 400 });
    }

    const searchParams = request.nextUrl.searchParams;
    const limit = parseInt(searchParams.get('limit') || '10');
    const offset = parseInt(searchParams.get('offset') || '0');

    const db = await getDb();

    // 获取用户发布的帖子
    const result = await db.execute(
      `SELECT p.*, u.email as author,
              u.username as author_username,
              u.experience as author_experience,
              COALESCE(pc.comment_count, 0) as comments_count
       FROM posts p
       LEFT JOIN users u ON p.user_id = u.id
       LEFT JOIN (
         SELECT post_id, COUNT(*) as comment_count
         FROM post_comments
         GROUP BY post_id
       ) pc ON p.id = pc.post_id
       WHERE p.user_id = ${userId} AND p.status = 'approved'
       ORDER BY p.created_at DESC
       LIMIT ${limit} OFFSET ${offset}`
    );

    // 获取总数
    const countResult = await db.execute(
      `SELECT COUNT(*) as total FROM posts WHERE user_id = ${userId} AND status = 'approved'`
    );

    const posts = (result?.rows || []).map((post: any) => {
      return {
        id: post.id,
        title: post.title,
        content: post.content,
        author: post.author,
        authorUsername: post.author_username,
        authorEmail: post.author,
        experience: post.author_experience || 0,
        category: getCategoryName(post.category_id),
        createdAt: new Date(post.created_at).toLocaleDateString('zh-CN'),
        likes: post.likes,
        comments: post.comments_count,
        isFeatured: post.is_featured || false,
      };
    });

    return NextResponse.json({
      success: true,
      posts,
      total: parseInt(String(countResult?.rows?.[0]?.total || '0')),
    });
  } catch (error) {
    console.error('获取用户帖子失败:', error);
    return NextResponse.json(
      { error: '获取用户帖子失败' },
      { status: 500 }
    );
  }
}

function getCategoryName(categoryId: number): string {
  const categories: Record<number, string> = {
    1: '模组交流',
    2: '技术交流',
    3: '资源分享',
    4: '闲聊',
    5: '杂谈',
    6: '剪辑交流',
    7: '3D建模',
    8: '建筑交流',
    9: '指令交流',
    10: '求助',
  };
  return categories[categoryId] || '其他';
}
