/**
 * 发帖页面缓存和优化工具
 * 用于减少卡顿感，提升操作流畅度
 */

// 缓存键前缀
const CACHE_PREFIX = 'publish_cache_';

// 缓存过期时间（毫秒）
const CACHE_TTL = {
  channels: 5 * 60 * 1000, // 5分钟
  hotTopics: 10 * 60 * 1000, // 10分钟
  draft: 30 * 60 * 1000, // 30分钟
};

// 缓存数据结构
interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

// 通用缓存读取
export function getCache<T>(key: string, ttl: number): T | null {
  try {
    const raw = localStorage.getItem(CACHE_PREFIX + key);
    if (!raw) return null;
    
    const entry: CacheEntry<T> = JSON.parse(raw);
    if (Date.now() - entry.timestamp > ttl) {
      localStorage.removeItem(CACHE_PREFIX + key);
      return null;
    }
    
    return entry.data;
  } catch {
    return null;
  }
}

// 通用缓存写入
export function setCache<T>(key: string, data: T): void {
  try {
    const entry: CacheEntry<T> = {
      data,
      timestamp: Date.now(),
    };
    localStorage.setItem(CACHE_PREFIX + key, JSON.stringify(entry));
  } catch {
    // 忽略存储错误
  }
}

// 清除缓存
export function clearCache(key: string): void {
  try {
    localStorage.removeItem(CACHE_PREFIX + key);
  } catch {
    // 忽略错误
  }
}

// 频道缓存
export function getCachedChannels() {
  return getCache<any[]>('channels', CACHE_TTL.channels);
}

export function setCachedChannels(channels: any[]) {
  setCache('channels', channels);
}

// 热门话题缓存
export function getCachedHotTopics() {
  return getCache<any[]>('hot_topics', CACHE_TTL.hotTopics);
}

export function setCachedHotTopics(topics: any[]) {
  setCache('hot_topics', topics);
}

// 草稿缓存
export interface DraftData {
  content: string;
  title: string;
  channelId: number | null;
  categoryId: number | null;
  images: string[];
  location: string;
  poll?: any;
  timestamp: number;
}

export function getDraft(): DraftData | null {
  return getCache<DraftData>('draft', CACHE_TTL.draft);
}

export function saveDraft(draft: Omit<DraftData, 'timestamp'>): void {
  setCache('draft', { ...draft, timestamp: Date.now() });
}

export function clearDraft(): void {
  clearCache('draft');
}

// 防抖函数
export function debounce<T extends (...args: any[]) => any>(
  fn: T,
  delay: number
): (...args: Parameters<T>) => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  return (...args: Parameters<T>) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

// 节流函数
export function throttle<T extends (...args: any[]) => any>(
  fn: T,
  delay: number
): (...args: Parameters<T>) => void {
  let lastCall = 0;
  return (...args: Parameters<T>) => {
    const now = Date.now();
    if (now - lastCall >= delay) {
      lastCall = now;
      fn(...args);
    }
  };
}

// 图片预上传队列
interface UploadTask {
  file: File;
  preview: string;
  status: 'pending' | 'uploading' | 'success' | 'error';
  url?: string;
  error?: string;
}

class ImageUploadQueue {
  private queue: UploadTask[] = [];
  private uploading = false;
  private onStatusChange?: (tasks: UploadTask[]) => void;

  constructor(onStatusChange?: (tasks: UploadTask[]) => void) {
    this.onStatusChange = onStatusChange;
  }

  add(file: File, preview: string): void {
    this.queue.push({ file, preview, status: 'pending' });
    this.notify();
    this.processNext();
  }

  private async processNext(): Promise<void> {
    if (this.uploading) return;
    
    const task = this.queue.find(t => t.status === 'pending');
    if (!task) return;

    this.uploading = true;
    task.status = 'uploading';
    this.notify();

    try {
      const formData = new FormData();
      formData.append('image', task.file);
      
      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) throw new Error('Upload failed');
      
      const data = await response.json();
      task.url = data.url;
      task.status = 'success';
    } catch (error) {
      task.status = 'error';
      task.error = error instanceof Error ? error.message : 'Upload failed';
    }

    this.uploading = false;
    this.notify();
    this.processNext();
  }

  private notify(): void {
    this.onStatusChange?.([...this.queue]);
  }

  getUploadedUrls(): string[] {
    return this.queue
      .filter(t => t.status === 'success' && t.url)
      .map(t => t.url!);
  }

  getPendingCount(): number {
    return this.queue.filter(t => t.status === 'pending' || t.status === 'uploading').length;
  }

  clear(): void {
    this.queue = [];
    this.notify();
  }
}

export { ImageUploadQueue };
export type { UploadTask };
