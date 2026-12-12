export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb, S3Storage } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../lib/ensure-tables';
import { createNotification } from '@/lib/notifications';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';
import { resolveRequestAuth, maskEmail } from '@/lib/security';
import { guardFeature } from '@/lib/aegis/punish';

// 初始化对象存储
const storage = new S3Storage({
  endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
  accessKey: '',
  secretKey: '',
  bucketName: process.env.COZE_BUCKET_NAME,
  region: 'cn-beijing',
});

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureAllTables();

    const { id: postId } = await params;

    // 安全加固：解析请求认证状态
    const auth = await resolveRequestAuth(request);
    const returnSensitive = auth.isSoftware || (auth.authenticated && auth.method === 'jwt');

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
      return NextResponse.json(
        { error: '帖子不存在' },
        { status: 404 }
      );
    }

    // 获取帖子详情
    const result = await db.execute(
      `SELECT p.*, u.email as author, u.username as author_username, u.experience as author_experience, c.name as channel_name
       FROM posts p
       LEFT JOIN users u ON p.user_id = u.id
       LEFT JOIN channels c ON p.channel_id = c.id
       WHERE p.id = ${parseInt(postId)}`
    );

    const post = result?.rows?.[0];

    if (!post) {
      return NextResponse.json(
        { error: '帖子不存在' },
        { status: 404 }
      );
    }

    // 检查帖子状态，普通用户只能查看已审核的帖子
    if (post.status !== 'approved') {
      // 如果帖子未审核，只有作者可以查看
      // 这里需要从请求中获取用户信息来判断
      // 暂时允许管理员和审核员查看所有帖子
      // 后续可以根据token或session判断用户身份
    }

    // 检查评论表是否存在
    const checkCommentsTable = await db.execute(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_name = 'post_comments'
      );
    `);

    const commentsTableExists = checkCommentsTable?.rows?.[0]?.exists;
    let comments: any[] = [];

    if (commentsTableExists) {
      // 获取评论列表
      const commentsResult = await db.execute(
        `SELECT pc.*, u.email as author, u.username as author_username, u.experience as author_experience
         FROM post_comments pc
         LEFT JOIN users u ON pc.user_id = u.id
         WHERE pc.post_id = ${parseInt(postId)}
         ORDER BY pc.created_at ASC`
      );

      comments = (commentsResult?.rows || []).map((comment: any) => {
        const isMascot = comment.author === 'mascot@example.com';
        const isAdmin = ADMIN_EMAILS.includes(comment.author);
        const isTechSupport = comment.author === 'techsupport@example.com';
        return {
          id: comment.id,
          userId: comment.user_id,
          author: returnSensitive ? comment.author : maskEmail(comment.author),
          authorUsername: comment.author_username,
          // 安全加固：未认证请求不返回 authorEmail
          authorEmail: returnSensitive ? comment.author : undefined,
          experience: comment.author_experience || 0,
          content: comment.content,
          createdAt: new Date(comment.created_at).toLocaleString('zh-CN'),
          likes: comment.likes || 0,
          isMascot,
          // 安全加固：未认证请求不暴露管理员/技术支持身份
          isAdmin: returnSensitive ? isAdmin : undefined,
          isTechSupport: returnSensitive ? isTechSupport : undefined,
        };
      });
    }

    const isMascotPost = post.author === 'mascot@example.com';
    const isAdminPost = ADMIN_EMAILS.includes(post.author as string);
    const isTechSupportPost = post.author === 'techsupport@example.com';

    // 获取帖子的话题
    let topics: { id: number; name: string }[] = [];
    try {
      const topicsResult = await db.execute(`
        SELECT t.id, t.name 
        FROM topics t 
        JOIN post_topics pt ON t.id = pt.topic_id 
        WHERE pt.post_id = ${parseInt(postId)}
      `);
      topics = (topicsResult?.rows || []).map((t: any) => ({ id: t.id, name: t.name }));
    } catch (e) {
      // 忽略错误
    }

    // 获取帖子的视频
    let video: { videoKey: string; duration: number; videoUrl?: string } | null = null;
    try {
      const videoResult = await db.execute(`
        SELECT video_key, duration 
        FROM post_videos 
        WHERE post_id = ${parseInt(postId)}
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
    let poll: { id: number; question: string; pollType: string; options: any[] } | null = null;
    try {
      const pollResult = await db.execute(`
        SELECT id, question, poll_type 
        FROM polls 
        WHERE post_id = ${parseInt(postId)}
        LIMIT 1
      `);
      if (pollResult?.rows?.length > 0) {
        const p = pollResult.rows[0] as any;
        // 获取投票选项
        const optionsResult = await db.execute(`
          SELECT id, text, votes 
          FROM poll_options 
          WHERE poll_id = ${p.id}
          ORDER BY display_order ASC
        `);
        poll = {
          id: p.id,
          question: p.question,
          pollType: p.poll_type,
          options: (optionsResult?.rows || []).map((o: any) => ({
            id: o.id,
            text: o.text,
            votes: o.votes || 0,
          })),
        };
      }
    } catch (e) {
      // 忽略错误
    }

    // 获取@提及的用户
    let mentions: { id: number; username: string }[] = [];
    try {
      const mentionsResult = await db.execute(`
        SELECT u.id, u.username 
        FROM post_mentions pm
        JOIN users u ON pm.user_id = u.id
        WHERE pm.post_id = ${parseInt(postId)}
      `);
      mentions = (mentionsResult?.rows || []).map((m: any) => ({
        id: m.id,
        username: m.username || maskEmail(m.email || ''),
      }));
    } catch (e) {
      // 忽略错误
    }

    // 生成图片URL（如果有）
    let imageUrl = null;
    let images: any[] = [];

    // 检查 post_images 表是否存在
    const checkPostImagesTable = await db.execute(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_name = 'post_images'
      );
    `);

    const postImagesTableExists = checkPostImagesTable?.rows?.[0]?.exists;

    if (postImagesTableExists) {
      // 获取所有图片
      const postImagesResult = await db.execute(
        `SELECT * FROM post_images WHERE post_id = ${parseInt(postId)} ORDER BY display_order ASC`
      );

      if (postImagesResult && postImagesResult.rows.length > 0) {
        // 动态生成所有图片的预签名URL
        for (const img of postImagesResult.rows) {
          try {
            const imageUrl = await storage.generatePresignedUrl({
              key: img.image_key as string,
              expireTime: 7 * 24 * 60 * 60, // 7 天
            });
            images.push({
              id: img.id,
              imageKey: img.image_key as string,
              imageUrl: imageUrl,
              displayOrder: img.display_order as number,
            });
          } catch (error) {
            console.error(`生成图片URL失败 [${img.image_key}]:`, error);
          }
        }

        // 第一张图片作为封面
        if (images.length > 0) {
          imageUrl = images[0].imageUrl;
        }
      } else if (post.image_key) {
        // 兼容旧数据，如果没有 post_images 记录但有 image_key
        try {
          imageUrl = await storage.generatePresignedUrl({
            key: post.image_key as string,
            expireTime: 7 * 24 * 60 * 60, // 7 天
          });
        } catch (error) {
          console.error('生成图片URL失败:', error);
        }
      }
    } else if (post.image_key) {
      // 兼容旧数据
      try {
        imageUrl = await storage.generatePresignedUrl({
          key: post.image_key as string,
          expireTime: 7 * 24 * 60 * 60, // 7 天
        });
      } catch (error) {
        console.error('生成图片URL失败:', error);
      }
    }

    return NextResponse.json({
      success: true,
      post: {
        id: post.id,
        userId: post.user_id,
        title: post.title,
        content: post.content,
        author: returnSensitive ? post.author : maskEmail(post.author as string),
        authorUsername: post.author_username,
        // 安全加固：未认证请求不返回 authorEmail
        authorEmail: returnSensitive ? post.author : undefined,
        experience: post.author_experience || 0,
        category: getCategoryName(post.category_id as number),
        createdAt: new Date(post.created_at as any).toLocaleString('zh-CN'),
        likes: post.likes,
        comments,
        image: imageUrl,
        images: images,
        isMascot: isMascotPost,
        // 安全加固：未认证请求不暴露管理员/技术支持身份
        isAdmin: returnSensitive ? isAdminPost : undefined,
        isTechSupport: returnSensitive ? isTechSupportPost : undefined,
        isFeatured: post.is_featured || false,
        isPinned: post.is_pinned || false,
        linkRecognition: post.link_recognition !== false,
        linkSettings: post.link_settings ? JSON.parse(post.link_settings as string) : {},
        customConfig: post.custom_config,
        channelId: post.channel_id,
        channelName: post.channel_name,
        aiSummary: post.ai_summary,
        // 新增字段
        postType: post.post_type || 'post',
        location: post.location,
        latitude: post.latitude,
        longitude: post.longitude,
        topics,
        video,
        poll,
        mentions,
      },
    });
  } catch (error) {
    console.error('获取帖子详情失败:', error);
    return NextResponse.json(
      { error: '获取帖子详情失败' },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureAllTables();

    const { id: postId } = await params;
    const body = await request.json();
    const { action, userId } = body;

    const db = await getDb();

    if (action === 'like') {
      // AEGIS 处罚检查（点赞功能限制）
      try {
        const aegisDenied = await guardFeature(parseInt(userId), 'like');
        if (aegisDenied) return aegisDenied;
      } catch { /* 限制检查失败不阻断点赞 */ }

      // 获取帖子信息
      const postResult = await db.execute(
        `SELECT id, user_id, title FROM posts WHERE id = ${parseInt(postId)}`
      );

      if (!postResult || postResult.rows.length === 0) {
        return NextResponse.json(
          { error: '帖子不存在' },
          { status: 404 }
        );
      }

      const post = postResult.rows[0];

      // 获取点赞者信息
      const likerResult = await db.execute(
        `SELECT email FROM users WHERE id = ${userId}`
      );

      const likerEmail = likerResult?.rows?.[0]?.email || '匿名用户';

      const checkLikeResult = await db.execute(
        `SELECT * FROM post_likes WHERE post_id = ${parseInt(postId)} AND user_id = ${userId}`
      );

      const checkLike = checkLikeResult?.rows || [];

      if (checkLike.length > 0) {
        // 取消点赞
        await db.execute(
          `DELETE FROM post_likes WHERE post_id = ${parseInt(postId)} AND user_id = ${userId}`
        );
        await db.execute(
          `UPDATE posts SET likes = likes - 1 WHERE id = ${parseInt(postId)}`
        );
      } else {
        // 添加点赞
        await db.execute(
          `INSERT INTO post_likes (post_id, user_id) VALUES (${parseInt(postId)}, ${userId})`
        );
        await db.execute(
          `UPDATE posts SET likes = likes + 1 WHERE id = ${parseInt(postId)}`
        );

        // 如果点赞者和帖子作者不是同一个人，创建通知
        if (post.user_id !== userId) {
          await createNotification(
            post.user_id as number,
            'like',
            `${likerEmail} 点赞了你的帖子 "${post.title}"`,
            parseInt(postId)
          );
        }
      }

      return NextResponse.json({ success: true });
    }

    if (action === 'edit') {
      const { title, content, categoryId, imageKey, linkSettings, customConfig, imagesToDelete, newImages } = body;

      if (!title || !content) {
        return NextResponse.json(
          { error: '标题和内容不能为空' },
          { status: 400 }
        );
      }

      // 处理链接设置
      let linkSettingsJson = '{}';
      if (linkSettings && typeof linkSettings === 'object') {
        linkSettingsJson = JSON.stringify(linkSettings);
      }

      // 处理自定义配置
      let customConfigValue = 'NULL';
      let shouldUpdateCustomConfig = false;
      if (customConfig !== undefined) {
        shouldUpdateCustomConfig = true;
        if (customConfig === null || customConfig === '') {
          customConfigValue = 'NULL';
        } else {
          // 验证JSON格式
          try {
            JSON.parse(customConfig);
            customConfigValue = `'${customConfig.replace(/'/g, "''")}'`;
          } catch (error) {
            return NextResponse.json(
              { error: '自定义配置的JSON格式不正确' },
              { status: 400 }
            );
          }
        }
      }

      // 检查帖子是否存在
      const postResult = await db.execute(
        `SELECT user_id FROM posts WHERE id = ${parseInt(postId)}`
      );

      if (!postResult || postResult.rows.length === 0) {
        return NextResponse.json(
          { error: '帖子不存在' },
          { status: 404 }
        );
      }

      const postUserId = postResult.rows[0].user_id;

      // 只有帖子作者可以编辑
      if (postUserId !== parseInt(userId as string)) {
        return NextResponse.json(
          { error: '只有帖子作者可以编辑帖子' },
          { status: 403 }
        );
      }

      // 1. 删除指定的图片
      if (imagesToDelete && Array.isArray(imagesToDelete) && imagesToDelete.length > 0) {
        for (const imageId of imagesToDelete) {
          // 获取图片信息
          const imageResult = await db.execute(
            `SELECT * FROM post_images WHERE id = ${parseInt(imageId)} AND post_id = ${parseInt(postId)}`
          );

          if (imageResult && imageResult.rows.length > 0) {
            const imageKey = imageResult.rows[0].image_key as string;

            // 删除S3对象
            try {
              await storage.deleteFile({
                fileKey: imageKey,
              });
              console.log(`删除图片成功 [${imageKey}]`);
            } catch (error) {
              console.error(`删除图片失败 [${imageKey}]:`, error);
            }

            // 删除数据库记录
            await db.execute(
              `DELETE FROM post_images WHERE id = ${parseInt(imageId)}`
            );
          }
        }
      }

      // 2. 添加新图片
      if (newImages && Array.isArray(newImages) && newImages.length > 0) {
        // 获取当前最大display_order
        const maxOrderResult = await db.execute(
          `SELECT COALESCE(MAX(display_order), -1) as max_order FROM post_images WHERE post_id = ${parseInt(postId)}`
        );
        let maxOrder = (maxOrderResult?.rows?.[0]?.max_order ?? -1) as number;

        for (const newImage of newImages) {
          try {
            const imageKey = newImage.imageKey;
            
            // 插入图片记录
            await db.execute(
              `INSERT INTO post_images (post_id, image_key, display_order, created_at) 
               VALUES (${parseInt(postId)}, '${imageKey}', ${maxOrder + 1}, NOW())`
            );

            maxOrder += 1;
            console.log(`添加新图片成功 [${imageKey}]`);
          } catch (error) {
            console.error('添加新图片失败:', error);
          }
        }
      }

      // 3. 更新帖子基本信息
      let updateQuery = `UPDATE posts SET title = '${(title as string).replace(/'/g, "''")}', content = '${(content as string).replace(/'/g, "''")}', updated_at = NOW()`;

      if (categoryId) {
        updateQuery += `, category_id = ${parseInt(categoryId as string)}`;
      }

      if (imageKey !== undefined) {
        if (imageKey === null || imageKey === '') {
          updateQuery += `, image_key = NULL`;
        } else {
          updateQuery += `, image_key = '${(imageKey as string).replace(/'/g, "''")}'`;
        }
      }

      updateQuery += `, link_settings = '${linkSettingsJson.replace(/'/g, "''")}'`;

      // 只有明确传递customConfig时才更新
      if (shouldUpdateCustomConfig) {
        updateQuery += `, custom_config = ${customConfigValue}`;
      }

      updateQuery += ` WHERE id = ${parseInt(postId)}`;

      await db.execute(updateQuery);

      // 4. 更新封面图片（将第一张图片的image_key设置为posts.image_key）
      const firstImageResult = await db.execute(
        `SELECT image_key FROM post_images WHERE post_id = ${parseInt(postId)} ORDER BY display_order ASC LIMIT 1`
      );

      if (firstImageResult && firstImageResult.rows.length > 0) {
        const firstImageKey = firstImageResult.rows[0].image_key;
        await db.execute(
          `UPDATE posts SET image_key = '${firstImageKey as string}' WHERE id = ${parseInt(postId)}`
        );
      } else {
        // 如果没有图片，清空image_key
        await db.execute(
          `UPDATE posts SET image_key = NULL WHERE id = ${parseInt(postId)}`
        );
      }

      return NextResponse.json({
        success: true,
        message: '帖子更新成功',
      });
    }

    return NextResponse.json(
      { error: '无效的操作' },
      { status: 400 }
    );
  } catch (error) {
    console.error('更新帖子失败:', error);
    return NextResponse.json(
      { error: '更新失败' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureAllTables();

    const { id: postId } = await params;
    const searchParams = request.nextUrl.searchParams;
    const userId = searchParams.get('userId');
    const userEmail = searchParams.get('userEmail'); // 新增：支持邮箱验证
    const channelId = searchParams.get('channelId'); // 获取频道ID
    
    const db = await getDb();

    // 检查帖子是否存在，并获取帖子信息
    const postResult = await db.execute(
      `SELECT p.*, u.email as author_email FROM posts p
       LEFT JOIN users u ON p.user_id = u.id
       WHERE p.id = ${parseInt(postId)}`
    );

    if (!postResult || postResult.rows.length === 0) {
      return NextResponse.json(
        { error: '帖子不存在' },
        { status: 404 }
      );
    }

    const post = postResult.rows[0];

    // 权限检查
    let canDelete = false;
    
    // 如果提供了邮箱，直接验证
    if (userEmail && ADMIN_EMAILS.includes(userEmail)) {
      canDelete = true;
    }
    
    if (!canDelete && userId) {
      // 获取当前用户信息
      const userResult = await db.execute(
        `SELECT email FROM users WHERE id = ${parseInt(userId)}`
      );
      const currentUserEmail = (userResult.rows[0] as any)?.email || '';
      
      // 1. 论坛管理员可以删除任何帖子
      if (ADMIN_EMAILS.includes(currentUserEmail)) {
        canDelete = true;
      }
      
      // 2. 帖子作者可以删除自己的帖子
      if ((post as any).user_id === parseInt(userId)) {
        canDelete = true;
      }
      
      // 3. 论坛审核员可以删除任何帖子
      if (!canDelete) {
        const moderatorResult = await db.execute(
          `SELECT id FROM moderators WHERE user_id = ${parseInt(userId)} OR user_email = '${currentUserEmail}'`
        );
        if (moderatorResult.rows.length > 0) {
          canDelete = true;
        }
      }
      
      // 4. 频道管理员可以删除该频道的帖子（仅限该频道）
      if (!canDelete) {
        // 优先使用帖子所属的频道ID，如果没有则使用URL参数中的channelId
        const postChannelId = (post as any).channel_id || (channelId ? parseInt(channelId) : null);
        
        if (postChannelId) {
          // 检查是否是频道管理员
          const adminResult = await db.execute(`
            SELECT id FROM channel_admins 
            WHERE channel_id = ${postChannelId} AND user_id = ${parseInt(userId)}
          `);
          if (adminResult.rows.length > 0) {
            canDelete = true;
          }
          
          // 检查是否是频道创建者
          if (!canDelete) {
            const channelResult = await db.execute(`
              SELECT creator_id FROM channels WHERE id = ${postChannelId}
            `);
            if ((channelResult.rows[0] as any)?.creator_id === parseInt(userId)) {
              canDelete = true;
            }
          }
        }
      }
    }

    if (!canDelete) {
      return NextResponse.json(
        { error: '没有权限删除此帖子' },
        { status: 403 }
      );
    }

    // 检查post_images表是否存在
    const checkPostImagesTable = await db.execute(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables
        WHERE table_schema = 'public'
        AND table_name = 'post_images'
      );
    `);

    const postImagesTableExists = checkPostImagesTable?.rows?.[0]?.exists;

    if (postImagesTableExists) {
      // 获取所有关联图片
      const imagesResult = await db.execute(
        `SELECT image_key FROM post_images WHERE post_id = ${parseInt(postId)}`
      );

      if (imagesResult && imagesResult.rows.length > 0) {
        // 删除S3对象
        for (const img of imagesResult.rows) {
          try {
            await storage.deleteFile({
              fileKey: img.image_key as string,
            });
            console.log(`删除帖子图片成功 [${img.image_key}]`);
          } catch (error) {
            console.error(`删除帖子图片失败 [${img.image_key}]:`, error);
          }
        }
      }
    }

    // 删除帖子（级联删除会自动删除相关的评论和点赞）
    await db.execute(
      `DELETE FROM posts WHERE id = ${parseInt(postId)}`
    );
    
    // 更新频道帖子计数
    if (post.channel_id) {
      await db.execute(`
        UPDATE channels 
        SET post_count = GREATEST(0, post_count - 1)
        WHERE id = ${post.channel_id}
      `);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('删除帖子失败:', error);
    return NextResponse.json(
      { error: '删除帖子失败' },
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
