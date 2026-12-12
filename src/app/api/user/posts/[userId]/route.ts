export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';

/**
 * 获取当前用户发布的帖子列表（包含所有状态）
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

    // 检查帖子表是否存在
    const checkTable = await db.execute(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_name = 'posts'
      );
    `);

    if (!checkTable?.rows?.[0]?.exists) {
      return NextResponse.json({ success: true, posts: [] });
    }

    // 获取用户发布的帖子（包含所有状态）
    const result = await db.execute(
      `SELECT p.*, 
              COALESCE(pc.comment_count, 0) as comments_count
       FROM posts p
       LEFT JOIN (
         SELECT post_id, COUNT(*) as comment_count
         FROM post_comments
         GROUP BY post_id
       ) pc ON p.id = pc.post_id
       WHERE p.user_id = ${uid}
       ORDER BY p.created_at DESC`
    );

    const posts = (result?.rows || []).map((post: any) => ({
      id: post.id,
      title: post.title,
      content: post.content,
      category: getCategoryName(post.category_id),
      createdAt: formatTime(post.created_at),
      likes: post.likes || 0,
      comments: post.comments_count || 0,
      status: post.status,
    }));

    return NextResponse.json({
      success: true,
      posts,
    });
  } catch (error) {
    console.error('获取用户帖子失败:', error);
    return NextResponse.json(
      { success: false, error: '获取用户帖子失败' },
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
