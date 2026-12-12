export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';

// 代理央视直播页面，绕过X-Frame-Options限制
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const url = searchParams.get('url');

  if (!url) {
    return NextResponse.json({ error: '缺少URL参数' }, { status: 400 });
  }

  try {
    // 从URL参数中获取目标URL
    const targetUrl = decodeURIComponent(url);

    // 验证URL是否为合法的央视网站
    const allowedDomains = ['tv.cctv.com', 'www.cctv.com', 'live.cctv.com', 'api.cctv.com'];
    const urlObj = new URL(targetUrl);
    const isAllowed = allowedDomains.some(domain => urlObj.hostname.includes(domain));

    if (!isAllowed) {
      return NextResponse.json({ error: '不允许的域名' }, { status: 403 });
    }

    // 发起请求到目标URL
    const response = await fetch(targetUrl, {
      method: 'GET',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
        'Cache-Control': 'no-cache',
      },
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    // 获取响应内容
    const html = await response.text();

    // 修改HTML，移除X-Frame-Options相关限制
    const modifiedHtml = html
      .replace(/<head>/i, '<head><base href="' + targetUrl.split('/').slice(0, 3).join('/') + '/">')
      .replace(/<script\b[^>]*>([\s\S]*?)<\/script>/gi, '') // 移除可能阻止iframe的脚本
      .replace(/X-Frame-Options[^;]*/gi, '') // 移除X-Frame-Options
      .replace(/Content-Security-Policy[^;]*/gi, ''); // 移除CSP

    // 返回修改后的HTML
    return new NextResponse(modifiedHtml, {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'public, max-age=300',
      },
    });
  } catch (error) {
    console.error('代理错误:', error);
    return NextResponse.json(
      { error: '代理请求失败', message: error instanceof Error ? error.message : '未知错误' },
      { status: 500 }
    );
  }
}
