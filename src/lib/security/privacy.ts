/**
 * 隐私保护工具函数
 * 用于防打扰功能：隐藏真实邮箱，生成随机假邮箱
 * 以及更多隐私设置选项
 */

// 隐私设置类型定义
export interface PrivacySettings {
  // 一键防打扰（总开关）
  privacyMode: boolean;
  // 隐藏邮箱（对其他人隐藏真实邮箱）
  hideEmail: boolean;
  // 隐藏在线状态
  hideOnlineStatus: boolean;
  // 隐藏最后登录时间
  hideLastSeen: boolean;
  // 隐藏个人简介
  hideBio: boolean;
  // 隐藏短视频账号
  hideVideoAccounts: boolean;
  // 允许私信（关闭后其他人无法发送私信）
  allowPrivateMessages: boolean;
  // 允许好友请求
  allowFriendRequests: boolean;
}

// 默认隐私设置（全部开启保护）
export const DEFAULT_PRIVACY_SETTINGS: PrivacySettings = {
  privacyMode: true,
  hideEmail: true,
  hideOnlineStatus: true,
  hideLastSeen: true,
  hideBio: false,
  hideVideoAccounts: false,
  allowPrivateMessages: true,
  allowFriendRequests: true,
};

// 统一的隐私保护域名
const PRIVACY_DOMAIN = 'privacy.forum';

// 随机字符集
const CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789';

/**
 * 基于用户ID生成稳定的假邮箱（同一用户每次生成相同的假邮箱）
 * 这样可以让其他用户识别同一人，但无法获取真实邮箱
 */
export function generateFakeEmail(userId: number): string {
  const hash = simpleHash(userId.toString());
  const username = `user_${hash.slice(0, 8)}`;
  return `${username}@${PRIVACY_DOMAIN}`;
}

/**
 * 简单哈希函数（用于生成稳定的假邮箱）
 */
function simpleHash(str: string): string {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16).padStart(8, '0');
}

/**
 * 根据隐私模式返回邮箱
 * @param realEmail 真实邮箱
 * @param userId 用户ID
 * @param privacyMode 是否开启隐私模式
 * @param isSelf 是否是查看自己的信息
 * @returns 显示的邮箱（可能是真实邮箱或假邮箱）
 */
export function getDisplayEmail(
  realEmail: string,
  userId: number,
  privacyMode: boolean,
  isSelf: boolean = false
): string {
  // 如果是查看自己的信息，始终显示真实邮箱
  if (isSelf) {
    return realEmail;
  }
  
  // 如果开启隐私模式，返回假邮箱
  if (privacyMode) {
    return generateFakeEmail(userId);
  }
  
  // 否则返回真实邮箱
  return realEmail;
}

/**
 * 检查请求是否来自软件端（向后兼容）
 * 软件端使用特殊标识来绕过隐私保护
 */
export function isSoftwareClient(request: Request): boolean {
  const userAgent = request.headers.get('user-agent') || '';
  const clientType = request.headers.get('x-client-type') || '';
  
  return (
    clientType === 'desktop-app' ||
    clientType === 'mobile-app' ||
    clientType === 'software' ||
    userAgent.includes('CreeperApp') ||
    userAgent.includes('CreeperClient') ||
    userAgent.includes('ForumApp') ||
    request.headers.get('x-software-version') !== null ||
    request.headers.get('x-app-version') !== null
  );
}

/**
 * 检测是否为爬虫请求
 */
export function isBotRequest(request: Request): boolean {
  const userAgent = request.headers.get('user-agent') || '';
  const uaLower = userAgent.toLowerCase();

  const botKeywords = [
    'bot', 'crawler', 'spider', 'scraper', 'curl', 'wget', 'python-requests',
    'httpclient', 'java/', 'go-http-client', 'node-fetch', 'axios', 'scrapy',
    'phantomjs', 'headless', 'selenium', 'puppeteer', 'playwright'
  ];

  if (!userAgent || userAgent.length < 10) {
    return true;
  }

  if (botKeywords.some(keyword => uaLower.includes(keyword))) {
    return true;
  }

  return false;
}

/**
 * 生成请求指纹（用于速率限制）
 */
export function getRequestFingerprint(request: Request): string {
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
             request.headers.get('x-real-ip') ||
             'unknown';
  const ua = request.headers.get('user-agent') || 'no-ua';
  const accept = request.headers.get('accept') || '';
  
  return `${ip}:${ua.substring(0, 50)}:${accept.substring(0, 20)}`;
}

/**
 * 根据隐私设置过滤用户数据
 * @param userData 用户数据
 * @param settings 隐私设置
 * @param isSelf 是否是查看自己的信息
 * @param isSoftwareClient 是否是软件端请求
 * @returns 过滤后的用户数据
 */
export function filterUserData(
  userData: Record<string, unknown>,
  settings: PrivacySettings,
  isSelf: boolean = false,
  isSoftwareClient: boolean = false
): Record<string, unknown> {
  // 如果是查看自己的信息或软件端请求，返回完整数据
  if (isSelf || isSoftwareClient) {
    return userData;
  }

  const filtered = { ...userData };

  // 隐私模式总开关
  if (settings.privacyMode) {
    // 隐藏邮箱
    if (settings.hideEmail && filtered.email) {
      filtered.email = generateFakeEmail(userData.id as number);
    }

    // 隐藏在线状态
    if (settings.hideOnlineStatus) {
      filtered.isOnline = false;
      filtered.onlineStatus = 'offline';
    }

    // 隐藏最后登录时间
    if (settings.hideLastSeen) {
      filtered.lastSeenAt = null;
      filtered.lastLoginAt = null;
    }

    // 隐藏个人简介
    if (settings.hideBio) {
      filtered.bio = '';
      filtered.signature = '';
    }

    // 隐藏短视频账号
    if (settings.hideVideoAccounts) {
      filtered.videoAccounts = [];
    }
  }

  return filtered;
}

/**
 * 从数据库读取用户隐私设置
 * 如果用户没有设置，返回默认设置
 */
export function parsePrivacySettings(privacyMode: boolean | null): PrivacySettings {
  return {
    ...DEFAULT_PRIVACY_SETTINGS,
    privacyMode: privacyMode !== false, // 默认为 true
    hideEmail: privacyMode !== false,
  };
}
