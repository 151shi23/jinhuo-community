import { NextRequest, NextResponse } from 'next/server';
import { getDb, S3Storage } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../lib/ensure-tables';
import { checkPostContent, ensureContentLogTables } from '../lib/aegis-middleware';
import { checkUserBanStatus } from '../lib/ban-check';
import { maskEmail } from '@/lib/security';
import { guardFeature } from '@/lib/aegis/punish';

// 初始化对象存储
const storage = new S3Storage({
  endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
  accessKey: '',
  secretKey: '',
  bucketName: process.env.COZE_BUCKET_NAME,
  region: 'cn-beijing',
});

export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();
    await ensureContentLogTables();

    const body = await request.json();
    const { 
      userId, 
      title, 
      content, 
      categoryId, 
      channelId, 
      imageKeys, 
      linkSettings, 
      customConfig,
      // 新增字段
      postType = 'post',
      videoKey,
      videoDuration,
      videoWidth,
      videoHeight,
      videoFileSize,
      thumbnailKey,
      location,
      latitude,
      longitude,
      mentions = [],
      topics = [],
      poll
    } = body;

    // 验证必填字段
    if (!userId || !title || !content || !categoryId) {
      return NextResponse.json(
        { error: '缺少必填字段' },
        { status: 400 }
      );
    }

    // AEGIS 处罚检查：发帖功能限制
    const aegisPostDenial = await guardFeature(userId, 'post');
    if (aegisPostDenial) return aegisPostDenial;

    // 检查用户是否被封禁
    const banCheck = await checkUserBanStatus(userId);
    if (banCheck.banned) {
      return NextResponse.json(
        { error: `无法发布帖子：${banCheck.reason}` },
        { status: 403 }
      );
    }

    // ========== AEGIS 内容安全检测 ==========
    console.log('[AEGIS] 开始检测帖子内容...');
    const aegisResult = await checkPostContent(title, content, userId);
    
    if (!aegisResult.passed) {
      console.log('[AEGIS] 帖子被拦截:', aegisResult.message);
      return NextResponse.json(
        { 
          error: '内容审核未通过',
          reason: aegisResult.message,
          riskLevel: aegisResult.detection.riskLevel,
          detections: {
            aiGenerated: aegisResult.detection.detections.aiGenerated.detected,
            spam: aegisResult.detection.detections.spam.detected,
            violation: aegisResult.detection.detections.violation.detected
          }
        },
        { status: 403 }
      );
    }
    
    console.log('[AEGIS] 帖子检测通过, 风险等级:', aegisResult.detection.riskLevel);

    // 处理链接设置
    let linkSettingsJson = '{}';
    if (linkSettings && typeof linkSettings === 'object') {
      linkSettingsJson = JSON.stringify(linkSettings);
    }

    // 处理自定义配置
    let customConfigValue = 'NULL';
    if (customConfig && customConfig.trim()) {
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

    // 处理频道ID
    const channelIdValue = channelId ? parseInt(channelId) : 'NULL';

    // 处理位置信息
    const locationValue = location ? `'${location.replace(/'/g, "''")}'` : 'NULL';
    const latitudeValue = latitude ? parseFloat(latitude) : 'NULL';
    const longitudeValue = longitude ? parseFloat(longitude) : 'NULL';

    const db = await getDb();

    // 获取用户邮箱
    const userResult = await db.execute(
      `SELECT email FROM users WHERE id = ${userId}`
    );

    if (!userResult || userResult.rows.length === 0) {
      return NextResponse.json(
        { error: '用户不存在' },
        { status: 404 }
      );
    }

    // 根据AEGIS检测结果决定帖子状态
    const postStatus = aegisResult.shouldReview ? 'pending' : 'pending';

    // 插入帖子（包含新字段）
    const insertQuery = `INSERT INTO posts (user_id, category_id, channel_id, title, content, likes, comments_count, status, link_recognition, link_settings, custom_config, post_type, location, latitude, longitude)
         VALUES (${userId}, ${categoryId}, ${channelIdValue}, '${title.replace(/'/g, "''")}', '${content.replace(/'/g, "''")}', 0, 0, '${postStatus}', TRUE, '${linkSettingsJson.replace(/'/g, "''")}', ${customConfigValue}, '${postType}', ${locationValue}, ${latitudeValue}, ${longitudeValue})
         RETURNING *`;

    const result = await db.execute(insertQuery);
    const post = result?.rows?.[0];

    if (!post) {
      return NextResponse.json(
        { error: '发布失败' },
        { status: 500 }
      );
    }

    const postId = post.id;

    // 保存图片
    let images: any[] = [];
    if (imageKeys && Array.isArray(imageKeys) && imageKeys.length > 0) {
      for (let i = 0; i < imageKeys.length; i++) {
        const imageKey = imageKeys[i];
        await db.execute(`
          INSERT INTO post_images (post_id, image_key, display_order)
          VALUES (${postId}, '${imageKey.replace(/'/g, "''")}', ${i})
        `);
        images.push({ imageKey, displayOrder: i });
      }
      
      // 设置第一张图片作为封面
      await db.execute(`
        UPDATE posts SET image_key = '${images[0].imageKey.replace(/'/g, "''")}' WHERE id = ${postId}
      `);
    }

    // 保存视频信息 - 无论帖子类型如何，只要有视频就保存
    if (videoKey) {
      await db.execute(`
        INSERT INTO post_videos (post_id, video_key, thumbnail_key, duration, width, height, file_size, display_order)
        VALUES (${postId}, '${videoKey.replace(/'/g, "''")}', ${thumbnailKey ? `'${thumbnailKey.replace(/'/g, "''")}'` : 'NULL'}, ${videoDuration || 0}, ${videoWidth || 0}, ${videoHeight || 0}, ${videoFileSize || 0}, 0)
      `);
    }

    // 处理@提及
    if (mentions && mentions.length > 0) {
      for (const mentionedUserId of mentions) {
        // 检查被提及的用户是否存在
        const mentionedUser = await db.execute(`SELECT id FROM users WHERE id = ${mentionedUserId}`);
        if (mentionedUser.rows.length > 0) {
          await db.execute(`
            INSERT INTO post_mentions (post_id, user_id, mentioned_by)
            VALUES (${postId}, ${mentionedUserId}, ${userId})
            ON CONFLICT (post_id, user_id) DO NOTHING
          `);
        }
      }
    }

    // 处理话题
    if (topics && topics.length > 0) {
      for (const topicItem of topics) {
        let topicId: number;
        
        if (typeof topicItem === 'number') {
          // 已有话题ID
          topicId = topicItem;
        } else if (typeof topicItem === 'string') {
          // 话题名称，检查是否存在或创建新话题
          const topicName = topicItem.startsWith('#') ? topicItem.slice(1) : topicItem;
          const existingTopic = await db.execute(`
            SELECT id FROM topics WHERE name = '${topicName.replace(/'/g, "''")}'
          `);
          
          if (existingTopic.rows.length > 0) {
            topicId = (existingTopic.rows[0] as any).id;
          } else {
            // 创建新话题
            const newTopic = await db.execute(`
              INSERT INTO topics (name, creator_id, post_count)
              VALUES ('${topicName.replace(/'/g, "''")}', ${userId}, 1)
              RETURNING id
            `);
            topicId = (newTopic.rows[0] as any).id;
          }
        } else {
          continue;
        }
        
        // 关联帖子和话题
        await db.execute(`
          INSERT INTO post_topics (post_id, topic_id)
          VALUES (${postId}, ${topicId})
          ON CONFLICT (post_id, topic_id) DO NOTHING
        `);
        
        // 更新话题帖子计数
        await db.execute(`
          UPDATE topics SET post_count = post_count + 1, updated_at = NOW() WHERE id = ${topicId}
        `);
      }
    }

    // 处理投票
    if (postType === 'poll' && poll) {
      const pollResult = await db.execute(`
        INSERT INTO polls (post_id, question, poll_type, allow_custom_option, is_anonymous, show_results_before_vote, max_choices, ends_at)
        VALUES (${postId}, '${poll.question.replace(/'/g, "''")}', '${poll.pollType || 'single'}', ${poll.allowCustomOption ? 'TRUE' : 'FALSE'}, ${poll.isAnonymous ? 'TRUE' : 'FALSE'}, ${poll.showResultsBeforeVote ? 'TRUE' : 'FALSE'}, ${poll.maxChoices || 1}, ${poll.endsAt ? `'${poll.endsAt}'` : 'NULL'})
        RETURNING id
      `);
      
      const pollId = pollResult.rows[0].id;
      
      // 保存投票选项
      if (poll.options && poll.options.length > 0) {
        for (let i = 0; i < poll.options.length; i++) {
          const option = poll.options[i];
          await db.execute(`
            INSERT INTO poll_options (poll_id, option_text, option_image_key, display_order)
            VALUES (${pollId}, '${option.text.replace(/'/g, "''")}', ${option.imageKey ? `'${option.imageKey.replace(/'/g, "''")}'` : 'NULL'}, ${i})
          `);
        }
      }
    }

    // 更新频道帖子计数
    if (channelId) {
      await db.execute(`
        UPDATE channels 
        SET post_count = post_count + 1,
            today_post_count = today_post_count + 1,
            last_post_date = CURRENT_DATE
        WHERE id = ${parseInt(channelId)}
      `);
    }

    // 返回结果
    return NextResponse.json({
      success: true,
      post: {
        id: postId,
        title: post.title,
        content: post.content,
        author: maskEmail(String(userResult.rows[0].email || '')),
        category: getCategoryName(categoryId),
        createdAt: new Date(post.created_at as any).toLocaleDateString('zh-CN'),
        likes: post.likes,
        comments: post.comments_count,
        postType,
        location,
        topics: topics.length,
        hasPoll: postType === 'poll',
      },
      aegis: {
        checked: true,
        riskLevel: aegisResult.detection.riskLevel,
        riskScore: aegisResult.detection.riskScore,
        message: aegisResult.message
      }
    });
  } catch (error) {
    console.error('发布帖子失败:', error);
    return NextResponse.json(
      { error: '发布失败，请重试' },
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
