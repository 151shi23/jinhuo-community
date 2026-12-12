import type { MetadataRoute } from 'next';
import { siteOrigin } from '@/lib/site';

export const dynamic = 'force-dynamic';

export default function robots(): MetadataRoute.Robots {
  const origin = siteOrigin();
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        // 后台/个人操作页不收录
        disallow: ['/admin', '/api', '/settings', '/profile', '/login', '/register', '/chat', '/my-punishments', '/aegis'],
      },
      {
        // 明确欢迎必应爬虫
        userAgent: ['Bingbot', 'bingbot', 'msnbot'],
        allow: '/',
        disallow: ['/admin', '/api', '/settings', '/profile', '/login', '/register', '/chat'],
      },
    ],
    sitemap: `${origin}/sitemap.xml`,
    host: origin,
  };
}
