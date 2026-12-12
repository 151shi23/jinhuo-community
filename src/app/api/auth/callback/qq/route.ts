import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { ensureAllTables } from '../../../lib/ensure-tables';

// QQ互联配置
const QQ_CONFIG = {
  appId: process.env.QQ_APP_ID || 'YOUR_QQ_APP_ID',
  appKey: process.env.QQ_APP_KEY || 'YOUR_QQ_APP_KEY',
  tokenUrl: 'https://graph.qq.com/oauth2.0/token',
  userInfoUrl: 'https://graph.qq.com/user/get_user_info',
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
    const tokenResponse = await fetch(
      `${QQ_CONFIG.tokenUrl}?grant_type=authorization_code&client_id=${QQ_CONFIG.appId}&client_secret=${QQ_CONFIG.appKey}&code=${code}&redirect_uri=${encodeURIComponent(`${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:5000'}/auth/callback/qq`)}`
    );

    if (!tokenResponse.ok) {
      throw new Error('获取QQ access_token失败');
    }

    const tokenData = await tokenResponse.text();
    const params = new URLSearchParams(tokenData);
    const accessToken = params.get('access_token');

    if (!accessToken) {
      throw new Error('未获取到access_token');
    }

    // 2. 获取OpenID
    const openIdUrl = `https://graph.qq.com/oauth2.0/me?access_token=${accessToken}`;
    const openIdResponse = await fetch(openIdUrl);
    const openIdData = await openIdResponse.text();
    const openIdMatch = openIdData.match(/"openid":"(.*?)"/);

    if (!openIdMatch) {
      throw new Error('获取QQ OpenID失败');
    }

    const openid = openIdMatch[1];

    // 3. 获取用户信息
    const userInfoResponse = await fetch(
      `${QQ_CONFIG.userInfoUrl}?access_token=${accessToken}&oauth_consumer_key=${QQ_CONFIG.appId}&openid=${openid}`
    );

    if (!userInfoResponse.ok) {
      throw new Error('获取QQ用户信息失败');
    }

    const userInfo = await userInfoResponse.json();

    if (userInfo.ret !== 0) {
      throw new Error(userInfo.msg || '获取QQ用户信息失败');
    }

    // 4. 查找或创建用户
    const db = await getDb();
    try {
      // 检查用户是否已存在
      const userResult = await db.execute(
        `SELECT * FROM users WHERE qq_openid = '${openid}' LIMIT 1`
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
          avatar: userInfo.figureurl_qq_2 || userInfo.figureurl_qq_1,
        },
      });
    } catch (error) {
      throw error;
    }
  } catch (error) {
    console.error('QQ回调处理失败:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : '授权登录失败' },
      { status: 500 }
    );
  }
}
