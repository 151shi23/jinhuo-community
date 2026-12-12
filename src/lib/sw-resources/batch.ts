/**
 * 软件资源批量上传 - 自动分类与 slug 推导
 */

import type { SwCategory } from './index';

/** 扩展名 → 分类映射（自动归类核心表） */
const EXT_CATEGORY: Record<string, SwCategory> = {
  // 字体
  '.ttf': 'font', '.otf': 'font', '.woff': 'font', '.woff2': 'font',
  // 贴纸（图片）
  '.png': 'sticker', '.jpg': 'sticker', '.jpeg': 'sticker', '.webp': 'sticker', '.gif': 'sticker',
  // 转场（视频）
  '.mp4': 'transition', '.mov': 'transition', '.webm': 'transition', '.m4v': 'transition',
  // 音频
  '.mp3': 'other',
  // 软件包
  '.zip': 'software-pack', '.apk': 'software-pack',
};

/** 按文件扩展名自动判断资源分类 */
export function guessCategoryFromFileName(name: string): SwCategory {
  const dot = name.lastIndexOf('.');
  const ext = dot >= 0 ? name.slice(dot).toLowerCase() : '';
  return EXT_CATEGORY[ext] || 'other';
}

/** 扩展名 → MIME（缺省 octet-stream） */
const EXT_CONTENT_TYPE: Record<string, string> = {
  '.ttf': 'font/ttf', '.otf': 'font/otf', '.woff': 'font/woff', '.woff2': 'font/woff2',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif',
  '.mp4': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm', '.m4v': 'video/x-m4v',
  '.mp3': 'audio/mpeg',
  '.zip': 'application/zip', '.apk': 'application/vnd.android.package-archive',
};

export function contentTypeFromFileName(name: string, fallback?: string): string {
  const dot = name.lastIndexOf('.');
  const ext = dot >= 0 ? name.slice(dot).toLowerCase() : '';
  return EXT_CONTENT_TYPE[ext] || fallback || 'application/octet-stream';
}

/** 文件名去掉扩展名（保留中文等可读字符，用于资源显示名） */
export function baseNameOf(name: string): string {
  const dot = name.lastIndexOf('.');
  return (dot > 0 ? name.slice(0, dot) : name).trim();
}

/**
 * 从文件名推导资源 slug：始终带分类前缀（font-xxx / sticker-xxx），
 * 保证同名不同类型文件（如 Font.ttf 与 Font.png）互不冲突；
 * 同分类同名文件再传 = 归入已有资源自动升版本。
 */
export function slugFromFileName(name: string, category: string): string {
  const base = baseNameOf(name).toLowerCase();
  const cleaned = base
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 44)
    .replace(/-+$/g, '');
  if (cleaned.length < 2) {
    return `${category}-f-${Date.now().toString(36)}`;
  }
  return `${category}-${cleaned}`.slice(0, 63);
}
