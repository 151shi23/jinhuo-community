export const dynamic = 'force-dynamic';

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

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ userId: string }> }
) {
  try {
    // 从路由参数获取用户ID
    const { userId: userIdParam } = await params;
    const userId = parseInt(userIdParam);

    if (isNaN(userId)) {
      return NextResponse.json(
        { error: '无效的用户 ID' },
        { status: 400 }
      );
    }

    const db = await getDb();

    // 获取用户信息
    const result = await db.execute(
      `SELECT avatar FROM users WHERE id = ${userId}`
    );

    if (!result || result.rows.length === 0) {
      return NextResponse.json(
        { error: '用户不存在' },
        { status: 404 }
      );
    }

    const user = result.rows[0];

    // 如果用户没有头像
    if (!user.avatar || user.avatar === '') {
      return NextResponse.json({
        success: true,
        avatarUrl: null,
        hasAvatar: false,
      });
    }

    // 生成签名 URL（有效期 30 天）
    const avatarUrl = await storage.generatePresignedUrl({
      key: String(user.avatar),
      expireTime: 30 * 24 * 60 * 60, // 30 天
    });

    return NextResponse.json({
      success: true,
      avatarKey: user.avatar,
      avatarUrl: avatarUrl,
      hasAvatar: true,
    });
  } catch (error) {
    console.error('获取头像URL失败:', error);
    return NextResponse.json(
      { error: '获取头像URL失败' },
      { status: 500 }
    );
  }
}
