import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

// 内存存储速率限制数据
const rateLimitStore = new Map<string, { count: number; resetTime: number }>();

// 清理过期数据
function cleanupStore() {
  const now = Date.now();
  for (const [key, value] of rateLimitStore.entries()) {
    if (value.resetTime < now) {
      rateLimitStore.delete(key);
    }
  }
}

// 定期清理（每 5 分钟）
if (typeof global !== 'undefined') {
  setInterval(cleanupStore, 5 * 60 * 1000);
}

// 常见爬虫 User-Agent 关键词
const BOT_KEYWORDS = [
  'bot', 'crawler', 'spider', 'scraper', 'curl', 'wget', 'python-requests',
  'httpclient', 'java/', 'go-http-client', 'node-fetch', 'axios', 'scrapy',
  'phantomjs', 'headless', 'selenium', 'puppeteer', 'playwright'
];

// 检测是否为爬虫请求
function isBotRequest(request: NextRequest): boolean {
  const userAgent = request.headers.get('user-agent') || '';
  const uaLower = userAgent.toLowerCase();

  // 没有 User-Agent 的请求很可能是爬虫
  if (!userAgent || userAgent.length < 10) {
    return true;
  }

  // 检查常见爬虫关键词
  if (BOT_KEYWORDS.some(keyword => uaLower.includes(keyword))) {
    return true;
  }

  // 检查自动化特征
  if (request.headers.get('sec-fetch-mode') === 'no-cors' &&
      !request.headers.get('sec-fetch-site')) {
    return true;
  }

  return false;
}

// 检测是否为软件端请求
function isSoftwareClient(request: NextRequest): boolean {
  return !!(
    request.headers.get('x-client-type') === 'software' ||
    request.headers.get('x-software-version') ||
    request.headers.get('x-app-version')
  );
}

// 获取客户端标识
function getClientKey(request: NextRequest): string {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
             request.headers.get('x-real-ip') ||
             'unknown';
  const ua = request.headers.get('user-agent') || 'no-ua';
  return `${ip}:${ua.substring(0, 50)}`;
}

// 检查速率限制
function checkRateLimit(clientKey: string, limit: number = 60, windowMs: number = 60000): {
  allowed: boolean;
  remaining: number;
  resetTime: number;
} {
  const now = Date.now();
  const record = rateLimitStore.get(clientKey);

  if (!record || record.resetTime < now) {
    const newRecord = { count: 1, resetTime: now + windowMs };
    rateLimitStore.set(clientKey, newRecord);
    return { allowed: true, remaining: limit - 1, resetTime: newRecord.resetTime };
  }

  record.count++;
  if (record.count > limit) {
    return { allowed: false, remaining: 0, resetTime: record.resetTime };
  }

  return { allowed: true, remaining: limit - record.count, resetTime: record.resetTime };
}

export function middleware(request: NextRequest) {
  const response = NextResponse.next();
  const path = request.nextUrl.pathname;

  // 安全头（所有请求）
  // 游戏资源代理路径：允许同源 iframe 嵌入（play 运行时页）+ 游戏文档独立 CSP（沙箱内断外联，上报只能走 postMessage 桥）
  const isGameAssetsPath = /^\/api\/games\/[^/]+\/assets\//.test(path);
  if (isGameAssetsPath) {
    response.headers.set('X-Frame-Options', 'SAMEORIGIN');
    response.headers.set(
      'Content-Security-Policy',
      [
        "default-src 'none'",
        // http:/https: 双 scheme：沙箱环境 assets 走 http 同源代理；外域脚本引用已由安检层静态拦截（credential_steal/external_request）
        "script-src http: https: 'unsafe-inline' 'unsafe-eval'",
        "style-src http: https: 'unsafe-inline'",
        "img-src http: https: data: blob:",
        "media-src http: https: data: blob:",
        "font-src http: https: data:",
        "connect-src 'none'",
        "form-action 'none'",
        "frame-ancestors 'self'",
      ].join('; ') + ';'
    );
  } else {
    response.headers.set('X-Frame-Options', 'DENY');
    // CSP 已在 next.config.ts 中完整配置，此处仅保留 frame-ancestors 作为兜底
    response.headers.set('Content-Security-Policy', "frame-ancestors 'none';");
  }
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('X-XSS-Protection', '1; mode=block');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set(
    'Permissions-Policy',
    'geolocation=(), microphone=(), camera=(), payment=(), usb=(), magnetometer=(), gyroscope=(), accelerometer=()'
  );

  // 安全加固：动态 CORS Origin 白名单
  const origin = request.headers.get('origin');
  const ALLOWED_ORIGINS = [
    'https://example.com',
    'https://klpbbs.com',
    'https://www.klpbbs.com',
  ];
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    response.headers.set('Access-Control-Allow-Origin', origin);
  }

  // API 路由的反爬虫保护
  if (path.startsWith('/api/')) {
    // 软件端请求不受限制（向后兼容）
    if (isSoftwareClient(request)) {
      response.headers.set('X-Client-Type', 'software');
      return response;
    }

    // 检测是否为论坛自身前端请求（同源请求）
    // 同源请求完全不受速率限制——论坛网站调用论坛 API 不应被风控
    const referer = request.headers.get('referer') || '';
    const origin = request.headers.get('origin') || '';
    const host = request.headers.get('host') || '';
    const isInternalRequest =
      // Referer/Origin 包含当前 host（同源浏览器请求）
      (referer && host && referer.includes(host)) ||
      (origin && host && origin.includes(host)) ||
      // Referer/Origin 在白名单中
      ALLOWED_ORIGINS.some(allowed =>
        referer.startsWith(allowed) || origin === allowed
      ) ||
      // 浏览器同源请求（sec-fetch-site: same-origin）
      request.headers.get('sec-fetch-site') === 'same-origin';

    // 论坛自身前端请求：直接放行，不做任何速率限制
    if (isInternalRequest) {
      return response;
    }

    // 游戏资源代理：沙箱 iframe（透明源 origin=null）加载的子资源请求
    // sec-fetch-site 缺失/sec-fetch-mode=no-cors 会被 isBotRequest 误判为爬虫；
    // 且首屏一次性拉取全部包文件会撞外部频控。资源本身无敏感数据，直接放行。
    if (/^\/api\/games\/[a-z0-9_-]+\/assets\//.test(path)) {
      return response;
    }

    // 检测爬虫请求（仅对外部请求生效）
    if (isBotRequest(request)) {
      console.log(`[Anti-Scraping] Blocked bot request: ${path}`);
      return new NextResponse(
        JSON.stringify({ error: 'Access denied', code: 'BOT_DETECTED' }),
        {
          status: 403,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }

    // 速率限制（仅对外部非爬虫请求生效）
    const clientKey = getClientKey(request);
    const isSensitiveApi = path.includes('/users') || path.includes('/user/info');
    const limit = isSensitiveApi ? 30 : 60;
    const rateLimit = checkRateLimit(clientKey, limit);

    response.headers.set('X-RateLimit-Limit', String(limit));
    response.headers.set('X-RateLimit-Remaining', String(rateLimit.remaining));
    response.headers.set('X-RateLimit-Reset', String(Math.ceil(rateLimit.resetTime / 1000)));

    if (!rateLimit.allowed) {
      console.log(`[Anti-Scraping] Rate limit exceeded: ${clientKey} (limit: ${limit})`);
      return new NextResponse(
        JSON.stringify({
          error: '请求过于频繁，请稍后再试',
          code: 'RATE_LIMIT_EXCEEDED',
          retryAfter: Math.ceil((rateLimit.resetTime - Date.now()) / 1000),
        }),
        {
          status: 429,
          headers: {
            'Content-Type': 'application/json',
            'Retry-After': String(Math.ceil((rateLimit.resetTime - Date.now()) / 1000)),
          },
        }
      );
    }
  }

  return response;
}

export const config = {
  matcher: [
    /*
     * 匹配所有路径除了：
     * - _next/static (静态文件)
     * - _next/image (图片优化)
     * - favicon.ico (网站图标)
     * - public 文件夹中的文件
     */
    '/((?!_next/static|_next/image|favicon.ico|public).*)',
  ],
};
