import type { MetadataRoute } from 'next';
import { siteOrigin } from '@/lib/site';
import { getDb } from '@/lib/db';
import { toRows } from '@/lib/db/rows';

export const dynamic = 'force-dynamic';
export const revalidate = 3600;

// 可公开收录的静态页面（排除 admin/api/settings 等私有与调试页）
const STATIC_PATHS: Array<{ path: string; priority: number; changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'] }> = [
  { path: '/home', priority: 1.0, changeFrequency: 'hourly' },
  { path: '/categories', priority: 0.9, changeFrequency: 'daily' },
  { path: '/search', priority: 0.7, changeFrequency: 'daily' },
  { path: '/leaderboard', priority: 0.8, changeFrequency: 'daily' },
  { path: '/rank', priority: 0.8, changeFrequency: 'daily' },
  { path: '/store', priority: 0.8, changeFrequency: 'daily' },
  { path: '/workshop', priority: 0.8, changeFrequency: 'daily' },
  { path: '/novels', priority: 0.7, changeFrequency: 'daily' },
  { path: '/tournaments', priority: 0.7, changeFrequency: 'weekly' },
  { path: '/news', priority: 0.7, changeFrequency: 'daily' },
  { path: '/announcements', priority: 0.7, changeFrequency: 'daily' },
  { path: '/guide', priority: 0.6, changeFrequency: 'weekly' },
  { path: '/minecraft', priority: 0.6, changeFrequency: 'weekly' },
  { path: '/activities', priority: 0.6, changeFrequency: 'weekly' },
  { path: '/fonts', priority: 0.6, changeFrequency: 'weekly' },
  { path: '/resources-doc', priority: 0.5, changeFrequency: 'monthly' },
  { path: '/video-accounts', priority: 0.4, changeFrequency: 'monthly' },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = siteOrigin();
  const now = new Date();

  const entries: MetadataRoute.Sitemap = [
    { url: `${origin}/home`, lastModified: now, changeFrequency: 'hourly', priority: 1.0 },
  ];

  for (const s of STATIC_PATHS) {
    entries.push({
      url: `${origin}${s.path}`,
      lastModified: now,
      changeFrequency: s.changeFrequency,
      priority: s.priority,
    });
  }

  try {
    const db = await getDb();

    // 已发布帖子（最多 2000 篇）
    const posts = toRows(
      await db.execute(`
        SELECT id, updated_at, created_at FROM posts
        WHERE status = 'approved'
        ORDER BY COALESCE(updated_at, created_at) DESC
        LIMIT 2000
      `)
    ) as Array<{ id: number; updated_at?: string; created_at?: string }>;
    for (const p of posts) {
      const lm = p.updated_at || p.created_at;
      const t = lm ? new Date(`${String(lm).replace(' ', 'T')}+08:00`) : now;
      entries.push({
        url: `${origin}/posts/${p.id}`,
        lastModified: Number.isNaN(t.getTime()) ? now : t,
        changeFrequency: 'daily',
        priority: 0.8,
      });
    }

    // 用户公开主页（最多 1000 人）
    const users = toRows(
      await db.execute(`SELECT id FROM users ORDER BY id ASC LIMIT 1000`)
    ) as Array<{ id: number }>;
    for (const u of users) {
      entries.push({
        url: `${origin}/users/${u.id}`,
        lastModified: now,
        changeFrequency: 'weekly',
        priority: 0.5,
      });
    }
  } catch (e) {
    console.error('[sitemap] DB 查询失败，仅返回静态路由:', e);
  }

  return entries;
}
