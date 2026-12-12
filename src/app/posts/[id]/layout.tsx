/**
 * 帖子详情页 SEO metadata（server layout 承载，page 保持 client）
 * 给搜索引擎（必应等）真实的标题/摘要/OG 卡片；未发布或不存在的内容 noindex。
 */

import type { Metadata } from 'next';
import { getDb } from '@/lib/db';
import { toRows } from '@/lib/db/rows';
import { siteOrigin, SITE_NAME } from '@/lib/site';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ id: string }>;
}

function stripHtml(s: string): string {
  return s.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id: rawId } = await params;
  const id = parseInt(rawId, 10);
  const origin = siteOrigin();

  if (!Number.isFinite(id) || id <= 0) {
    return { title: '帖子不存在', robots: { index: false, follow: false } };
  }

  try {
    const db = await getDb();
    const rows = toRows(
      await db.execute(`
        SELECT p.title, p.content, p.created_at, COALESCE(u.username, '佚名') AS author
        FROM posts p LEFT JOIN users u ON u.id = p.user_id
        WHERE p.id = ${id} AND p.status = 'approved' LIMIT 1
      `)
    );
    const post = rows[0] as { title: string; content: string; author: string } | undefined;
    if (!post) {
      return { title: '帖子不存在或待审核', robots: { index: false, follow: true } };
    }

    const summary = stripHtml(post.content).slice(0, 160);
    return {
      title: post.title,
      description: `${summary}${post.content.length > 160 ? '…' : ''} —— ${post.author}`,
      alternates: { canonical: `${origin}/posts/${id}` },
      openGraph: {
        title: post.title,
        description: summary,
        url: `${origin}/posts/${id}`,
        siteName: SITE_NAME,
        type: 'article',
      },
    };
  } catch (e) {
    console.error('[posts meta] 查询失败:', e);
    return { title: '帖子', robots: { index: false, follow: true } };
  }
}

export default function PostLayout({ children }: { children: React.ReactNode }) {
  return children;
}
