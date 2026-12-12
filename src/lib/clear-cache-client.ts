/**
 * 客户端清除缓存工具
 * 可以在浏览器控制台调用 clearCache() 手动清除缓存
 */

declare global {
  interface Window {
    clearCache?: () => Promise<void>;
    clearAllCaches?: () => Promise<void>;
    showCacheInfo?: () => Promise<void>;
  }
}

export async function clearCache(): Promise<void> {
  console.log('🧹 [CacheClear] 开始清除缓存...');

  try {
    // 1. 清除 Service Worker
    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      console.log(`🧹 [CacheClear] 发现 ${registrations.length} 个 Service Worker`);

      for (const registration of registrations) {
        await registration.unregister();
        console.log(`🧹 [CacheClear] ✅ 已注销 Service Worker: ${registration.scope}`);
      }
    } else {
      console.log('🧹 [CacheClear] ℹ️  浏览器不支持 Service Worker');
    }

    // 2. 清除 Cache Storage
    if ('caches' in window) {
      const cacheNames = await caches.keys();
      console.log(`🧹 [CacheClear] 发现 ${cacheNames.length} 个缓存`);

      for (const cacheName of cacheNames) {
        await caches.delete(cacheName);
        console.log(`🧹 [CacheClear] ✅ 已清除缓存: ${cacheName}`);
      }
    } else {
      console.log('🧹 [CacheClear] ℹ️  浏览器不支持 Cache API');
    }

    // 3. 清除 localStorage
    const lsKeys = Object.keys(localStorage);
    const cacheKeys = lsKeys.filter(key =>
      key.toLowerCase().includes('cache') ||
      key.toLowerCase().includes('sw') ||
      key.toLowerCase().includes('version') ||
      key.toLowerCase().includes('build')
    );

    if (cacheKeys.length > 0) {
      console.log(`🧹 [CacheClear] 发现 ${cacheKeys.length} 个 localStorage 缓存项`);
      cacheKeys.forEach(key => {
        localStorage.removeItem(key);
        console.log(`🧹 [CacheClear] ✅ 已清除 localStorage: ${key}`);
      });
    } else {
      console.log('🧹 [CacheClear] ℹ️  localStorage 中没有缓存项');
    }

    // 4. 清除 sessionStorage
    const ssKeys = Object.keys(sessionStorage);
    const sessionCacheKeys = ssKeys.filter(key =>
      key.toLowerCase().includes('cache') ||
      key.toLowerCase().includes('sw')
    );

    if (sessionCacheKeys.length > 0) {
      console.log(`🧹 [CacheClear] 发现 ${sessionCacheKeys.length} 个 sessionStorage 缓存项`);
      sessionCacheKeys.forEach(key => {
        sessionStorage.removeItem(key);
        console.log(`🧹 [CacheClear] ✅ 已清除 sessionStorage: ${key}`);
      });
    } else {
      console.log('🧹 [CacheClear] ℹ️  sessionStorage 中没有缓存项');
    }

    console.log('🧹 [CacheClear] ✅ 缓存清除完成！建议刷新页面。');
    console.log('🧹 [CacheClear] 请按 Ctrl + Shift + R (Mac: Cmd + Shift + R) 强制刷新页面');

    // 询问是否刷新
    if (typeof window !== 'undefined' && window.confirm('缓存已清除！是否立即刷新页面以加载最新版本？')) {
      window.location.reload();
    }
  } catch (error) {
    console.error('🧹 [CacheClear] ❌ 清除缓存失败:', error);
  }
}

export async function showCacheInfo(): Promise<void> {
  console.log('📊 [CacheInfo] 当前缓存状态:\n');

  // Service Worker 信息
  if ('serviceWorker' in navigator) {
    const registrations = await navigator.serviceWorker.getRegistrations();
    console.log(`📊 [CacheInfo] Service Worker 数量: ${registrations.length}`);
    registrations.forEach((reg, index) => {
      console.log(`  ${index + 1}. Scope: ${reg.scope}`);
      console.log(`     State: ${reg.active?.state || 'inactive'}`);
    });
  } else {
    console.log('📊 [CacheInfo] Service Worker: 不支持');
  }

  // Cache Storage 信息
  if ('caches' in window) {
    const cacheNames = await caches.keys();
    console.log(`\n📊 [CacheInfo] Cache Storage 数量: ${cacheNames.length}`);
    if (cacheNames.length > 0) {
      cacheNames.forEach(async (name, index) => {
        const cache = await caches.open(name);
        const keys = await cache.keys();
        console.log(`  ${index + 1}. ${name} (${keys.length} 项)`);
      });
    }
  } else {
    console.log('\n📊 [CacheInfo] Cache Storage: 不支持');
  }

  // localStorage 信息
  const lsKeys = Object.keys(localStorage);
  const lsCacheKeys = lsKeys.filter(key =>
    key.toLowerCase().includes('cache') ||
    key.toLowerCase().includes('sw') ||
    key.toLowerCase().includes('version') ||
    key.toLowerCase().includes('build')
  );
  console.log(`\n📊 [CacheInfo] localStorage 缓存项: ${lsCacheKeys.length}`);
  lsCacheKeys.forEach(key => {
    console.log(`  - ${key}`);
  });

  // sessionStorage 信息
  const ssKeys = Object.keys(sessionStorage);
  const ssCacheKeys = ssKeys.filter(key =>
    key.toLowerCase().includes('cache') ||
    key.toLowerCase().includes('sw')
  );
  console.log(`\n📊 [CacheInfo] sessionStorage 缓存项: ${ssCacheKeys.length}`);
  ssCacheKeys.forEach(key => {
    console.log(`  - ${key}`);
  });
}

// 在浏览器环境中暴露全局函数（仅用于开发者手动调用）
if (typeof window !== 'undefined') {
  window.clearCache = clearCache;
  window.clearAllCaches = clearCache;
  window.showCacheInfo = showCacheInfo;

  console.log('💡 [CacheClear] 提示: 在浏览器控制台输入 clearCache() 可手动清除缓存');
  console.log('💡 [CacheClear] 提示: 在浏览器控制台输入 showCacheInfo() 可查看缓存状态');
}
