import { NextRequest, NextResponse } from 'next/server';
import { S3Storage } from 'coze-coding-dev-sdk';

// 初始化对象存储（服务器端）
const storage = new S3Storage({
  endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
  accessKey: '',
  secretKey: '',
  bucketName: process.env.COZE_BUCKET_NAME,
  region: 'cn-beijing',
});

// 生成图片签名URL
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { key } = body;

    if (!key) {
      return NextResponse.json(
        { error: '文件key不能为空' },
        { status: 400 }
      );
    }

    // 生成签名URL（有效期1小时）
    const signedUrl = await storage.generatePresignedUrl({
      key: key,
      expireTime: 60 * 60, // 1小时
    });

    return NextResponse.json({ url: signedUrl }, { status: 200 });
  } catch (error) {
    console.error('生成签名URL失败:', error);
    return NextResponse.json(
      { error: '生成签名URL失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
