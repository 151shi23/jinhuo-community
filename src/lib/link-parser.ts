/**
 * 链接类型
 */
export enum LinkType {
  URL = 'URL',
  Image = '图片',
  Video = '视频',
  Audio = '音频',
  PDF = 'PDF文档',
  Code = '代码',
}

/**
 * 普通链接信息
 */
export interface GenericLink {
  url: string;
  type: LinkType;
  originalText: string;
  displayUrl?: string;
}

/**
 * 图片扩展名
 */
const IMAGE_EXTENSIONS = [
  '.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg', '.bmp', '.ico', '.avif'
];

/**
 * 视频扩展名
 */
const VIDEO_EXTENSIONS = [
  '.mp4', '.avi', '.mov', '.wmv', '.flv', '.mkv', '.webm', '.m4v', '.3gp'
];

/**
 * 音频扩展名
 */
const AUDIO_EXTENSIONS = [
  '.mp3', '.wav', '.ogg', '.flac', '.aac', '.m4a', '.wma'
];

/**
 * 代码托管平台
 */
const CODE_PLATFORMS = [
  'github.com',
  'gitee.com',
  'gitlab.com',
  'bitbucket.org',
  'codeberg.org',
  'pastebin.com',
  'gist.github.com',
];

/**
 * 通用URL正则表达式
 */
const URL_PATTERN = /(https?:\/\/[^\s<>"{}|\\^`\[\]]+)/gi;

/**
 * 判断链接类型
 */
export function identifyLinkType(url: string): LinkType {
  const lowerUrl = url.toLowerCase();

  // 检查图片
  if (IMAGE_EXTENSIONS.some(ext => lowerUrl.endsWith(ext))) {
    return LinkType.Image;
  }

  // 检查视频
  if (VIDEO_EXTENSIONS.some(ext => lowerUrl.endsWith(ext))) {
    return LinkType.Video;
  }

  // 检查音频
  if (AUDIO_EXTENSIONS.some(ext => lowerUrl.endsWith(ext))) {
    return LinkType.Audio;
  }

  // 检查PDF
  if (lowerUrl.endsWith('.pdf')) {
    return LinkType.PDF;
  }

  // 检查代码平台
  try {
    const urlObj = new URL(url);
    if (CODE_PLATFORMS.some(platform => urlObj.hostname.includes(platform))) {
      return LinkType.Code;
    }
  } catch {
    // URL解析失败，返回普通URL
  }

  return LinkType.URL;
}

/**
 * 缩短URL显示
 */
export function shortenUrl(url: string, maxLength: number = 50): string {
  if (url.length <= maxLength) {
    return url;
  }

  return url.substring(0, Math.floor(maxLength / 2)) + '...' + url.substring(url.length - Math.floor(maxLength / 2));
}

/**
 * 解析文本中的所有普通链接
 * @param text 文本内容
 * @param excludeUrls 要排除的URL列表（如云盘链接）
 */
export function parseGenericLinks(text: string, excludeUrls: string[] = []): GenericLink[] {
  const links: GenericLink[] = [];
  const excludeSet = new Set(excludeUrls);
  const uniqueUrls = new Set<string>();

  let match;
  while ((match = URL_PATTERN.exec(text)) !== null) {
    const url = match[0];
    
    // 排除已识别的云盘链接
    if (excludeSet.has(url)) continue;
    
    // 去重
    if (uniqueUrls.has(url)) continue;
    uniqueUrls.add(url);

    const type = identifyLinkType(url);
    
    links.push({
      url,
      type,
      originalText: match[0],
      displayUrl: shortenUrl(url),
    });
  }

  return links;
}

/**
 * 检查URL是否是有效的HTTP/HTTPS链接
 */
export function isValidUrl(url: string): boolean {
  try {
    const urlObj = new URL(url);
    return urlObj.protocol === 'http:' || urlObj.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * 获取链接类型图标
 */
export function getLinkTypeIcon(type: LinkType): string {
  switch (type) {
    case LinkType.Image:
      return '🖼️';
    case LinkType.Video:
      return '🎬';
    case LinkType.Audio:
      return '🎵';
    case LinkType.PDF:
      return '📄';
    case LinkType.Code:
      return '💻';
    default:
      return '🔗';
  }
}

/**
 * 获取链接类型颜色
 */
export function getLinkTypeColor(type: LinkType): string {
  switch (type) {
    case LinkType.Image:
      return 'bg-pink-500';
    case LinkType.Video:
      return 'bg-red-500';
    case LinkType.Audio:
      return 'bg-purple-500';
    case LinkType.PDF:
      return 'bg-red-600';
    case LinkType.Code:
      return 'bg-gray-700';
    default:
      return 'bg-blue-500';
  }
}

/**
 * 获取链接类型描述
 */
export function getLinkTypeDescription(type: LinkType): string {
  switch (type) {
    case LinkType.Image:
      return '图片链接';
    case LinkType.Video:
      return '视频链接';
    case LinkType.Audio:
      return '音频链接';
    case LinkType.PDF:
      return 'PDF文档';
    case LinkType.Code:
      return '代码仓库';
    default:
      return '网页链接';
  }
}
