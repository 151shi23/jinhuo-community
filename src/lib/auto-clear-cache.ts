/**
 * 自动清除浏览器缓存和 Service Worker
 */

export async function clearAllCaches(): Promise<boolean> {
  try {
    // 1. 清除所有 Cache Storage
    if ('caches' in window) {
      const cacheNames = await caches.keys();
      for (const cacheName of cacheNames) {
        await caches.delete(cacheName);
        console.log(`[AutoClearCache] 已清除缓存: ${cacheName}`);
      }
    }

    // 2. 注销并清除 Service Worker
    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      for (const registration of registrations) {
        await registration.unregister();
        console.log(`[AutoClearCache] 已注销 Service Worker: ${registration.scope}`);
      }
    }

    // 3. 清除 localStorage 中的缓存相关数据
    const cacheKeys = Object.keys(localStorage).filter(key =>
      key.includes('cache') ||
      key.includes('sw') ||
      key.includes('version')
    );
    cacheKeys.forEach(key => {
      localStorage.removeItem(key);
      console.log(`[AutoClearCache] 已清除 localStorage: ${key}`);
    });

    // 4. 清除 sessionStorage 中的缓存相关数据
    const sessionKeys = Object.keys(sessionStorage).filter(key =>
      key.includes('cache') ||
      key.includes('sw')
    );
    sessionKeys.forEach(key => {
      sessionStorage.removeItem(key);
      console.log(`[AutoClearCache] 已清除 sessionStorage: ${key}`);
    });

    return true;
  } catch (error) {
    console.error('[AutoClearCache] 清除缓存失败:', error);
    return false;
  }
}

export async function hasServiceWorker(): Promise<boolean> {
  if ('serviceWorker' in navigator) {
    const registrations = await navigator.serviceWorker.getRegistrations();
    return registrations.length > 0;
  }
  return false;
}

export async function hasCaches(): Promise<boolean> {
  if ('caches' in window) {
    const cacheNames = await caches.keys();
    return cacheNames.length > 0;
  }
  return false;
}
