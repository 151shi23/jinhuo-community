/**
 * 软件资源下载模块 - 共享工具
 */

import crypto from 'crypto';
import { S3Storage } from 'coze-coding-dev-sdk';

// ============ 分类 ============

export const SW_CATEGORIES = ['software-pack', 'data-pack', 'plugin', 'font', 'sticker', 'transition', 'other'] as const;
export type SwCategory = (typeof SW_CATEGORIES)[number];

export const SW_CATEGORY_NAMES: Record<string, string> = {
  'software-pack': '功能包',
  'data-pack': '数据包',
  plugin: '插件',
  font: '字体',
  sticker: '贴纸',
  transition: '转场',
  other: '其他',
};

export function isValidSwCategory(v: unknown): v is SwCategory {
  return typeof v === 'string' && (SW_CATEGORIES as readonly string[]).includes(v);
}

// ============ 标识与文件名校验 ============

const SLUG_REGEX = /^[a-z0-9][a-z0-9_-]{1,63}$/;

export function normalizeSlug(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const slug = input.trim().toLowerCase();
  if (!SLUG_REGEX.test(slug)) return null;
  return slug;
}

/**
 * 消毒文件名：保留中文等可读字符，去除路径分隔符与危险序列（防路径穿越）
 * App 端仅用它作为保存文件名，服务端对象 key 另行生成
 */
export function sanitizeFileName(name: string): string {
  return (
    String(name || 'file')
      .replace(/[/\\]/g, '_')
      .replace(/\.\./g, '_')
      // eslint-disable-next-line no-control-regex
      .replace(/[\x00-\x1f\x7f]/g, '')
      .trim()
      .slice(0, 200) || 'file'
  );
}

/** 对象 key 安全名：仅 ASCII 字母数字与 . _ - */
export function asciiSafeName(name: string): string {
  const dot = name.lastIndexOf('.');
  const ext = dot > 0 ? name.slice(dot).toLowerCase().replace(/[^.a-z0-9]/g, '') : '';
  const base = (dot > 0 ? name.slice(0, dot) : name)
    .replace(/[^A-Za-z0-9]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 60);
  return `${base || 'file'}${ext || ''}`;
}

// ============ 哈希 ============

export function sha256OfBuffer(buffer: Buffer): string {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

// ============ 上传扩展名白名单 ============

const ALLOWED_EXTS = [
  '.zip', '.apk', '.bin', '.dat', '.json', '.obb', '.ttf', '.otf', '.woff', '.woff2',
  '.png', '.jpg', '.jpeg', '.webp', '.gif', '.mp3', '.mp4', '.mov', '.webm', '.m4v',
  '.pak', '.patch', '.rar',
];

export function isAllowedFileExt(name: string): boolean {
  const dot = name.lastIndexOf('.');
  if (dot < 0) return false;
  return ALLOWED_EXTS.includes(name.slice(dot).toLowerCase());
}

// ============ 对象存储 ============

let storageInstance: S3Storage | null = null;

export function getSwStorage(): S3Storage {
  if (!storageInstance) {
    storageInstance = new S3Storage({
      endpointUrl: process.env.COZE_BUCKET_ENDPOINT_URL,
      accessKey: '',
      secretKey: '',
      bucketName: process.env.COZE_BUCKET_NAME,
      region: 'cn-beijing',
    });
  }
  return storageInstance;
}

/** 下载直链有效期：24 小时 */
export const DOWNLOAD_URL_TTL_SECONDS = 24 * 60 * 60;

export async function presignDownloadUrl(fileKey: string, ttlSeconds: number = DOWNLOAD_URL_TTL_SECONDS): Promise<string> {
  return getSwStorage().generatePresignedUrl({ key: fileKey, expireTime: ttlSeconds });
}

// ============ 从外部 URL 转存大文件 ============

export const URL_FETCH_MAX_BYTES = 500 * 1024 * 1024; // 500MB
export const URL_FETCH_TIMEOUT_MS = 10 * 60 * 1000; // 10 分钟

export async function fetchRemoteToBuffer(url: string): Promise<{ buffer: Buffer; fileName: string; contentType: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), URL_FETCH_TIMEOUT_MS);
  try {
    const resp = await fetch(url, { signal: controller.signal, redirect: 'follow' });
    if (!resp.ok) throw new Error(`远端返回 ${resp.status}`);
    const lenHeader = resp.headers.get('content-length');
    const len = lenHeader ? parseInt(lenHeader, 10) : 0;
    if (len > URL_FETCH_MAX_BYTES) throw new Error('远端文件超过 500MB 上限');
    const ab = await resp.arrayBuffer();
    const buffer = Buffer.from(ab);
    if (buffer.length > URL_FETCH_MAX_BYTES) throw new Error('远端文件超过 500MB 上限');
    // 从 URL 或 Content-Disposition 提取文件名
    let fileName = 'download.bin';
    const cd = resp.headers.get('content-disposition') || '';
    const cdMatch = cd.match(/filename\*?=(?:UTF-8'')?"?([^";]+)"?/i);
    if (cdMatch && cdMatch[1]) {
      try { fileName = decodeURIComponent(cdMatch[1]); } catch { fileName = cdMatch[1]; }
    } else {
      try {
        const u = new URL(url);
        const parts = u.pathname.split('/').filter(Boolean);
        const last = parts[parts.length - 1];
        if (last) fileName = decodeURIComponent(last);
      } catch { /* 保持默认 */ }
    }
    const contentType = resp.headers.get('content-type') || 'application/octet-stream';
    return { buffer, fileName, contentType };
  } finally {
    clearTimeout(timer);
  }
}
