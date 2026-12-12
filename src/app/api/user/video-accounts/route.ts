export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { JWT, Validator } from '@/lib/security';
import { ensureVideoAccountsTable } from '@/app/api/lib/ensure-tables';

// 支持的平台配置
const SUPPORTED_PLATFORMS = {
  bilibili: {
    name: 'B站',
    color: '#FB7299',
    urlTemplate: 'https://space.bilibili.com/{uid}',
    icon: 'bilibili',
  },
  douyin: {
    name: '抖音',
    color: '#000000',
    urlTemplate: 'https://www.douyin.com/user/{uid}',
    icon: 'douyin',
  },
  kuaishou: {
    name: '快手',
    color: '#FF4906',
    urlTemplate: 'https://www.kuaishou.com/profile/{uid}',
    icon: 'kuaishou',
  },
  xiaohongshu: {
    name: '小红书',
    color: '#FF2442',
    urlTemplate: 'https://www.xiaohongshu.com/user/profile/{uid}',
    icon: 'xiaohongshu',
  },
};

/**
 * 获取用户的短视频平台账号列表
 */
export async function GET(request: NextRequest) {
  try {
    await ensureVideoAccountsTable();
    const db = await getDb();

    const userId = request.nextUrl.searchParams.get('userId');
    if (!userId || !Validator.isPositiveInteger(userId)) {
      return NextResponse.json({ error: '无效的用户ID' }, { status: 400 });
    }
    const safeUserId = parseInt(userId, 10);

    const result = await db.execute(`
      SELECT id, platform, platform_uid, platform_username, platform_avatar,
             platform_bio, platform_fans_count, platform_follow_count,
             platform_like_count, platform_video_count, is_visible,
             last_synced_at, created_at
      FROM user_video_accounts
      WHERE user_id = ${safeUserId}
      ORDER BY created_at DESC
    `);

    const accounts = (result.rows || []).map((row: any) => ({
      ...row,
      platformInfo: SUPPORTED_PLATFORMS[row.platform as keyof typeof SUPPORTED_PLATFORMS] || null,
      profileUrl: SUPPORTED_PLATFORMS[row.platform as keyof typeof SUPPORTED_PLATFORMS]
        ? SUPPORTED_PLATFORMS[row.platform as keyof typeof SUPPORTED_PLATFORMS].urlTemplate.replace('{uid}', row.platform_uid)
        : null,
    }));

    return NextResponse.json({ success: true, accounts });
  } catch (error) {
    console.error('获取短视频账号失败:', error);
    return NextResponse.json({ error: '获取短视频账号失败' }, { status: 500 });
  }
}

/**
 * 绑定短视频平台账号
 */
export async function POST(request: NextRequest) {
  try {
    await ensureVideoAccountsTable();
    const db = await getDb();

    // 验证用户身份
    const authHeader = request.headers.get('authorization');
    const token = JWT.extractFromHeader(authHeader);
    if (!token) {
      return NextResponse.json({ error: '未登录' }, { status: 401 });
    }

    const payload = await JWT.verify(token);
    if (!payload?.userId) {
      return NextResponse.json({ error: '登录已过期' }, { status: 401 });
    }

    const safeUserId = parseInt(String(payload.userId), 10);
    if (isNaN(safeUserId) || safeUserId <= 0) {
      return NextResponse.json({ error: '无效的用户ID' }, { status: 400 });
    }

    const body = await request.json();
    const { platform, platformUid, platformUsername } = body;

    // 验证平台
    if (!platform || !SUPPORTED_PLATFORMS[platform as keyof typeof SUPPORTED_PLATFORMS]) {
      return NextResponse.json({ error: '不支持的平台' }, { status: 400 });
    }

    // 验证平台UID
    if (!platformUid || typeof platformUid !== 'string' || platformUid.length > 100) {
      return NextResponse.json({ error: '无效的平台账号ID' }, { status: 400 });
    }

    const safePlatform = Validator.sanitizeString(platform);
    const safePlatformUid = Validator.sanitizeString(platformUid);
    const safePlatformUsername = platformUsername
      ? Validator.sanitizeString(String(platformUsername).slice(0, 100))
      : null;

    // 检查是否已绑定
    const existing = await db.execute(`
      SELECT id FROM user_video_accounts
      WHERE user_id = ${safeUserId} AND platform = '${safePlatform}'
    `);

    if (existing.rows.length > 0) {
      // 更新现有绑定
      await db.execute(`
        UPDATE user_video_accounts
        SET platform_uid = '${safePlatformUid}',
            platform_username = ${safePlatformUsername ? `'${safePlatformUsername}'` : 'NULL'},
            updated_at = CURRENT_TIMESTAMP
        WHERE user_id = ${safeUserId} AND platform = '${safePlatform}'
      `);
    } else {
      // 创建新绑定
      await db.execute(`
        INSERT INTO user_video_accounts (user_id, platform, platform_uid, platform_username)
        VALUES (${safeUserId}, '${safePlatform}', '${safePlatformUid}', ${safePlatformUsername ? `'${safePlatformUsername}'` : 'NULL'})
      `);
    }

    return NextResponse.json({ success: true, message: '绑定成功' });
  } catch (error) {
    console.error('绑定短视频账号失败:', error);
    return NextResponse.json({ error: '绑定失败' }, { status: 500 });
  }
}

/**
 * 解绑短视频平台账号
 */
export async function DELETE(request: NextRequest) {
  try {
    await ensureVideoAccountsTable();
    const db = await getDb();

    // 验证用户身份
    const authHeader = request.headers.get('authorization');
    const token = JWT.extractFromHeader(authHeader);
    if (!token) {
      return NextResponse.json({ error: '未登录' }, { status: 401 });
    }

    const payload = await JWT.verify(token);
    if (!payload?.userId) {
      return NextResponse.json({ error: '登录已过期' }, { status: 401 });
    }

    const safeUserId = parseInt(String(payload.userId), 10);
    if (isNaN(safeUserId) || safeUserId <= 0) {
      return NextResponse.json({ error: '无效的用户ID' }, { status: 400 });
    }

    const platform = request.nextUrl.searchParams.get('platform');
    if (!platform || !SUPPORTED_PLATFORMS[platform as keyof typeof SUPPORTED_PLATFORMS]) {
      return NextResponse.json({ error: '不支持的平台' }, { status: 400 });
    }

    const safePlatform = Validator.sanitizeString(platform);

    await db.execute(`
      DELETE FROM user_video_accounts
      WHERE user_id = ${safeUserId} AND platform = '${safePlatform}'
    `);

    return NextResponse.json({ success: true, message: '解绑成功' });
  } catch (error) {
    console.error('解绑短视频账号失败:', error);
    return NextResponse.json({ error: '解绑失败' }, { status: 500 });
  }
}
