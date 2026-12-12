export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb, S3Storage } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';

// 初始化对象存储
const storage = new S3Storage({
  endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
  accessKey: '',
  secretKey: '',
  bucketName: process.env.COZE_BUCKET_NAME,
  region: 'cn-beijing',
});

// 管理员邮箱列表
const ADMIN_EMAILS = [
  'admin1@example.com',
  'admin2@example.com',
  'superadmin@example.com',
  'admin3@example.com',
];

export async function GET(request: NextRequest) {
  try {
    await ensureAllTables();

    const authHeader = request.headers.get('Authorization');
    if (!authHeader) {
      return NextResponse.json({ error: '未授权' }, { status: 401 });
    }

    const userId = parseInt(authHeader.replace('Bearer ', ''));
    if (isNaN(userId)) {
      return NextResponse.json({ error: '无效的用户ID' }, { status: 401 });
    }

    const db = await getDb();

    // 检查帖子表是否存在
    const checkTableResult = await db.execute(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_name = 'post_likes'
      );
    `);

    const tableExists = checkTableResult?.rows?.[0]?.exists;

    if (!tableExists) {
      return NextResponse.json({
        success: true,
        posts: [],
      });
    }

    // 获取用户已点赞的帖子列表
    const result = await db.execute(
      `SELECT p.*, u.email as author,
              u.experience as author_experience
       FROM post_likes pl
       INNER JOIN posts p ON pl.post_id = p.id
       INNER JOIN users u ON p.user_id = u.id
       WHERE pl.user_id = ${userId}
       ORDER BY pl.created_at DESC`
    );

    const posts = (result?.rows || []).map(async (post: any) => {
      const isMascot = post.author === 'mascot@example.com';
      const isAdmin = ADMIN_EMAILS.includes(post.author);
      const isTechSupport = post.author === 'techsupport@example.com';

      // 生成图片URL（如果有）
      let imageUrl = null;
      if (post.image_key) {
        try {
          imageUrl = await storage.generatePresignedUrl({
            key: post.image_key,
            expireTime: 7 * 24 * 60 * 60, // 7 天
          });
        } catch (error) {
          console.error('生成图片URL失败:', error);
        }
      }

      return {
        id: post.id,
        title: post.title,
        content: post.content,
        author: post.author,
        authorEmail: post.author,
        experience: post.author_experience || 0,
        category: getCategoryName(post.category_id),
        createdAt: new Date(post.created_at).toLocaleDateString('zh-CN'),
        likes: post.likes,
        comments: post.comments_count,
        image: imageUrl,  // 添加图片URL
        isMascot,
        isAdmin,
        isTechSupport,
        isLiked: true,
      };
    });

    const resolvedPosts = await Promise.all(posts);

    return NextResponse.json({
      success: true,
      posts: resolvedPosts,
    });
  } catch (error) {
    console.error('获取已点赞帖子失败:', error);
    return NextResponse.json(
      { error: '获取已点赞帖子失败' },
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
