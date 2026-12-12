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

export async function GET(request: NextRequest) {
  try {
    await ensureAllTables();

    const searchParams = request.nextUrl.searchParams;
    const limit = parseInt(searchParams.get('limit') || '20');
    const offset = parseInt(searchParams.get('offset') || '0');

    const db = await getDb();

    // 获取待审核的帖子（包含频道和图片信息）
    const result = await db.execute(
      `SELECT p.*, u.email as author, c.name as channel_name
       FROM posts p
       LEFT JOIN users u ON p.user_id = u.id
       LEFT JOIN channels c ON p.channel_id = c.id
       WHERE p.status = 'pending'
       ORDER BY p.created_at ASC
       LIMIT ${limit} OFFSET ${offset}`
    );

    // 获取总数
    const countResult = await db.execute(
      `SELECT COUNT(*) as total FROM posts WHERE status = 'pending'`
    );

    // 处理帖子数据，生成图片签名URL
    const posts = await Promise.all((result?.rows || []).map(async (post: any) => {
      let imageUrl = null;
      
      // 如果有 image_key，生成签名 URL
      if (post.image_key) {
        try {
          imageUrl = await storage.generatePresignedUrl({
            key: post.image_key,
            expireTime: 60 * 60, // 1小时
          });
        } catch (error) {
          console.error('生成图片签名URL失败:', error);
        }
      }

      return {
        id: post.id,
        title: post.title,
        content: post.content.substring(0, 200) + (post.content.length > 200 ? '...' : ''),
        author: post.author,
        category: getCategoryName(post.category_id),
        createdAt: new Date(post.created_at).toLocaleString('zh-CN'),
        customConfig: post.custom_config, // 添加自定义配置
        hasCustomConfig: !!post.custom_config, // 添加标识
        channelId: post.channel_id,  // 所属频道ID
        channelName: post.channel_name,  // 所属频道名称
        image: imageUrl,  // 帖子图片URL
      };
    }));

    return NextResponse.json({
      success: true,
      posts,
      total: parseInt(String(countResult?.rows?.[0]?.total || '0')),
    });
  } catch (error) {
    console.error('获取待审核帖子失败:', error);
    return NextResponse.json(
      { error: '获取待审核帖子失败' },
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
