export const dynamic = 'force-dynamic';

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

// 生成图片预览URL
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const fileKey = searchParams.get('fileKey');

    if (!fileKey) {
      return NextResponse.json(
        { error: '文件key不能为空' },
        { status: 400 }
      );
    }

    // 生成签名URL（有效期1小时）
    const signedUrl = await storage.generatePresignedUrl({
      key: fileKey,
      expireTime: 60 * 60, // 1小时
    });

    // 重定向到签名URL
    return NextResponse.redirect(signedUrl);
  } catch (error) {
    console.error('生成图片预览URL失败:', error);
    return NextResponse.json(
      { error: '生成图片预览URL失败', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
