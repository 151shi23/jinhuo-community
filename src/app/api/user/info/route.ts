export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { S3Storage } from 'coze-coding-dev-sdk';

// 初始化对象存储（用于生成签名 URL）
const storage = new S3Storage({
  endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
  accessKey: '',
  secretKey: '',
  bucketName: process.env.COZE_BUCKET_NAME,
  region: 'cn-beijing',
});

export async function GET(request: NextRequest) {
  try {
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

    // 从数据库读取用户完整信息
    const result = await db.execute(
      `SELECT id, email, username, nickname, avatar, bio, role, status, experience, fire_coins, 
              is_moderator, moderator_level, moderator_permissions, moderator_badge,
              created_at, updated_at 
       FROM users WHERE id = ${userId}`
    );

    if (!result || result.rows.length === 0) {
      return NextResponse.json(
        { error: '用户不存在' },
        { status: 404 }
      );
    }

    const user = result.rows[0];

    // 处理头像 URL
    let avatarUrl: string | null = null;
    const avatarKey = user.avatar as string | null;
    if (avatarKey) {
      try {
        avatarUrl = await storage.generatePresignedUrl({
          key: avatarKey,
          expireTime: 30 * 24 * 60 * 60, // 30 天
        });
      } catch (e) {
        console.error('生成头像签名 URL 失败:', e);
        avatarUrl = null;
      }
    }

    // 使用 username 作为显示名称，如果没有则用 email 前缀
    const email = user.email as string;
    const displayName = (user.username as string) || (user.nickname as string) || email.split('@')[0];

    return NextResponse.json({
      id: user.id,
      email: email,
      username: displayName,
      nickname: displayName,
      avatar: avatarUrl,
      avatarKey: avatarKey || null,
      bio: (user.bio as string) || '',
      role: user.role,
      status: user.status,
      experience: (user.experience as number) || 0,
      fire_coins: (user.fire_coins as number) || 0,
      is_moderator: (user.is_moderator as boolean) || false,
      moderator_level: (user.moderator_level as number) || 0,
      moderator_permissions: (user.moderator_permissions as string[]) || [],
      moderator_badge: (user.moderator_badge as string) || null,
      created_at: user.created_at,
      updated_at: user.updated_at,
    });
  } catch (error) {
    console.error('获取用户信息失败:', error);
    return NextResponse.json(
      { error: '获取用户信息失败' },
      { status: 500 }
    );
  }
}
