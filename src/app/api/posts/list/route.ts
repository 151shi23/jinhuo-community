export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb, S3Storage } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../lib/ensure-tables';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';
import { resolveRequestAuth, maskEmail } from '@/lib/security';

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

    // 安全加固：解析请求认证状态，决定是否返回敏感字段
    const auth = await resolveRequestAuth(request);
    const returnSensitive = auth.isSoftware || (auth.authenticated && auth.method === 'jwt');

    const searchParams = request.nextUrl.searchParams;
    const limit = parseInt(searchParams.get('limit') || '20');
    const offset = parseInt(searchParams.get('offset') || '0');
    const userId = searchParams.get('userId'); // 支持按用户ID过滤
    const categoryId = searchParams.get('categoryId'); // 支持按板块ID过滤
    const adminOnly = searchParams.get('adminOnly') === 'true'; // 只显示管理员发布的帖子
    const channelId = searchParams.get('channelId'); // 支持按频道ID过滤
    const search = searchParams.get('search'); // 支持搜索（用户名称、ID、帖子标题、内容）
    const topicId = searchParams.get('topicId'); // 支持按话题ID过滤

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

    // 构建查询条件
    let whereClause = '';
    let queryParams = '';

    const includeAll = searchParams.get('includeAll') === 'true';

    if (userId) {
      // 查看自己的帖子时，显示所有状态的帖子
      whereClause = `WHERE p.user_id = ${parseInt(userId)}`;
    } else if (includeAll) {
      // 管理员查看所有状态的帖子
      whereClause = ''; // 不添加过滤条件，显示所有帖子
    } else {
      // 查看所有帖子时，只显示已审核通过的帖子
      whereClause = `WHERE p.status = 'approved'`;
    }

    // 添加板块筛选
    if (categoryId) {
      if (whereClause === '') {
        whereClause = `WHERE p.category_id = ${parseInt(categoryId)}`;
      } else {
        whereClause += ` AND p.category_id = ${parseInt(categoryId)}`;
      }
    }

    // 添加管理员筛选
    if (adminOnly) {
      if (whereClause === '') {
        whereClause = `WHERE u.email IN (${ADMIN_EMAILS.map(email => `'${email}'`).join(',')})`;
      } else {
        whereClause += ` AND u.email IN (${ADMIN_EMAILS.map(email => `'${email}'`).join(',')})`;
      }
    }

    // 添加频道筛选
    if (channelId) {
      if (whereClause === '') {
        whereClause = `WHERE p.channel_id = ${parseInt(channelId)}`;
      } else {
        whereClause += ` AND p.channel_id = ${parseInt(channelId)}`;
      }
    }

    // 添加话题筛选
    if (topicId) {
      if (whereClause === '') {
        whereClause = `WHERE p.id IN (SELECT post_id FROM post_topics WHERE topic_id = ${parseInt(topicId)})`;
      } else {
        whereClause += ` AND p.id IN (SELECT post_id FROM post_topics WHERE topic_id = ${parseInt(topicId)})`;
      }
    }

    // 添加搜索功能（支持搜索用户名称、ID、帖子标题、内容）
    if (search) {
      const searchValue = search.trim();
      const isNumericSearch = !isNaN(parseInt(searchValue));
      
      // 构建搜索条件
      const searchConditions = [];
      
      // 搜索帖子标题
      searchConditions.push(`p.title ILIKE '%${searchValue.replace(/'/g, "''")}%'`);
      
      // 搜索帖子内容
      searchConditions.push(`p.content ILIKE '%${searchValue.replace(/'/g, "''")}%'`);
      
      // 搜索用户名称
      searchConditions.push(`u.username ILIKE '%${searchValue.replace(/'/g, "''")}%'`);
      
      // 搜索用户邮箱
      searchConditions.push(`u.email ILIKE '%${searchValue.replace(/'/g, "''")}%'`);
      
      // 如果是数字，也搜索用户ID
      if (isNumericSearch) {
        searchConditions.push(`p.user_id = ${parseInt(searchValue)}`);
      }
      
      const searchClause = `(${searchConditions.join(' OR ')})`;
      
      if (whereClause === '') {
        whereClause = `WHERE ${searchClause}`;
      } else {
        whereClause += ` AND ${searchClause}`;
      }
    }

    // 获取帖子列表
    const result = await db.execute(
      `SELECT p.*, u.email as author,
              u.username as author_username,
              u.avatar as author_avatar,
              u.experience as author_experience,
              COALESCE(pc.comment_count, 0) as comments_count,
              c.name as channel_name
       FROM posts p
       LEFT JOIN users u ON p.user_id = u.id
       LEFT JOIN (
         SELECT post_id, COUNT(*) as comment_count
         FROM post_comments
         GROUP BY post_id
       ) pc ON p.id = pc.post_id
       LEFT JOIN channels c ON p.channel_id = c.id
       ${whereClause}
       ORDER BY p.is_pinned DESC, p.created_at DESC
       LIMIT ${limit} OFFSET ${offset}`
    );

    // 获取总数
    let countQuery = '';
    if (userId) {
      countQuery = `SELECT COUNT(*) as total FROM posts WHERE user_id = ${parseInt(userId)}`;
    } else if (includeAll) {
      countQuery = `SELECT COUNT(*) as total FROM posts`;
    } else {
      countQuery = `SELECT COUNT(*) as total FROM posts WHERE status = 'approved'`;
    }

    // 添加板块筛选到countQuery
    if (categoryId) {
      if (countQuery.includes('WHERE')) {
        countQuery += ` AND category_id = ${parseInt(categoryId)}`;
      } else {
        countQuery += ` WHERE category_id = ${parseInt(categoryId)}`;
      }
    }

    // 添加管理员筛选到countQuery
    if (adminOnly) {
      countQuery = `SELECT COUNT(*) as total FROM posts p LEFT JOIN users u ON p.user_id = u.id`;
      if (!countQuery.includes('WHERE')) {
        countQuery += ` WHERE u.email IN (${ADMIN_EMAILS.map(email => `'${email}'`).join(',')})`;
      } else {
        countQuery += ` AND u.email IN (${ADMIN_EMAILS.map(email => `'${email}'`).join(',')})`;
      }
    }

    // 添加频道筛选到countQuery
    if (channelId) {
      if (countQuery.includes('WHERE')) {
        countQuery += ` AND channel_id = ${parseInt(channelId)}`;
      } else {
        countQuery += ` WHERE channel_id = ${parseInt(channelId)}`;
      }
    }

    // 添加话题筛选到countQuery
    if (topicId) {
      if (countQuery.includes('WHERE')) {
        countQuery += ` AND id IN (SELECT post_id FROM post_topics WHERE topic_id = ${parseInt(topicId)})`;
      } else {
        countQuery += ` WHERE id IN (SELECT post_id FROM post_topics WHERE topic_id = ${parseInt(topicId)})`;
      }
    }

    // 添加搜索到countQuery
    if (search) {
      const searchValue = search.trim();
      const isNumericSearch = !isNaN(parseInt(searchValue));
      
      // 需要join users表来搜索用户名
      if (!countQuery.includes('LEFT JOIN users') && !countQuery.includes('JOIN users')) {
        countQuery = countQuery.replace('FROM posts', 'FROM posts p LEFT JOIN users u ON p.user_id = u.id');
      }
      
      // 构建搜索条件
      const searchConditions = [];
      
      // 搜索帖子标题
      searchConditions.push(`p.title ILIKE '%${searchValue.replace(/'/g, "''")}%'`);
      
      // 搜索帖子内容
      searchConditions.push(`p.content ILIKE '%${searchValue.replace(/'/g, "''")}%'`);
      
      // 搜索用户名称
      searchConditions.push(`u.username ILIKE '%${searchValue.replace(/'/g, "''")}%'`);
      
      // 搜索用户邮箱
      searchConditions.push(`u.email ILIKE '%${searchValue.replace(/'/g, "''")}%'`);
      
      // 如果是数字，也搜索用户ID
      if (isNumericSearch) {
        searchConditions.push(`p.user_id = ${parseInt(searchValue)}`);
      }
      
      const searchClause = `(${searchConditions.join(' OR ')})`;
      
      if (countQuery.includes('WHERE')) {
        countQuery += ` AND ${searchClause}`;
      } else {
        countQuery += ` WHERE ${searchClause}`;
      }
    }

    const countResult = await db.execute(countQuery);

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

      // 获取帖子的话题
      let topics: {id: number; name: string}[] = [];
      try {
        const topicsResult = await db.execute(`
          SELECT t.id, t.name 
          FROM topics t 
          JOIN post_topics pt ON t.id = pt.topic_id 
          WHERE pt.post_id = ${post.id}
        `);
        topics = (topicsResult?.rows || []).map((t: any) => ({ id: t.id, name: t.name }));
      } catch (e) {
        // 忽略错误
      }

      // 获取帖子的视频
      let video: {videoKey: string; duration: number; videoUrl?: string} | null = null;
      try {
        const videoResult = await db.execute(`
          SELECT video_key, duration 
          FROM post_videos 
          WHERE post_id = ${post.id}
          LIMIT 1
        `);
        if (videoResult?.rows?.length > 0) {
          const v = videoResult.rows[0] as any;
          let videoUrl: string | undefined = undefined;
          try {
            videoUrl = await storage.generatePresignedUrl({
              key: v.video_key,
              expireTime: 7 * 24 * 60 * 60,
            });
          } catch (e) {}
          video = { videoKey: v.video_key, duration: v.duration, videoUrl };
        }
      } catch (e) {
        // 忽略错误
      }

      // 获取帖子的投票
      let poll: {id: number; question: string} | null = null;
      try {
        const pollResult = await db.execute(`
          SELECT id, question 
          FROM polls 
          WHERE post_id = ${post.id}
          LIMIT 1
        `);
        if (pollResult?.rows?.length > 0) {
          const p = pollResult.rows[0] as any;
          poll = { id: p.id, question: p.question };
        }
      } catch (e) {
        // 忽略错误
      }

      // 生成作者头像签名URL（原始存储key无法直接访问）
      let authorAvatarUrl: string | null = null;
      const authorAvatarKey = post.author_avatar ? String(post.author_avatar) : null;
      if (authorAvatarKey && !authorAvatarKey.startsWith('http')) {
        try {
          authorAvatarUrl = await storage.generatePresignedUrl({
            key: authorAvatarKey,
            expireTime: 7 * 24 * 60 * 60, // 7 天
          });
        } catch (e) {
          authorAvatarUrl = null;
        }
      } else {
        authorAvatarUrl = authorAvatarKey;
      }

      // 确定匹配类型（标题匹配优先）
      let matchType: 'title' | 'content' | 'user' = 'content';
      if (search) {
        const searchLower = search.toLowerCase();
        if (post.title?.toLowerCase().includes(searchLower)) {
          matchType = 'title';
        } else if (post.content?.toLowerCase().includes(searchLower)) {
          matchType = 'content';
        } else if (post.author_username?.toLowerCase().includes(searchLower) || 
                   post.author?.toLowerCase().includes(searchLower)) {
          matchType = 'user';
        }
      }

      return {
        id: post.id,
        userId: post.user_id,
        title: post.title,
        content: post.content,
        author: returnSensitive ? post.author : maskEmail(post.author),
        authorUsername: post.author_username,
        authorAvatar: authorAvatarUrl,
        // 安全加固：未认证请求不返回 authorEmail
        authorEmail: returnSensitive ? post.author : undefined,
        experience: post.author_experience || 0,
        category: getCategoryName(post.category_id),
        createdAt: new Date(post.created_at).toLocaleDateString('zh-CN'),
        likes: post.likes,
        comments: post.comments_count,
        image: imageUrl,
        status: post.status,
        // 安全加固：rejectReason 仅管理员可见
        rejectReason: returnSensitive ? post.reject_reason : undefined,
        isMascot,
        // 安全加固：未认证请求不暴露管理员/技术支持身份
        isAdmin: returnSensitive ? isAdmin : undefined,
        isTechSupport: returnSensitive ? isTechSupport : undefined,
        isFeatured: post.is_featured || false,
        isPinned: post.is_pinned || false,
        matchType,
        channelId: post.channel_id,
        channelName: post.channel_name,
        customConfig: post.custom_config,
        hasCustomConfig: !!post.custom_config,
        // 新增字段
        location: post.location,
        latitude: post.latitude,
        longitude: post.longitude,
        topics,
        video,
        poll,
        postType: post.post_type,
      };
    });

    const resolvedPosts = await Promise.all(posts);

    // 如果有搜索，单独获取匹配的用户列表
    let matchedUsers: any[] = [];
    if (search) {
      const searchValue = search.trim().replace(/'/g, "''");
      const usersResult = await db.execute(`
        SELECT DISTINCT id, username, email, experience
        FROM users
        WHERE username ILIKE '%${searchValue}%' OR email ILIKE '%${searchValue}%'
        LIMIT 10
      `);
      
      matchedUsers = (usersResult?.rows || []).map((u: any) => ({
        id: u.id,
        username: u.username || maskEmail(u.email || ''),
        // 安全加固：未认证请求脱敏邮箱
        email: returnSensitive ? u.email : maskEmail(u.email),
        experience: u.experience || 0,
        // 安全加固：未认证请求不暴露管理员/技术支持身份
        isAdmin: returnSensitive ? ADMIN_EMAILS.includes(u.email) : undefined,
        isMascot: u.email === 'mascot@example.com',
        isTechSupport: returnSensitive ? (u.email === 'techsupport@example.com') : undefined,
      }));
    }

    return NextResponse.json({
      success: true,
      posts: resolvedPosts,
      total: parseInt(String(countResult?.rows?.[0]?.total || '0')),
      matchedUsers, // 匹配的用户列表
    });
  } catch (error) {
    console.error('获取帖子列表失败:', error);
    return NextResponse.json(
      { error: '获取帖子列表失败' },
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
