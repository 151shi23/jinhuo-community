/**
 * 云盘链接类型
 */
export interface CloudDriveLink {
  url: string;
  platform: CloudDrivePlatform;
  extractionCode?: string;
  originalText: string;
}

/**
 * 云盘平台类型
 */
export enum CloudDrivePlatform {
  BaiduPan = '百度网盘',
  AliYunPan = '阿里云盘',
  TencentWeiyun = '腾讯微云',
  QuarkPan = '夸克网盘',
  Lanzou = '蓝奏云',
  TianyiCloud = '天翼云盘',
  Pan115 = '115网盘',
  Pan123 = '123云盘',
  OneDrive = 'OneDrive',
  GoogleDrive = 'Google Drive',
  Dropbox = 'Dropbox',
  MEGA = 'MEGA',
  NiuCow = '奶牛快传',
  QQFlash = 'QQ闪传',
  TencentOther = '腾讯其他',
  AliOther = '阿里其他',
  ByteDance = '字节跳动',
  GitHub = 'GitHub',
  Other = '其他网站',
}

/**
 * 云盘链接正则表达式配置
 */
const CLOUD_DRIVE_PATTERNS = [
  {
    platform: CloudDrivePlatform.BaiduPan,
    patterns: [
      /https?:\/\/pan\.baidu\.com\/s\/[A-Za-z0-9_-]+/gi,
      /https?:\/\/yun\.baidu\.com\/s\/[A-Za-z0-9_-]+/gi,
    ],
    icon: '🔵',
    color: 'bg-blue-500',
  },
  {
    platform: CloudDrivePlatform.AliYunPan,
    patterns: [
      /https?:\/\/www\.aliyundrive\.com\/s\/[A-Za-z0-9_-]+/gi,
      /https?:\/\/www\.alipan\.com\/s\/[A-Za-z0-9_-]+/gi,
      /https?:\/\/alywp\.net\/[A-Za-z0-9_-]+/gi,
    ],
    icon: '🟠',
    color: 'bg-orange-500',
  },
  {
    platform: CloudDrivePlatform.TencentWeiyun,
    patterns: [
      /https?:\/\/share\.weiyun\.com\/[A-Za-z0-9_-]+/gi,
    ],
    icon: '🟡',
    color: 'bg-yellow-500',
  },
  {
    platform: CloudDrivePlatform.QuarkPan,
    patterns: [
      /https?:\/\/pan\.quark\.cn\/s\/[A-Za-z0-9_-]+/gi,
      /https?:\/\/www\.quark\.cn\/s\/[A-Za-z0-9_-]+/gi,
    ],
    icon: '🔷',
    color: 'bg-cyan-500',
  },
  {
    platform: CloudDrivePlatform.Lanzou,
    patterns: [
      /https?:\/\/[a-z0-9]+\.lanzou[a-z]?\.com\/[A-Za-z0-9_-]+/gi,
    ],
    icon: '🔶',
    color: 'bg-red-500',
  },
  {
    platform: CloudDrivePlatform.TianyiCloud,
    patterns: [
      /https?:\/\/cloud\.189\.cn\/t\/[A-Za-z0-9_-]+/gi,
      /https?:\/\/www\.cloud.189\.cn\/t\/[A-Za-z0-9_-]+/gi,
    ],
    icon: '🔷',
    color: 'bg-blue-600',
  },
  {
    platform: CloudDrivePlatform.Pan115,
    patterns: [
      /https?:\/\/115\.com\/s\/[A-Za-z0-9_-]+/gi,
      /https?:\/\/115\.com\/file\/[A-Za-z0-9_-]+/gi,
    ],
    icon: '🟢',
    color: 'bg-green-500',
  },
  {
    platform: CloudDrivePlatform.Pan123,
    patterns: [
      /https?:\/\/www\.123865\.com\/s\/[A-Za-z0-9_-]+/gi,
      /https?:\/\/123865\.com\/s\/[A-Za-z0-9_-]+/gi,
      /https?:\/\/www\.123pan\.com\/s\/[A-Za-z0-9_-]+/gi,
      /https?:\/\/123pan\.com\/s\/[A-Za-z0-9_-]+/gi,
    ],
    icon: '🟣',
    color: 'bg-purple-500',
  },
  {
    platform: CloudDrivePlatform.OneDrive,
    patterns: [
      /https?:\/\/1drv\.ms\/[A-Za-z0-9_-]+/gi,
      /https?:\/\/onedrive\.live\.com\/\?authkey=[A-Za-z0-9_-]+&cid=[A-Za-z0-9_-]+&id=[A-Za-z0-9_-]+/gi,
    ],
    icon: '🔵',
    color: 'bg-sky-500',
  },
  {
    platform: CloudDrivePlatform.GoogleDrive,
    patterns: [
      /https?:\/\/drive\.google\.com\/(?:file\/d\/|open\?id=)[A-Za-z0-9_-]+/gi,
    ],
    icon: '🟡',
    color: 'bg-amber-400',
  },
  {
    platform: CloudDrivePlatform.Dropbox,
    patterns: [
      /https?:\/\/www\.dropbox\.com\/[a-z]+\/[A-Za-z0-9_-]+/gi,
    ],
    icon: '🔵',
    color: 'bg-blue-400',
  },
  {
    platform: CloudDrivePlatform.MEGA,
    patterns: [
      /https?:\/\/mega\.nz\/(?:file\/|folder\/)[A-Za-z0-9_-]+/gi,
    ],
    icon: '🔴',
    color: 'bg-red-600',
  },
];

/**
 * 提取码正则表达式
 */
const EXTRACTION_CODE_PATTERNS = [
  /(?:提取码|密码|口令|提取)[:：]\s*([A-Za-z0-9]+)/gi,
  /(?:code|pwd|password)[:：]\s*([A-Za-z0-9]+)/gi,
  /提取码[:：]?([A-Za-z0-9]+)/gi,
  /密码[:：]?([A-Za-z0-9]+)/gi,
];

/**
 * 检查链接是否是云盘链接
 */
export function isCloudDriveLink(url: string): boolean {
  for (const config of CLOUD_DRIVE_PATTERNS) {
    for (const pattern of config.patterns) {
      if (pattern.test(url)) {
        return true;
      }
    }
  }
  return false;
}

/**
 * 识别云盘平台
 */
export function identifyCloudDrivePlatform(url: string): CloudDrivePlatform | null {
  for (const config of CLOUD_DRIVE_PATTERNS) {
    for (const pattern of config.patterns) {
      if (pattern.test(url)) {
        return config.platform;
      }
    }
  }
  return null;
}

/**
 * 获取云盘平台配置
 */
export function getCloudDriveConfig(platform: CloudDrivePlatform) {
  return CLOUD_DRIVE_PATTERNS.find(c => c.platform === platform);
}

/**
 * 提取码提取
 */
export function extractCode(text: string, linkUrl: string): string | undefined {
  // 查找链接附近的提取码（链接前后50个字符内）
  const linkIndex = text.indexOf(linkUrl);
  if (linkIndex === -1) return undefined;

  const start = Math.max(0, linkIndex - 50);
  const end = Math.min(text.length, linkIndex + linkUrl.length + 50);
  const surroundingText = text.substring(start, end);

  for (const pattern of EXTRACTION_CODE_PATTERNS) {
    const match = pattern.exec(surroundingText);
    if (match && match[1]) {
      return match[1];
    }
  }

  return undefined;
}

/**
 * 解析文本中的所有云盘链接
 */
export function parseCloudDriveLinks(text: string): CloudDriveLink[] {
  const links: CloudDriveLink[] = [];
  const uniqueUrls = new Set<string>();

  // 按平台匹配
  for (const config of CLOUD_DRIVE_PATTERNS) {
    for (const pattern of config.patterns) {
      let match;
      while ((match = pattern.exec(text)) !== null) {
        const url = match[0];
        
        // 避免重复
        if (uniqueUrls.has(url)) continue;
        uniqueUrls.add(url);

        const extractionCode = extractCode(text, url);
        
        links.push({
          url,
          platform: config.platform,
          extractionCode,
          originalText: match[0],
        });
      }
    }
  }

  return links;
}

/**
 * 将文本中的云盘链接替换为占位符
 */
export function replaceCloudDriveLinksWithPlaceholders(text: string, links: CloudDriveLink[]): string {
  let result = text;

  links.forEach((link, index) => {
    // 替换链接为占位符
    result = result.replace(link.url, `__CLOUD_DRIVE_LINK_${index}__`);
  });

  return result;
}
