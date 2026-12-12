import { NextRequest, NextResponse } from 'next/server';

// 微信开放平台配置（需要在微信开放平台申请）
const WECHAT_CONFIG = {
  appId: process.env.WECHAT_APP_ID || 'YOUR_WECHAT_APP_ID', // 替换为真实的App ID
  appSecret: process.env.WECHAT_APP_SECRET || 'YOUR_WECHAT_APP_SECRET', // 替换为真实的App Secret
  callbackUrl: process.env.WECHAT_CALLBACK_URL || '', // 回调地址
  authUrl: 'https://open.weixin.qq.com/connect/qrconnect', // PC端扫码登录
  tokenUrl: 'https://api.weixin.qq.com/sns/oauth2/access_token',
  userInfoUrl: 'https://api.weixin.qq.com/sns/userinfo',
};

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { redirectUri } = body;

    if (!redirectUri) {
      return NextResponse.json(
        { error: '缺少回调地址' },
        { status: 400 }
      );
    }

    // 生成随机state参数，防止CSRF攻击
    const state = Math.random().toString(36).substring(2, 15);

    // 构建微信授权URL
    const authUrl = `${WECHAT_CONFIG.authUrl}?appid=${WECHAT_CONFIG.appId}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=code&scope=snsapi_login&state=${state}#wechat_redirect`;

    return NextResponse.json({
      authUrl,
      state,
    });
  } catch (error) {
    console.error('微信OAuth授权失败:', error);
    return NextResponse.json(
      { error: '授权失败，请稍后再试' },
      { status: 500 }
    );
  }
}
