export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb, S3Storage } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../lib/ensure-tables';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';

// 初始化对象存储
const storage = new S3Storage({
  endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
  accessKey: '',
  secretKey: '',
  bucketName: process.env.COZE_BUCKET_NAME,
  region: 'cn-beijing',
});

export async function GET(request: NextRequest) {
  try {
    await ensureAllTables();

    const searchParams = request.nextUrl.searchParams;
    const limit = parseInt(searchParams.get('limit') || '10');
    const offset = parseInt(searchParams.get('offset') || '0');
    const categoryId = searchParams.get('categoryId'); // 支持按板块ID过滤
    const adminOnly = searchParams.get('adminOnly') === 'true'; // 只显示管理员发布的帖子

    const db = await getDb();

    // 检查帖子表是否存在
    const checkTableResult = await db.execute(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_name = 'posts'
      );
    `);

    const tableExists = checkTableResult?.rows?.[0]?.exists;

    if (!tableExists) {
      return NextResponse.json({
        success: true,
        posts: [],
        total: 0,
      });
    }

    // 检查is_featured字段是否存在
    const checkColumn = await db.execute(`
      SELECT column_name FROM information_schema.columns
      WHERE table_name = 'posts' AND column_name = 'is_featured'
    `);

    if (checkColumn.rows.length === 0) {
      // 添加is_featured字段
      await db.execute(`ALTER TABLE posts ADD COLUMN is_featured BOOLEAN DEFAULT FALSE`);
    }

    // 获取精选帖子列表（只返回已审核通过的帖子）
    let whereClause = "WHERE p.status = 'approved' AND p.is_featured = TRUE";

    // 添加板块筛选
    if (categoryId) {
      whereClause += ` AND p.category_id = ${parseInt(categoryId)}`;
    }

    // 添加管理员筛选
    if (adminOnly) {
      whereClause += ` AND u.email IN (${ADMIN_EMAILS.map(email => `'${email}'`).join(',')})`;
    }

    const result = await db.execute(
      `SELECT p.*, u.email as author,
              u.experience as author_experience,
              COALESCE(pc.comment_count, 0) as comments_count
       FROM posts p
       LEFT JOIN users u ON p.user_id = u.id
       LEFT JOIN (
         SELECT post_id, COUNT(*) as comment_count
         FROM post_comments
         GROUP BY post_id
       ) pc ON p.id = pc.post_id
       ${whereClause}
       ORDER BY p.is_pinned DESC, p.created_at DESC
       LIMIT ${limit} OFFSET ${offset}`
    );

    // 获取总数
    let countQuery = `SELECT COUNT(*) as total FROM posts p LEFT JOIN users u ON p.user_id = u.id ${whereClause}`;
    const countResult = await db.execute(countQuery);

    const posts = (result?.rows || []).map(async (post: any) => {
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
        status: post.status,
        rejectReason: post.reject_reason,
        isMascot: post.author === 'mascot@example.com',
        isAdmin: isAdmin,
        isTechSupport: isTechSupport,
        isFeatured: post.is_featured,
      };
    });

    const resolvedPosts = await Promise.all(posts);

    return NextResponse.json({
      success: true,
      posts: resolvedPosts,
      total: parseInt(String(countResult?.rows?.[0]?.total || '0')),
    });
  } catch (error) {
    console.error('获取精选帖子列表失败:', error);
    return NextResponse.json(
      { error: '获取精选帖子列表失败' },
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
