/**
 * 广告媒体上传API
 * 支持图片和视频上传
 */

export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { S3Storage } from 'coze-coding-dev-sdk';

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
    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json({ 
        success: false,
        error: '请选择文件' 
      }, { status: 400 });
    }

    // 支持的图片类型
    const allowedImageTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    // 支持的视频类型
    const allowedVideoTypes = ['video/mp4', 'video/webm'];
    
    const allAllowedTypes = [...allowedImageTypes, ...allowedVideoTypes];
    
    if (!allAllowedTypes.includes(file.type)) {
      return NextResponse.json({
        success: false,
        error: '只支持 JPG、PNG、GIF、WEBP 图片和 MP4、WEBM 视频格式'
      }, { status: 400 });
    }

    const isImage = allowedImageTypes.includes(file.type);
    const isVideo = allowedVideoTypes.includes(file.type);

    // 验证文件大小
    // 图片最大 10MB，视频最大 50MB
    const maxImageSize = 10 * 1024 * 1024;
    const maxVideoSize = 50 * 1024 * 1024;
    const maxSize = isImage ? maxImageSize : maxVideoSize;

    if (file.size > maxSize) {
      return NextResponse.json({
        success: false,
        error: isImage ? '图片大小不能超过 10MB' : '视频大小不能超过 50MB'
      }, { status: 400 });
    }

    // 生成文件名
    const timestamp = Date.now();
    const randomStr = Math.random().toString(36).substring(2, 8);
    const ext = file.name.split('.').pop() || (isImage ? 'jpg' : 'mp4');
    const folder = isImage ? 'ads/images' : 'ads/videos';
    const fileName = `${folder}/ad_${timestamp}_${randomStr}.${ext}`;

    // 将文件转换为 Buffer
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // 上传到对象存储
    const fileKey = await storage.uploadFile({
      fileContent: buffer,
      fileName: fileName,
      contentType: file.type,
    });

    // 生成预签名URL（有效期7天）
    const presignedUrl = await storage.generatePresignedUrl({
      key: fileKey,
      expireTime: 7 * 24 * 60 * 60, // 7 天
    });

    return NextResponse.json({
      success: true,
      message: '上传成功',
      url: presignedUrl,
      fileKey: fileKey,
      type: isImage ? 'image' : 'video'
    });

  } catch (error) {
    console.error('上传广告媒体失败:', error);
    return NextResponse.json({
      success: false,
      error: '上传失败',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
