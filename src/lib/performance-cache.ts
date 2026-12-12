/**
 * 高性能缓存系统 - 支持1000人并发
 * Performance Cache System - High Concurrency Support
 * 
 * 特性：
 * 1. 多级缓存策略（内存缓存 -> 数据库缓存）
 * 2. 智能过期策略
 * 3. 请求合并（防止缓存击穿）
 * 4. 热点数据预加载
 */

// 内存缓存存储
const memoryCache = new Map<string, { data: any; expires: number; refreshPromise?: Promise<any> }>();

// 请求合并队列
const pendingRequests = new Map<string, Promise<any>>();

// 缓存配置
const CACHE_CONFIG = {
  // 默认缓存时间（毫秒）
  defaultTTL: 60 * 1000, // 1分钟
  // 热点数据缓存时间
  hotTTL: 5 * 60 * 1000, // 5分钟
  // 静态数据缓存时间
  staticTTL: 30 * 60 * 1000, // 30分钟
  // 最大内存缓存条目
  maxEntries: 1000,
  // 清理间隔
  cleanupInterval: 60 * 1000, // 1分钟
};

// 缓存类型
export type CacheType = 'default' | 'hot' | 'static';

/**
 * 获取缓存TTL
 */
function getTTL(type: CacheType): number {
  switch (type) {
    case 'hot': return CACHE_CONFIG.hotTTL;
    case 'static': return CACHE_CONFIG.staticTTL;
    default: return CACHE_CONFIG.defaultTTL;
  }
}

/**
 * 清理过期缓存
 */
function cleanupExpiredCache(): void {
  const now = Date.now();
  let cleaned = 0;
  
  for (const [key, value] of memoryCache.entries()) {
    if (value.expires < now) {
      memoryCache.delete(key);
      cleaned++;
    }
  }
  
  // 如果超过最大条目数，删除最旧的
  if (memoryCache.size > CACHE_CONFIG.maxEntries) {
    const entries = Array.from(memoryCache.entries());
    const toDelete = entries
      .sort((a, b) => a[1].expires - b[1].expires)
      .slice(0, memoryCache.size - CACHE_CONFIG.maxEntries);
    
    for (const [key] of toDelete) {
      memoryCache.delete(key);
      cleaned++;
    }
  }
  
  if (cleaned > 0) {
    console.log(`[Cache] Cleaned ${cleaned} expired entries, current size: ${memoryCache.size}`);
  }
}

// 定期清理
setInterval(cleanupExpiredCache, CACHE_CONFIG.cleanupInterval);

/**
 * 内存缓存操作
 */
export const MemoryCache = {
  /**
   * 获取缓存
   */
  get<T>(key: string): T | null {
    const cached = memoryCache.get(key);
    if (!cached) return null;
    
    if (cached.expires < Date.now()) {
      memoryCache.delete(key);
      return null;
    }
    
    return cached.data as T;
  },

  /**
   * 设置缓存
   */
  set<T>(key: string, data: T, type: CacheType = 'default'): void {
    const ttl = getTTL(type);
    memoryCache.set(key, {
      data,
      expires: Date.now() + ttl,
    });
  },

  /**
   * 删除缓存
   */
  delete(key: string): boolean {
    return memoryCache.delete(key);
  },

  /**
   * 清空所有缓存
   */
  clear(): void {
    memoryCache.clear();
  },

  /**
   * 获取缓存统计
   */
  stats(): { size: number; maxEntries: number } {
    return {
      size: memoryCache.size,
      maxEntries: CACHE_CONFIG.maxEntries,
    };
  },
};

/**
 * 数据库缓存包装器
 * 用于缓存数据库查询结果
 */
export async function cachedQuery<T>(
  key: string,
  queryFn: () => Promise<T>,
  type: CacheType = 'default'
): Promise<T> {
  // 1. 检查内存缓存
  const cached = MemoryCache.get<T>(key);
  if (cached !== null) {
    return cached;
  }

  // 2. 检查是否有正在进行的相同请求（防止缓存击穿）
  const pending = pendingRequests.get(key);
  if (pending) {
    return pending as Promise<T>;
  }

  // 3. 执行查询
  const queryPromise = queryFn();
  pendingRequests.set(key, queryPromise);

  try {
    const result = await queryPromise;
    MemoryCache.set(key, result, type);
    return result;
  } finally {
    pendingRequests.delete(key);
  }
}

/**
 * 批量缓存获取
 * 支持批量查询，减少数据库压力
 */
export async function batchCachedQuery<T>(
  keys: string[],
  queryFn: (keys: string[]) => Promise<Map<string, T>>,
  type: CacheType = 'default'
): Promise<Map<string, T>> {
  const results = new Map<string, T>();
  const missingKeys: string[] = [];

  // 1. 从缓存获取
  for (const key of keys) {
    const cached = MemoryCache.get<T>(key);
    if (cached !== null) {
      results.set(key, cached);
    } else {
      missingKeys.push(key);
    }
  }

  // 2. 批量查询缺失的数据
  if (missingKeys.length > 0) {
    const freshData = await queryFn(missingKeys);
    
    for (const [key, value] of freshData) {
      results.set(key, value);
      MemoryCache.set(key, value, type);
    }
  }

  return results;
}

/**
 * 热点数据预加载
 */
export async function preloadHotData(): Promise<void> {
  console.log('[Cache] Preloading hot data...');
  
  try {
    // 预加载系统配置
    const { getDb } = await import('coze-coding-dev-sdk');
    const db = await getDb();
    
    // 预加载公告
    const banners = await db.execute('SELECT * FROM banners WHERE is_active = true ORDER BY created_at DESC LIMIT 5');
    MemoryCache.set('banners:active', banners.rows, 'hot');
    
    // 预加载频道列表
    const channels = await db.execute('SELECT * FROM channels WHERE ban_status = \'active\' ORDER BY post_count DESC LIMIT 20');
    MemoryCache.set('channels:active', channels.rows, 'hot');
    
    // 预加载热门帖子
    const hotPosts = await db.execute(`
      SELECT p.*, u.username, u.experience 
      FROM posts p 
      LEFT JOIN users u ON p.user_id = u.id 
      WHERE p.is_pinned = false 
      ORDER BY p.likes DESC, p.created_at DESC 
      LIMIT 20
    `);
    MemoryCache.set('posts:hot', hotPosts.rows, 'hot');
    
    console.log('[Cache] Hot data preloaded successfully');
  } catch (error) {
    console.error('[Cache] Failed to preload hot data:', error);
  }
}

/**
 * 缓存失效策略
 */
export function invalidateCache(pattern: string): void {
  // 简单的模式匹配删除
  for (const key of memoryCache.keys()) {
    if (key.includes(pattern)) {
      memoryCache.delete(key);
    }
  }
}

/**
 * 用户会话缓存
 * 用于快速验证用户身份
 */
export const UserSessionCache = {
  sessions: new Map<string, { userId: number; expires: number }>(),
  
  /**
   * 设置会话
   */
  setSession(token: string, userId: number, ttlMs: number = 30 * 60 * 1000): void {
    this.sessions.set(token, {
      userId,
      expires: Date.now() + ttlMs,
    });
  },
  
  /**
   * 获取会话
   */
  getSession(token: string): number | null {
    const session = this.sessions.get(token);
    if (!session) return null;
    
    if (session.expires < Date.now()) {
      this.sessions.delete(token);
      return null;
    }
    
    return session.userId;
  },
  
  /**
   * 删除会话
   */
  deleteSession(token: string): void {
    this.sessions.delete(token);
  },
  
  /**
   * 清理过期会话
   */
  cleanup(): void {
    const now = Date.now();
    for (const [token, session] of this.sessions.entries()) {
      if (session.expires < now) {
        this.sessions.delete(token);
      }
    }
  },
};

// 定期清理会话
setInterval(() => UserSessionCache.cleanup(), 5 * 60 * 1000);

export default {
  MemoryCache,
  cachedQuery,
  batchCachedQuery,
  preloadHotData,
  invalidateCache,
  UserSessionCache,
};
