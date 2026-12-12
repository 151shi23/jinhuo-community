export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';

// 时间API地址（通过服务器代理避免 CORS 问题）
const TIME_API_URL = 'https://api.xiaole.work/api/time/time.php?type=json';

export async function GET() {
  try {
    const response = await fetch(TIME_API_URL, {
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
    });

    if (!response.ok) {
      // 如果外部 API 失败，返回当前服务器时间
      const now = new Date();
      return NextResponse.json({
        timestamp: Math.floor(now.getTime() / 1000),
        time: now.toISOString(),
        source: 'server',
      });
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    // 发生错误时返回服务器时间
    console.error('获取时间失败，使用服务器时间:', error);
    const now = new Date();
    return NextResponse.json({
      timestamp: Math.floor(now.getTime() / 1000),
      time: now.toISOString(),
      source: 'server',
    });
  }
}
