export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../lib/ensure-tables';
import { S3Storage } from 'coze-coding-dev-sdk';
import { aiReviewer } from '../../lib/ai-reviewer';
import { createHash } from 'crypto';
import {
  calculatePerceptualHash,
  isSimilarImage,
  calculateHammingDistance
} from '../../lib/perceptual-hash';
import { sendTaskReviewNotification } from '../../lib/email-sender';
import { checkTaskManualReviewEnabled, checkTaskAIReviewEnabled } from '../../lib/system-config';
import { guardFeature } from '@/lib/aegis/punish';

// 初始化对象存储
const storage = new S3Storage({
  endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
  accessKey: '',
  secretKey: '',
  bucketName: process.env.COZE_BUCKET_NAME,
  region: 'cn-beijing',
});

// 转义 SQL 字符串中的单引号
function escapeSqlString(str: string): string {
  return str.replace(/'/g, "''");
}

// 上传图片到对象存储
async function uploadImages(files: File[]): Promise<string[]> {
  const fileKeys: string[] = [];

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    const timestamp = Date.now();
    const ext = file.name.split('.').pop() || 'jpg';
    const fileName = `task_submissions/submission_${timestamp}_${i}.${ext}`;

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const fileKey = await storage.uploadFile({
      fileContent: buffer,
      fileName: fileName,
      contentType: file.type,
    });

    fileKeys.push(fileKey);
  }

  return fileKeys;
}

// 检查图片是否已被提交过（包括完全相同和相似的图片）
async function checkDuplicateImages(
  userId: number,
  buffers: Buffer[]
): Promise<{ isDuplicate: boolean; duplicateIndex?: number; type?: 'exact' | 'similar' }> {
  const db = await getDb();

  for (let i = 0; i < buffers.length; i++) {
    const buffer = buffers[i];
    const sha256Hash = createHash('sha256').update(buffer).digest('hex');
    const pHash = await calculatePerceptualHash(buffer);

    // 首先检查完全相同的图片（快速检查）
    const exactResult = await db.execute(`
      SELECT * FROM submitted_image_hashes
      WHERE user_id = ${userId} AND image_hash = '${sha256Hash}'
    `);

    if (exactResult && exactResult.rows.length > 0) {
      return { isDuplicate: true, duplicateIndex: i, type: 'exact' };
    }

    // 检查相似的图片（慢速检查）
    const similarResult = await db.execute(`
      SELECT perceptual_hash FROM submitted_image_hashes
      WHERE user_id = ${userId} AND perceptual_hash IS NOT NULL
    `);

    if (similarResult && similarResult.rows.length > 0) {
      for (const row of similarResult.rows) {
        const existingPHash = (row as any).perceptual_hash;
        const distance = calculateHammingDistance(pHash, existingPHash);

        // 汉明距离小于等于 10 认为是相似图片
        if (distance <= 10) {
          return { isDuplicate: true, duplicateIndex: i, type: 'similar' };
        }
      }
    }
  }

  return { isDuplicate: false };
}

// 记录图片哈希（包括 SHA256 和感知哈希）
async function recordImageHashes(
  userId: number,
  taskId: number,
  buffers: Buffer[]
): Promise<void> {
  const db = await getDb();

  for (const buffer of buffers) {
    const sha256Hash = createHash('sha256').update(buffer).digest('hex');
    const pHash = await calculatePerceptualHash(buffer);

    try {
      await db.execute(`
        INSERT INTO submitted_image_hashes (user_id, image_hash, perceptual_hash, task_id)
        VALUES (${userId}, '${sha256Hash}', '${pHash}', ${taskId})
      `);
    } catch (error: any) {
      // 如果哈希已存在，忽略错误（可能是并发提交）
      if (!error.message.includes('duplicate key')) {
        throw error;
      }
    }
  }
}

// 提交任务
export async function POST(request: NextRequest) {
  try {
    // 确保所有表存在
    await ensureAllTables();

    const authHeader = request.headers.get('authorization');
    const userId = authHeader?.split(' ')[1];

    if (!userId) {
      return NextResponse.json({ error: '未授权访问' }, { status: 401 });
    }

    const formData = await request.formData();
    const taskId = formData.get('taskId') as string;
    const files = formData.getAll('files') as File[];

    if (!taskId) {
      return NextResponse.json({ error: '任务ID不能为空' }, { status: 400 });
    }

    if (!files || files.length === 0) {
      return NextResponse.json({ error: '请至少上传一张截图' }, { status: 400 });
    }

    if (files.length > 5) {
      return NextResponse.json({ error: '最多只能上传5张截图' }, { status: 400 });
    }

    // 验证文件类型和大小
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    const maxSize = 5 * 1024 * 1024; // 5MB

    for (const file of files) {
      if (!allowedTypes.includes(file.type)) {
        return NextResponse.json(
          { error: '只支持 JPG、PNG、GIF、WEBP 格式的图片' },
          { status: 400 }
        );
      }
      if (file.size > maxSize) {
        return NextResponse.json({ error: '图片大小不能超过 5MB' }, { status: 400 });
      }
    }

    const db = await getDb();
    const now = new Date();
    const nowStr = now.toISOString();

    const userIdNum = parseInt(userId);
    const taskIdNum = parseInt(taskId);

    // AEGIS 处罚检查
    const aegisDenied = await guardFeature(userIdNum, 'task_claim');
    if (aegisDenied) return aegisDenied;

    // 检查用户是否被禁止提交该任务
    const banResult = await db.execute(
      `SELECT * FROM user_task_failures WHERE user_id = ${userIdNum} AND task_id = ${taskIdNum}`
    );

    if (banResult && banResult.rows.length > 0) {
      const banRecord = banResult.rows[0] as any;
      if (banRecord.is_banned) {
        return NextResponse.json(
          { error: '您已被禁止提交此任务，请联系管理员' },
          { status: 403 }
        );
      }
    }

    // 获取任务信息
    const taskResult = await db.execute(`SELECT * FROM tasks WHERE id = ${taskIdNum}`);
    if (!taskResult || taskResult.rows.length === 0) {
      return NextResponse.json({ error: '任务不存在' }, { status: 404 });
    }

    const task = taskResult.rows[0] as any;
    if (!task.is_active) {
      return NextResponse.json({ error: '任务已停用' }, { status: 400 });
    }

    // 防刷机制：将文件转换为Buffer并检查是否重复提交
    const buffers: Buffer[] = [];
    for (const file of files) {
      const bytes = await file.arrayBuffer();
      buffers.push(Buffer.from(bytes));
    }

    const duplicateCheck = await checkDuplicateImages(userIdNum, buffers);
    if (duplicateCheck.isDuplicate) {
      const details = duplicateCheck.type === 'exact'
        ? '您已经提交过完全相同的图片，请勿重复提交'
        : '您已经提交过相似的图片，请勿重复提交相似内容';

      return NextResponse.json(
        {
          error: '检测到重复提交',
          type: duplicateCheck.type,
          details: details
        },
        { status: 400 }
      );
    }

    // 上传图片
    const imageKeys = await uploadImages(files);

    // 记录图片哈希，防止重复提交
    await recordImageHashes(userIdNum, taskIdNum, buffers);

    // 检查任务审核开关
    const taskManualReviewEnabled = await checkTaskManualReviewEnabled();
    const taskAIReviewEnabled = await checkTaskAIReviewEnabled();

    let aiReview: any;

    // 如果AI审核开启，则进行AI审核
    if (taskAIReviewEnabled) {
      aiReview = await aiReviewer.reviewTaskSubmission(
        task.description,
        task.ai_prompt,
        imageKeys
      );
    } else {
      // AI审核未开启，默认通过
      aiReview = {
        approved: true,
        reason: 'AI审核已关闭，默认通过'
      };
    }

    // 创建任务提交记录
    const imagesArray = `{${imageKeys.map(k => `"${k}"`).join(',')}}`;
    const escapedAiResult = escapeSqlString(JSON.stringify(aiReview));
    const escapedReason = escapeSqlString(aiReview.reason);

    let status: string;
    let reviewedBy: string;

    // 决定最终状态
    if (taskAIReviewEnabled && aiReview.approved) {
      // AI审核通过，直接批准
      status = 'approved';
      reviewedBy = 'ai';

      // 发放奖励
      await db.execute(`
        UPDATE users
        SET contribution_points = contribution_points + ${task.reward}, updated_at = '${nowStr}'
        WHERE id = ${userIdNum}
      `);

      // 记录贡献点历史
      await db.execute(`
        INSERT INTO point_histories (user_id, points, type, reason, created_at)
        VALUES (${userIdNum}, ${task.reward}, 'earn', '完成任务: ${escapeSqlString(task.title)}', '${nowStr}')
      `);
    } else if (taskManualReviewEnabled || (taskAIReviewEnabled && aiReview.reason.includes('无法判断'))) {
      // 人工审核开启或AI无法判断，进入待审核状态
      status = 'pending';
      reviewedBy = taskAIReviewEnabled ? 'ai_undetermined' : 'pending';

      // 发送邮件通知管理员
      try {
        const notificationResult = await db.execute(`
          SELECT email FROM admin_notification_settings
          WHERE task_review_notifications = true
        `);

        const notifiedAdmins = notificationResult.rows || [];
        if (notifiedAdmins.length > 0) {
          const toEmails = notifiedAdmins.map((r: any) => r.email);
          await sendTaskReviewNotification({
            to: toEmails,
            taskId: taskIdNum,
            taskTitle: task.title,
            userEmail: userId,
            imageKeys: imageKeys,
          });
        }
      } catch (emailError) {
        console.error('发送任务审核邮件失败:', emailError);
      }
    } else {
      status = 'rejected';
      reviewedBy = 'ai';

      // 增加失败次数
      const failureResult = await db.execute(
        `SELECT * FROM user_task_failures WHERE user_id = ${userIdNum} AND task_id = ${taskIdNum}`
      );

      if (failureResult && failureResult.rows.length > 0) {
        const failureRecord = failureResult.rows[0] as any;
        const newFailureCount = failureRecord.failure_count + 1;
        const isBanned = newFailureCount >= 3;

        await db.execute(`
          UPDATE user_task_failures
          SET failure_count = ${newFailureCount},
              is_banned = ${isBanned},
              last_failure_at = '${nowStr}',
              updated_at = '${nowStr}'
          WHERE id = ${failureRecord.id}
        `);

        if (isBanned) {
          return NextResponse.json(
            {
              error: '任务审核失败',
              reason: aiReview.reason,
              isBanned: true,
              message: '您已累计失败3次，将被禁止提交此任务'
            },
            { status: 400 }
          );
        }
      } else {
        await db.execute(`
          INSERT INTO user_task_failures (user_id, task_id, failure_count, is_banned, last_failure_at, updated_at)
          VALUES (${userId}, ${taskId}, 1, false, '${nowStr}', '${nowStr}')
        `);
      }
    }

    const submissionResult = await db.execute(`
      INSERT INTO task_submissions
      (task_id, user_id, images, status, ai_review_result, ai_review_reason, reviewed_at, reviewed_by, created_at)
      VALUES (${taskIdNum}, ${userIdNum}, '${imagesArray}', '${status}', '${escapedAiResult}', '${escapedReason}', '${nowStr}', '${reviewedBy}', '${nowStr}')
      RETURNING *
    `);

    const submission = submissionResult.rows[0];

    // 如果需要人工审核，发送邮件通知给开启任务审核通知的管理员
    if (status === 'pending') {
      try {
        const notificationResult = await db.execute(`
          SELECT email FROM admin_notification_settings
          WHERE task_review_notifications = true
        `);

        const notifiedAdmins = notificationResult.rows || [];
        if (notifiedAdmins.length > 0) {
          const toEmails = notifiedAdmins.map((r: any) => r.email);
          const userResult = await db.execute(`SELECT email FROM users WHERE id = ${userIdNum}`);

          await sendTaskReviewNotification({
            to: toEmails,
            taskId: taskIdNum,
            userEmail: (userResult.rows[0]?.email as string) || '',
            taskTitle: task.title as string,
            imageKeys: imageKeys,
          });
        }
      } catch (emailError) {
        console.error('发送任务审核通知邮件失败:', emailError);
        // 不影响任务提交，仅记录错误
      }
    }

    return NextResponse.json({
      message: aiReview.approved ? '任务完成，奖励已发放' : '任务已提交',
      submission: submission,
    }, { status: 201 });
  } catch (error) {
    console.error('提交任务失败:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      { error: '提交任务失败', details: errorMessage },
      { status: 500 }
    );
  }
}

// 获取任务提交列表（管理员）
export async function GET(request: NextRequest) {
  try {
    // 确保所有表存在
    await ensureAllTables();

    const authHeader = request.headers.get('authorization');
    const userId = authHeader?.split(' ')[1];

    if (!userId) {
      return NextResponse.json({ error: '未授权访问' }, { status: 401 });
    }

    const db = await getDb();

    // 验证是否是管理员
    const userResult = await db.execute(`SELECT email FROM users WHERE id = ${userId}`);
    if (!userResult || userResult.rows.length === 0) {
      return NextResponse.json({ error: '用户不存在' }, { status: 404 });
    }

    const userEmail = userResult.rows[0].email as string;
    const ADMIN_EMAILS = [
      'admin1@example.com',
      'admin2@example.com',
      'superadmin@example.com',
  'admin3@example.com',
    ];

    if (!ADMIN_EMAILS.includes(userEmail)) {
      return NextResponse.json({ error: '权限不足' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const taskId = searchParams.get('taskId');

    let query = `
      SELECT ts.*, t.title as task_title, u.email as user_email,
             utf.failure_count, utf.is_banned
      FROM task_submissions ts
      LEFT JOIN tasks t ON ts.task_id = t.id
      LEFT JOIN users u ON ts.user_id = u.id
      LEFT JOIN user_task_failures utf ON ts.user_id = utf.user_id AND ts.task_id = utf.task_id
    `;

    const conditions = [];
    if (status) {
      conditions.push(`ts.status = '${status}'`);
    }
    if (taskId) {
      conditions.push(`ts.task_id = ${taskId}`);
    }

    if (conditions.length > 0) {
      query += ' WHERE ' + conditions.join(' AND ');
    }

    query += ' ORDER BY ts.created_at DESC';

    const result = await db.execute(query);

    return NextResponse.json({ submissions: result.rows }, { status: 200 });
  } catch (error) {
    console.error('获取任务提交列表失败:', error);
    return NextResponse.json(
      { error: '获取任务提交列表失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
