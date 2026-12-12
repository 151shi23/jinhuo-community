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

// POST: 上传帖子图片
export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();

    const formData = await request.formData();
    const userId = formData.get('userId') as string;
    const postId = formData.get('postId') as string;
    const files = formData.getAll('files') as File[];

    // 验证必填字段
    if (!userId) {
      return NextResponse.json(
        { error: '用户ID为必填项' },
        { status: 400 }
      );
    }

    if (!files || files.length === 0) {
      return NextResponse.json(
        { error: '请至少选择一张图片' },
        { status: 400 }
      );
    }

    // 验证文件类型
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    for (const file of files) {
      if (!allowedTypes.includes(file.type)) {
        return NextResponse.json(
          { error: `文件 ${file.name} 格式不支持，仅支持 JPG、PNG、GIF、WEBP` },
          { status: 400 }
        );
      }
    }

    // 验证文件大小（最大 5MB）
    const maxSize = 5 * 1024 * 1024; // 5MB
    for (const file of files) {
      if (file.size > maxSize) {
        return NextResponse.json(
          { error: `文件 ${file.name} 大小超过 5MB` },
          { status: 400 }
        );
      }
    }

    const uploadedImages: any[] = [];

    // 上传所有图片到S3
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      // 生成文件名
      const timestamp = Date.now();
      const random = Math.random().toString(36).substring(2, 9);
      const extension = file.name.split('.').pop() || 'jpg';
      const fileName = `posts/${timestamp}_${random}_${i}.${extension}`;

      const storage = new S3Storage({
        endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
        accessKey: '',
        secretKey: '',
        bucketName: process.env.COZE_BUCKET_NAME,
        region: 'cn-beijing',
      });

      // 上传到对象存储
      const fileKey = await storage.uploadFile({
        fileContent: buffer,
        fileName: fileName,
        contentType: file.type,
      });

      // 生成预签名 URL
      const imageUrl = await storage.generatePresignedUrl({
        key: fileKey,
        expireTime: 7 * 24 * 60 * 60, // 7 天
      });

      uploadedImages.push({
        imageKey: fileKey,
        imageUrl: imageUrl,
        displayOrder: i,
      });
    }

    return NextResponse.json({
      success: true,
      images: uploadedImages,
    });
  } catch (error) {
    console.error('上传帖子图片失败:', error);
    return NextResponse.json(
      { error: '上传失败，请重试' },
      { status: 500 }
    );
  }
}
