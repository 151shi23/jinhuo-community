import { NextRequest, NextResponse } from 'next/server';
import { S3Storage } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';

// 初始化 S3Storage
const s3Storage = new S3Storage({
  endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
  accessKey: "",
  secretKey: "",
  bucketName: process.env.COZE_BUCKET_NAME,
  region: "cn-beijing",
});

/**
 * 上传语音消息
 */
export async function POST(request: NextRequest) {
  try {
    await ensureAllTables();

    const formData = await request.formData();
    const file = formData.get('file') as File;

    if (!file) {
      return NextResponse.json(
        { error: '缺少语音文件' },
        { status: 400 }
      );
    }

    // 验证文件类型
    const allowedTypes = ['audio/webm', 'audio/mp4', 'audio/mpeg', 'audio/ogg', 'audio/wav'];
    if (!allowedTypes.includes(file.type) && !file.name.endsWith('.webm') && !file.name.endsWith('.mp3') && !file.name.endsWith('.wav')) {
      return NextResponse.json(
        { error: '只支持音频文件' },
        { status: 400 }
      );
    }

    // 验证文件大小（限制为 10MB）
    const maxSize = 10 * 1024 * 1024;
    if (file.size > maxSize) {
      return NextResponse.json(
        { error: '文件大小不能超过10MB' },
        { status: 400 }
      );
    }

    // 上传到对象存储
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const timestamp = Date.now();
    const fileName = `chat/voice/${timestamp}-${file.name}`;
    const contentType = file.type || 'audio/webm';

    const fileKey = await s3Storage.uploadFile({
      fileContent: buffer,
      fileName: fileName,
      contentType: contentType,
    });

    // 生成签名 URL
    const url = await s3Storage.generatePresignedUrl({
      key: fileKey,
      expireTime: 86400 * 7, // 7天有效期
    });

    return NextResponse.json({
      success: true,
      voiceUrl: url,
      voiceKey: fileKey,
    });
  } catch (error) {
    console.error('上传语音失败:', error);
    return NextResponse.json(
      { error: '上传语音失败' },
      { status: 500 }
    );
  }
}
