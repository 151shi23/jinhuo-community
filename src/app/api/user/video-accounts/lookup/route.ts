export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { JWT, Validator } from '@/lib/security';
import { ensureVideoAccountsTable } from '@/app/api/lib/ensure-tables';

/**
 * 抖音用户信息查询（使用公开接口）
 * 注意：抖音官方API需要OAuth授权，这里尝试使用公开接口获取基本信息
 */
async function fetchDouyinUserInfo(uid: string): Promise<{
  name?: string;
  avatar?: string;
  fans?: number;
  follow?: number;
  like?: number;
} | null> {
  try {
    // 尝试使用抖音公开的web接口
    // 注意：这个接口可能随时变化或被限制
    const response = await fetch(
      `https://www.douyin.com/aweme/v1/web/user/profile/other/?sec_user_id=${encodeURIComponent(uid)}&aid=6383`,
      {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Referer': 'https://www.douyin.com/',
          'Cookie': 'msToken=test',
        },
        next: { revalidate: 3600 },
      }
    );

    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    if (data.user) {
      return {
        name: data.user.nickname,
        avatar: data.user.avatar_thumb?.url_list?.[0],
        fans: data.user.follower_count,
        follow: data.user.following_count,
        like: data.user.total_favorited,
      };
    }
    return null;
  } catch (error) {
    console.error('获取抖音用户信息失败:', error);
    return null;
  }
}

/**
 * 快手用户信息查询（使用公开接口）
 */
async function fetchKuaishouUserInfo(uid: string): Promise<{
  name?: string;
  avatar?: string;
  fans?: number;
  follow?: number;
} | null> {
  try {
    // 快手公开接口
    const response = await fetch(
      `https://www.kuaishou.com/graphql`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Referer': 'https://www.kuaishou.com/',
        },
        body: JSON.stringify({
          operationName: 'visionProfileUserList',
          variables: { userId: uid },
          query: `query visionProfileUserList($userId: String) {
            visionProfileUserList(userId: $userId) {
              result
              userProfile {
                ownerCount {
                  fan
                  follow
                }
                profile {
                  user_name
                  headurl
                }
              }
            }
          }`,
        }),
        next: { revalidate: 3600 },
      }
    );

    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    if (data.data?.visionProfileUserList?.userProfile) {
      const profile = data.data.visionProfileUserList.userProfile;
      return {
        name: profile.profile?.user_name,
        avatar: profile.profile?.headurl,
        fans: profile.ownerCount?.fan,
        follow: profile.ownerCount?.follow,
      };
    }
    return null;
  } catch (error) {
    console.error('获取快手用户信息失败:', error);
    return null;
  }
}

/**
 * 小红书用户信息查询（使用公开接口）
 */
async function fetchXiaohongshuUserInfo(uid: string): Promise<{
  name?: string;
  avatar?: string;
  fans?: number;
  follow?: number;
  like?: number;
} | null> {
  try {
    // 小红书公开接口
    const response = await fetch(
      `https://edith.xiaohongshu.com/api/sns/web/v1/user/otherinfo?target_user_id=${encodeURIComponent(uid)}`,
      {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Referer': 'https://www.xiaohongshu.com/',
          'Origin': 'https://www.xiaohongshu.com',
        },
        next: { revalidate: 3600 },
      }
    );

    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    if (data.success && data.data) {
      return {
        name: data.data.basic_info?.nickname,
        avatar: data.data.basic_info?.imageb,
        fans: data.data.interactions?.[0]?.count,
        follow: data.data.interactions?.[1]?.count,
        like: data.data.interactions?.[2]?.count,
      };
    }
    return null;
  } catch (error) {
    console.error('获取小红书用户信息失败:', error);
    return null;
  }
}

/**
 * B站用户信息查询（使用公开API）
 */
async function fetchBilibiliUserInfo(uid: string): Promise<{
  name?: string;
  face?: string;
  sign?: string;
  fans?: number;
  attention?: number;
  likeNum?: number;
} | null> {
  try {
    // 使用B站公开的用户信息API
    const response = await fetch(
      `https://api.bilibili.com/x/space/acc/info?mid=${encodeURIComponent(uid)}`,
      {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Referer': 'https://www.bilibili.com/',
        },
        next: { revalidate: 3600 }, // 缓存1小时
      }
    );

    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    if (data.code === 0 && data.data) {
      return {
        name: data.data.name,
        face: data.data.face,
        sign: data.data.sign,
      };
    }

    // 如果主API失败，尝试获取用户关系数据（粉丝数等）
    return null;
  } catch (error) {
    console.error('获取B站用户信息失败:', error);
    return null;
  }
}

/**
 * B站用户关系统计（粉丝数、关注数）
 */
async function fetchBilibiliUserStat(uid: string): Promise<{
  following?: number;
  follower?: number;
} | null> {
  try {
    const response = await fetch(
      `https://api.bilibili.com/x/relation/stat?vmid=${encodeURIComponent(uid)}`,
      {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Referer': 'https://www.bilibili.com/',
        },
        next: { revalidate: 3600 },
      }
    );

    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    if (data.code === 0 && data.data) {
      return {
        following: data.data.following,
        follower: data.data.follower,
      };
    }
    return null;
  } catch (error) {
    console.error('获取B站用户关系统计失败:', error);
    return null;
  }
}

/**
 * B站用户获赞数
 */
async function fetchBilibiliUserUpstat(uid: string): Promise<{
  likes?: number;
} | null> {
  try {
    const response = await fetch(
      `https://api.bilibili.com/x/space/upstat?mid=${encodeURIComponent(uid)}`,
      {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Referer': 'https://www.bilibili.com/',
        },
        next: { revalidate: 3600 },
      }
    );

    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    if (data.code === 0 && data.data) {
      return {
        likes: data.data.likes,
      };
    }
    return null;
  } catch (error) {
    console.error('获取B站用户获赞数失败:', error);
    return null;
  }
}

/**
 * 查询平台用户数据
 * GET /api/user/video-accounts/lookup?platform=bilibili&uid=12345
 */
export async function GET(request: NextRequest) {
  try {
    const platform = request.nextUrl.searchParams.get('platform');
    const uid = request.nextUrl.searchParams.get('uid');

    if (!platform || !uid) {
      return NextResponse.json({ error: '缺少参数' }, { status: 400 });
    }

    const safeUid = uid.slice(0, 100);

    let platformData: any = null;

    if (platform === 'bilibili') {
      // 并行获取B站用户信息
      const [userInfo, userStat, userUpstat] = await Promise.all([
        fetchBilibiliUserInfo(safeUid),
        fetchBilibiliUserStat(safeUid),
        fetchBilibiliUserUpstat(safeUid),
      ]);

      platformData = {
        platform: 'bilibili',
        platformName: 'B站',
        uid: safeUid,
        name: userInfo?.name || null,
        avatar: userInfo?.face || null,
        bio: userInfo?.sign || null,
        fansCount: userStat?.follower || 0,
        followCount: userStat?.following || 0,
        likeCount: userUpstat?.likes || 0,
        profileUrl: `https://space.bilibili.com/${safeUid}`,
      };
    } else if (platform === 'douyin') {
      // 尝试获取抖音用户信息
      const douyinInfo = await fetchDouyinUserInfo(safeUid);
      platformData = {
        platform: 'douyin',
        platformName: '抖音',
        uid: safeUid,
        name: douyinInfo?.name || null,
        avatar: douyinInfo?.avatar || null,
        bio: null,
        fansCount: douyinInfo?.fans || 0,
        followCount: douyinInfo?.follow || 0,
        likeCount: douyinInfo?.like || 0,
        profileUrl: `https://www.douyin.com/user/${safeUid}`,
      };
    } else if (platform === 'kuaishou') {
      // 尝试获取快手用户信息
      const kuaishouInfo = await fetchKuaishouUserInfo(safeUid);
      platformData = {
        platform: 'kuaishou',
        platformName: '快手',
        uid: safeUid,
        name: kuaishouInfo?.name || null,
        avatar: kuaishouInfo?.avatar || null,
        bio: null,
        fansCount: kuaishouInfo?.fans || 0,
        followCount: kuaishouInfo?.follow || 0,
        likeCount: 0,
        profileUrl: `https://www.kuaishou.com/profile/${safeUid}`,
      };
    } else if (platform === 'xiaohongshu') {
      // 尝试获取小红书用户信息
      const xiaohongshuInfo = await fetchXiaohongshuUserInfo(safeUid);
      platformData = {
        platform: 'xiaohongshu',
        platformName: '小红书',
        uid: safeUid,
        name: xiaohongshuInfo?.name || null,
        avatar: xiaohongshuInfo?.avatar || null,
        bio: null,
        fansCount: xiaohongshuInfo?.fans || 0,
        followCount: xiaohongshuInfo?.follow || 0,
        likeCount: xiaohongshuInfo?.like || 0,
        profileUrl: `https://www.xiaohongshu.com/user/profile/${safeUid}`,
      };
    } else {
      return NextResponse.json({ error: '不支持的平台' }, { status: 400 });
    }

    return NextResponse.json({ success: true, data: platformData });
  } catch (error) {
    console.error('查询平台数据失败:', error);
    return NextResponse.json({ error: '查询失败' }, { status: 500 });
  }
}

/**
 * 同步平台数据到数据库（需要登录）
 * POST /api/user/video-accounts/lookup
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
    const { platform } = body;

    if (!platform) {
      return NextResponse.json({ error: '缺少平台参数' }, { status: 400 });
    }

    // 获取用户绑定的账号
    const accountResult = await db.execute(`
      SELECT platform_uid FROM user_video_accounts
      WHERE user_id = ${safeUserId} AND platform = '${Validator.sanitizeString(platform)}'
    `);

    if (accountResult.rows.length === 0) {
      return NextResponse.json({ error: '未绑定该平台账号' }, { status: 404 });
    }

    const platformUid = (accountResult.rows[0] as any).platform_uid;

    // 获取平台数据
    let platformData: any = null;

    if (platform === 'bilibili') {
      const [userInfo, userStat, userUpstat] = await Promise.all([
        fetchBilibiliUserInfo(platformUid),
        fetchBilibiliUserStat(platformUid),
        fetchBilibiliUserUpstat(platformUid),
      ]);

      platformData = {
        name: userInfo?.name || null,
        avatar: userInfo?.face || null,
        bio: userInfo?.sign || null,
        fansCount: userStat?.follower || 0,
        followCount: userStat?.following || 0,
        likeCount: userUpstat?.likes || 0,
      };
    }

    if (platformData) {
      // 更新数据库
      const safeName = platformData.name ? `'${Validator.sanitizeString(platformData.name)}'` : 'NULL';
      const safeAvatar = platformData.avatar ? `'${Validator.sanitizeString(platformData.avatar)}'` : 'NULL';
      const safeBio = platformData.bio ? `'${Validator.sanitizeString(platformData.bio.slice(0, 500))}'` : 'NULL';

      await db.execute(`
        UPDATE user_video_accounts
        SET platform_username = ${safeName},
            platform_avatar = ${safeAvatar},
            platform_bio = ${safeBio},
            platform_fans_count = ${parseInt(String(platformData.fansCount)) || 0},
            platform_follow_count = ${parseInt(String(platformData.followCount)) || 0},
            platform_like_count = ${parseInt(String(platformData.likeCount)) || 0},
            last_synced_at = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP
        WHERE user_id = ${safeUserId} AND platform = '${Validator.sanitizeString(platform)}'
      `);
    }

    return NextResponse.json({ success: true, data: platformData });
  } catch (error) {
    console.error('同步平台数据失败:', error);
    return NextResponse.json({ error: '同步失败' }, { status: 500 });
  }
}
