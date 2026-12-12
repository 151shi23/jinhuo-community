import { NextRequest, NextResponse } from 'next/server';

// QQ互联配置（需要在QQ互联平台申请）
const QQ_CONFIG = {
  appId: process.env.QQ_APP_ID || 'YOUR_QQ_APP_ID', // 替换为真实的App ID
  appKey: process.env.QQ_APP_KEY || 'YOUR_QQ_APP_KEY', // 替换为真实的App Key
  callbackUrl: process.env.QQ_CALLBACK_URL || '', // 回调地址
  authUrl: 'https://graph.qq.com/oauth2.0/authorize',
  tokenUrl: 'https://graph.qq.com/oauth2.0/token',
  userInfoUrl: 'https://graph.qq.com/user/get_user_info',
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

    // 构建QQ授权URL
    const authUrl = `${QQ_CONFIG.authUrl}?response_type=code&client_id=${QQ_CONFIG.appId}&redirect_uri=${encodeURIComponent(redirectUri)}&state=${state}&scope=get_user_info`;

    return NextResponse.json({
      authUrl,
      state,
    });
  } catch (error) {
    console.error('QQ OAuth授权失败:', error);
    return NextResponse.json(
      { error: '授权失败，请稍后再试' },
      { status: 500 }
    );
  }
}
