import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../../lib/ensure-tables';

// 微信开放平台配置
const WECHAT_CONFIG = {
  appId: process.env.WECHAT_APP_ID || 'YOUR_WECHAT_APP_ID',
  appSecret: process.env.WECHAT_APP_SECRET || 'YOUR_WECHAT_APP_SECRET',
  tokenUrl: 'https://api.weixin.qq.com/sns/oauth2/access_token',
  userInfoUrl: 'https://api.weixin.qq.com/sns/userinfo',
};

export async function POST(request: NextRequest) {
  try {
    // 确保所有表存在
    await ensureAllTables();

    const body = await request.json();
    const { code, state } = body;

    if (!code) {
      return NextResponse.json(
        { error: '缺少授权码' },
        { status: 400 }
      );
    }

    // 1. 使用授权码获取access_token
    const tokenUrl = `${WECHAT_CONFIG.tokenUrl}?appid=${WECHAT_CONFIG.appId}&secret=${WECHAT_CONFIG.appSecret}&code=${code}&grant_type=authorization_code`;

    const tokenResponse = await fetch(tokenUrl);

    if (!tokenResponse.ok) {
      throw new Error('获取微信access_token失败');
    }

    const tokenData = await tokenResponse.json();

    if (tokenData.errcode) {
      throw new Error(tokenData.errmsg || '获取微信access_token失败');
    }

    const { access_token, openid } = tokenData;

    if (!access_token || !openid) {
      throw new Error('未获取到access_token或openid');
    }

    // 2. 获取用户信息
    const userInfoUrl = `${WECHAT_CONFIG.userInfoUrl}?access_token=${access_token}&openid=${openid}&lang=zh_CN`;

    const userInfoResponse = await fetch(userInfoUrl);

    if (!userInfoResponse.ok) {
      throw new Error('获取微信用户信息失败');
    }

    const userInfo = await userInfoResponse.json();

    if (userInfo.errcode) {
      throw new Error(userInfo.errmsg || '获取微信用户信息失败');
    }

    // 3. 查找或创建用户
    const db = await getDb();
    try {
      // 检查用户是否已存在
      const userResult = await db.execute(
        `SELECT * FROM users WHERE wechat_openid = '${openid}' LIMIT 1`
      );

      if (userResult.rows.length > 0) {
        // 用户已存在，返回用户信息
        const user = userResult.rows[0];
        return NextResponse.json({
          user: {
            id: user.id,
            email: user.email,
            username: user.username || userInfo.nickname,
            bio: user.bio || null,
            avatar: user.avatar || null,
            experience: user.experience || 0,
            contribution_points: user.contribution_points || 0,
            ban_status: user.ban_status || 'active',
            role: user.role || 'user',
            created_at: user.created_at,
          },
        });
      }

      // 用户不存在，需要绑定邮箱
      return NextResponse.json({
        needsBinding: true,
        openid: openid,
        userInfo: {
          nickname: userInfo.nickname,
          avatar: userInfo.headimgurl,
        },
      });
    } catch (error) {
      throw error;
    }
  } catch (error) {
    console.error('微信回调处理失败:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : '授权登录失败' },
      { status: 500 }
    );
  }
}
