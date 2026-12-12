import { NextRequest, NextResponse } from 'next/server';
import { S3Storage } from 'coze-coding-dev-sdk';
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
    // AEGIS 处罚检查（上传功能限制，带登录态时校验）
    try {
      const authHeader = request.headers.get('authorization');
      if (authHeader?.startsWith('Bearer ')) {
        const uid = parseInt(authHeader.slice(7).split('.')[0] || '0');
        if (uid > 0) {
          const aegisDenied = await guardFeature(uid, 'upload');
          if (aegisDenied) return aegisDenied;
        }
      }
    } catch { /* 上传限制校验失败不阻断 */ }

    const formData = await request.formData();
    const file = formData.get('file') as File;

    // 验证文件是否存在
    if (!file) {
      return NextResponse.json(
        { error: '未选择文件' },
        { status: 400 }
      );
    }

    // 判断文件类型
    const isImage = file.type.startsWith('image/');
    const isVideo = file.type.startsWith('video/');
    
    if (!isImage && !isVideo) {
      return NextResponse.json(
        { error: '仅支持图片和视频文件' },
        { status: 400 }
      );
    }

    console.log(`上传文件: ${file.name}, 类型: ${file.type}, 大小: ${(file.size / 1024 / 1024).toFixed(2)}MB`);

    // 验证文件大小
    const maxImageSize = 5 * 1024 * 1024; // 5MB
    const maxVideoSize = 100 * 1024 * 1024; // 100MB
    const maxSize = isVideo ? maxVideoSize : maxImageSize;
    
    if (file.size > maxSize) {
      return NextResponse.json(
        { error: isVideo ? '视频大小不能超过 100MB' : '图片大小不能超过 5MB' },
        { status: 400 }
      );
    }

    // 读取文件内容
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // 生成文件名
    const timestamp = Date.now();
    const random = Math.random().toString(36).substring(2, 9);
    const extension = file.name.split('.').pop() || (isVideo ? 'mp4' : 'jpg');
    const folder = isVideo ? 'videos' : 'posts';
    const fileName = `${folder}/${timestamp}_${random}.${extension}`;

    console.log(`开始上传到对象存储: ${fileName}`);

    // 上传到对象存储
    const fileKey = await storage.uploadFile({
      fileContent: buffer,
      fileName: fileName,
      contentType: file.type,
    });

    console.log(`上传成功, fileKey: ${fileKey}`);

    // 生成签名 URL（视频有效期 30 天，图片 7 天）
    const expireTime = isVideo ? 30 * 24 * 60 * 60 : 7 * 24 * 60 * 60;
    const fileUrl = await storage.generatePresignedUrl({
      key: fileKey,
      expireTime: expireTime,
    });

    console.log(`生成签名URL成功`);

    return NextResponse.json({
      success: true,
      fileKey: fileKey,
      fileUrl: fileUrl,
    });
  } catch (error) {
    console.error('文件上传失败:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      { error: '文件上传失败: ' + errorMessage },
      { status: 500 }
    );
  }
}
