import { NextRequest, NextResponse } from 'next/server';
import { S3Storage } from 'coze-coding-dev-sdk';
import { getDb } from 'coze-coding-dev-sdk';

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
    // 获取用户 ID
    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json(
        { error: '未授权' },
        { status: 401 }
      );
    }

    const userId = parseInt(authHeader.replace('Bearer ', ''));
    if (isNaN(userId)) {
      return NextResponse.json(
        { error: '无效的用户 ID' },
        { status: 401 }
      );
    }

    const db = await getDb();

    // 验证用户是否存在
    const userCheck = await db.execute(
      `SELECT id FROM users WHERE id = ${userId}`
    );

    if (!userCheck || userCheck.rows.length === 0) {
      return NextResponse.json(
        { error: '用户不存在' },
        { status: 404 }
      );
    }

    let fileKey: string;
    let imageUrl: string;

    // 支持两种上传方式：
    // 1. FormData 直接上传文件
    // 2. JSON 传入已上传的 fileKey（来自 /api/upload）
    const contentType = request.headers.get('content-type') || '';

    if (contentType.includes('application/json')) {
      // JSON 方式：前端已上传文件到 S3，传入 fileKey
      const body = await request.json();
      const providedKey = body.avatarUrl || body.fileKey;

      if (!providedKey || typeof providedKey !== 'string') {
        return NextResponse.json(
          { error: '未提供头像文件 key' },
          { status: 400 }
        );
      }

      fileKey = providedKey;

      // 生成签名 URL（有效期 30 天）
      imageUrl = await storage.generatePresignedUrl({
        key: fileKey,
        expireTime: 30 * 24 * 60 * 60, // 30 天
      });
    } else {
      // FormData 方式：直接上传文件
      const formData = await request.formData();
      const file = formData.get('file') as File;

      // 验证文件是否存在
      if (!file) {
        return NextResponse.json(
          { error: '未选择文件' },
          { status: 400 }
        );
      }

      // 验证文件类型
      const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
      if (!allowedTypes.includes(file.type)) {
        return NextResponse.json(
          { error: '仅支持 JPG、PNG、GIF、WEBP 格式的图片' },
          { status: 400 }
        );
      }

      // 验证文件大小（最大 2MB）
      const maxSize = 2 * 1024 * 1024; // 2MB
      if (file.size > maxSize) {
        return NextResponse.json(
          { error: '头像大小不能超过 2MB' },
          { status: 400 }
        );
      }

      // 读取文件内容
      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      // 生成文件名（使用用户 ID 和时间戳）
      const timestamp = Date.now();
      const random = Math.random().toString(36).substring(2, 9);
      const extension = file.name.split('.').pop() || 'jpg';
      const fileName = `avatars/${userId}_${timestamp}_${random}.${extension}`;

      // 上传到对象存储
      fileKey = await storage.uploadFile({
        fileContent: buffer,
        fileName: fileName,
        contentType: file.type,
      });

      // 生成签名 URL（有效期 30 天）
      imageUrl = await storage.generatePresignedUrl({
        key: fileKey,
        expireTime: 30 * 24 * 60 * 60, // 30 天
      });
    }

    // 更新用户的头像字段
    await db.execute(
      `UPDATE users SET avatar = '${fileKey}', updated_at = NOW() WHERE id = ${userId}`
    );

    return NextResponse.json({
      success: true,
      avatarKey: fileKey,
      avatarUrl: imageUrl,
    });
  } catch (error) {
    console.error('头像上传失败:', error);
    return NextResponse.json(
      { error: '头像上传失败，请重试' },
      { status: 500 }
    );
  }
}
