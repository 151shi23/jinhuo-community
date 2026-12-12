import { CloudPlatformType } from '@/components/cloud-icons';

export interface ParsedCloudLink {
  platform: CloudPlatformType;
  originalText: string;
  url: string;
  extractionCode?: string;
  displayText: string;
}

// 云盘链接识别规则
const CLOUD_PLATFORMS: Array<{
  type: CloudPlatformType;
  patterns: RegExp[];
  name: string;
}> = [
  {
    type: 'niucow',
    patterns: [/niucow\.com/i, /cowtransfer\.com/i],
    name: '奶牛快传',
  },
  {
    type: 'aliyun',
    patterns: [/aliyundrive\.com/i, /aliyun\.com/i, /www\.aliyundrive\.com/i],
    name: '阿里云盘',
  },
  {
    type: 'qqflash',
    patterns: [/flash\.qq\.com/i, /share\.qq\.com/i, /pan\.qq\.com/i],
    name: 'QQ闪传',
  },
  {
    type: 'tencent',
    patterns: [/tencent\.com/i, /qq\.com/i, /weixin\.qq\.com/i, /cloud\.tencent\.com/i],
    name: '腾讯其他',
  },
  {
    type: 'ali',
    patterns: [/alipay\.com/i, /taobao\.com/i, /tmall\.com/i, /alibaba\.com/i],
    name: '阿里其他',
  },
  {
    type: 'bytedance',
    patterns: [/douyin\.com/i, /toutiao\.com/i, /feishu\.cn/i, /bytedance\.com/i],
    name: '字节跳动',
  },
  {
    type: 'github',
    patterns: [/github\.com/i, /raw\.githubusercontent\.com/i],
    name: 'GitHub',
  },
  {
    type: 'yun123',
    patterns: [/123pan\.com/i, /123pan\.cn/i, /www\.123pan\.com/i],
    name: '123云盘',
  },
  {
    type: 'quark',
    patterns: [/quark\.cn/i, /pan\.quark\.cn/i, /www\.quark\.cn/i],
    name: '夸克网盘',
  },
  {
    type: 'baidu',
    patterns: [/pan\.baidu\.com/i, /yun\.baidu\.com/i, /www\.pan\.baidu\.com/i],
    name: '百度网盘',
  },
  {
    type: 'lanzou',
    patterns: [/lanzou[a-z]*\.com/i, /lanzou[a-z]*\.net/i, /\.lz[a-z]*\./i],
    name: '蓝奏云',
  },
];

/**
 * 提取云盘链接和提取码
 * 支持格式：链接 提取码:xxxx 或 链接（提取码:xxxx）
 */
export function parseCloudLink(text: string): ParsedCloudLink | null {
  if (!text || typeof text !== 'string') {
    return null;
  }

  // 1. 尝试匹配 URL
  const urlPattern = /(https?:\/\/[^\s]+)/i;
  const urlMatch = text.match(urlPattern);

  if (!urlMatch) {
    return null;
  }

  const url = urlMatch[1];

  // 2. 识别云盘类型
  let platform: CloudPlatformType = 'other';
  for (const cloudPlatform of CLOUD_PLATFORMS) {
    for (const pattern of cloudPlatform.patterns) {
      if (pattern.test(url)) {
        platform = cloudPlatform.type;
        break;
      }
    }
    if (platform !== 'other') break;
  }

  // 3. 提取提取码（支持多种格式）
  // 格式1：链接 提取码:xxxx
  // 格式2：链接（提取码:xxxx）
  // 格式3：链接 提取码：xxxx（中文冒号）
  const codePattern1 = /提取码\s*[:：]\s*([a-zA-Z0-9]+)/i;
  const codeMatch = text.match(codePattern1);

  let extractionCode: string | undefined;
  let displayText = url;

  if (codeMatch) {
    extractionCode = codeMatch[1];
    // 移除提取码部分，只保留URL
    displayText = text.replace(codeMatch[0], '').trim() || url;
  }

  return {
    platform,
    originalText: text,
    url,
    extractionCode,
    displayText,
  };
}

/**
 * 批量解析文本中的云盘链接
 */
export function parseCloudLinksFromText(text: string): ParsedCloudLink[] {
  if (!text || typeof text !== 'string') {
    return [];
  }

  const results: ParsedCloudLink[] = [];

  // 按行分割文本
  const lines = text.split('\n');

  for (const line of lines) {
    const trimmedLine = line.trim();
    if (!trimmedLine) continue;

    const parsed = parseCloudLink(trimmedLine);
    if (parsed) {
      results.push(parsed);
    }
  }

  return results;
}

/**
 * 检查文本是否包含云盘链接
 */
export function hasCloudLink(text: string): boolean {
  const links = parseCloudLinksFromText(text);
  return links.length > 0;
}

/**
 * 格式化显示链接（提取码:xxxx）
 */
export function formatCloudLinkWithCode(
  url: string,
  extractionCode?: string
): string {
  if (extractionCode) {
    return `${url} 提取码:${extractionCode}`;
  }
  return url;
}
