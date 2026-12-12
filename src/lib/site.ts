/**
 * 站点基础信息工具——SEO 共用（robots.ts / sitemap.ts / metadata / IndexNow）
 * 运行时从环境变量读取对外域名，禁止硬编码。
 */

export function siteOrigin(): string {
  const env = process.env.COZE_PROJECT_DOMAIN_DEFAULT;
  if (env && env.startsWith('http')) return env.replace(/\/+$/, '');
  if (env) return `https://${env.replace(/\/+$/, '')}`;
  return 'https://localhost:5000';
}

export const SITE_NAME = '方块社区 - 烬火论坛';
export const SITE_DESCRIPTION =
  '烬火论坛方块社区，一个充满活力的在线讨论平台，支持帖子发布、频道功能、多级会员体系和实时群聊';
