/**
 * API 反爬虫和速率限制工具
 * 用于增强 API 抓取难度，保护用户数据
 */

// 内存存储（生产环境建议使用 Redis）
const rateLimitStore = new Map<string, { count: number; resetTime: number }>();

// 清理过期记录
function cleanupStore(): void {
  const now = Date.now();
  for (const [key, value] of rateLimitStore.entries()) {
    if (value.resetTime < now) {
      rateLimitStore.delete(key);
    }
  }
}

// 定期清理（每 5 分钟）
setInterval(cleanupStore, 5 * 60 * 1000);

/**
 * 速率限制配置
 */
export interface RateLimitConfig {
  /** 时间窗口（毫秒） */
  windowMs: number;
  /** 窗口内最大请求数 */
  maxRequests: number;
  /** 限制键前缀 */
  prefix: string;
}

/**
 * 默认速率限制配置
 */
export const DEFAULT_RATE_LIMITS: Record<string, RateLimitConfig> = {
  // 用户列表 API - 较严格限制
  usersList: {
    windowMs: 60 * 1000, // 1 分钟
    maxRequests: 10,
    prefix: 'users_list',
  },
  // 用户详情 API - 中等限制
  userDetail: {
    windowMs: 60 * 1000,
    maxRequests: 30,
    prefix: 'user_detail',
  },
  // 帖子列表 API - 宽松限制
  postsList: {
    windowMs: 60 * 1000,
    maxRequests: 60,
    prefix: 'posts_list',
  },
  // 通用 API - 默认限制
  general: {
    windowMs: 60 * 1000,
    maxRequests: 100,
    prefix: 'general',
  },
};

/**
 * 检查速率限制
 * @param key 限制键（通常是 IP 或用户 ID）
 * @param config 速率限制配置
 * @returns { allowed: boolean, remaining: number, resetTime: number }
 */
export function checkRateLimit(
  key: string,
  config: RateLimitConfig
): { allowed: boolean; remaining: number; resetTime: number } {
  const fullKey = `${config.prefix}:${key}`;
  const now = Date.now();
  
  let record = rateLimitStore.get(fullKey);
  
  if (!record || record.resetTime < now) {
    // 新窗口
    record = {
      count: 1,
      resetTime: now + config.windowMs,
    };
    rateLimitStore.set(fullKey, record);
    return {
      allowed: true,
      remaining: config.maxRequests - 1,
      resetTime: record.resetTime,
    };
  }
  
  // 现有窗口
  record.count++;
  
  if (record.count > config.maxRequests) {
    return {
      allowed: false,
      remaining: 0,
      resetTime: record.resetTime,
    };
  }
  
  return {
    allowed: true,
    remaining: config.maxRequests - record.count,
    resetTime: record.resetTime,
  };
}

/**
 * 从请求中提取客户端标识
 * 优先使用用户 ID，其次使用 IP 地址
 */
export function getClientIdentifier(request: Request, userId?: number): string {
  if (userId) {
    return `user:${userId}`;
  }
  
  // 尝试从各种 header 中获取 IP
  const ip = 
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    request.headers.get('cf-connecting-ip') ||
    'unknown';
  
  return `ip:${ip}`;
}

/**
 * 生成速率限制响应头
 */
export function getRateLimitHeaders(
  remaining: number,
  resetTime: number,
  limit: number
): Record<string, string> {
  return {
    'X-RateLimit-Limit': String(limit),
    'X-RateLimit-Remaining': String(remaining),
    'X-RateLimit-Reset': String(Math.ceil(resetTime / 1000)),
  };
}

/**
 * 检测可疑的爬虫行为
 */
export function detectBotBehavior(request: Request): {
  isBot: boolean;
  reason?: string;
} {
  const userAgent = request.headers.get('user-agent') || '';
  
  // 常见爬虫 User-Agent
  const botPatterns = [
    /bot/i,
    /crawler/i,
    /spider/i,
    /scraper/i,
    /curl/i,
    /wget/i,
    /python-requests/i,
    /axios/i,
    /node-fetch/i,
    /go-http-client/i,
    /java\//i,
    /libwww/i,
    /lwp-trivial/i,
    /urllib/i,
  ];
  
  for (const pattern of botPatterns) {
    if (pattern.test(userAgent)) {
      return { isBot: true, reason: `Bot User-Agent detected: ${userAgent}` };
    }
  }
  
  // 检查是否缺少常见的浏览器 header
  const accept = request.headers.get('accept') || '';
  const acceptLanguage = request.headers.get('accept-language');
  
  if (!acceptLanguage && !accept.includes('text/html')) {
    return { isBot: true, reason: 'Missing browser-like headers' };
  }
  
  return { isBot: false };
}

/**
 * 创建速率限制中间件
 */
export function createRateLimitMiddleware(config: RateLimitConfig) {
  return async (
    request: Request,
    userId?: number
  ): Promise<{ allowed: boolean; headers: Record<string, string>; error?: string }> => {
    const clientId = getClientIdentifier(request, userId);
    const result = checkRateLimit(clientId, config);
    
    const headers = getRateLimitHeaders(result.remaining, result.resetTime, config.maxRequests);
    
    if (!result.allowed) {
      const retryAfter = Math.ceil((result.resetTime - Date.now()) / 1000);
      headers['Retry-After'] = String(retryAfter);
      
      return {
        allowed: false,
        headers,
        error: `请求过于频繁，请在 ${retryAfter} 秒后重试`,
      };
    }
    
    // 检测爬虫行为（仅记录，不阻止）
    const botCheck = detectBotBehavior(request);
    if (botCheck.isBot) {
      console.warn(`[Anti-Scraping] Bot detected: ${botCheck.reason}, client: ${clientId}`);
    }
    
    return { allowed: true, headers };
  };
}
