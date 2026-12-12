/**
 * 用户公开主页 SEO metadata（server layout 承载，page 保持 client）
 */

import type { Metadata } from 'next';
import { getDb } from '@/lib/db';
import { toRows } from '@/lib/db/rows';
import { siteOrigin, SITE_NAME } from '@/lib/site';

export const dynamic = 'force-dynamic';

interface Props {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id: rawId } = await params;
  const id = parseInt(rawId, 10);
  const origin = siteOrigin();

  if (!Number.isFinite(id) || id <= 0) {
    return { title: '用户不存在', robots: { index: false, follow: false } };
  }

  try {
    const db = await getDb();
    const rows = toRows(
      await db.execute(`
        SELECT username, COALESCE(bio, '') AS bio, avatar FROM users WHERE id = ${id} LIMIT 1
      `)
    );
    const user = rows[0] as { username: string; bio: string; avatar?: string } | undefined;
    if (!user) {
      return { title: '用户不存在', robots: { index: false, follow: true } };
    }

    const name = user.username || `用户${id}`;
    const desc = user.bio
      ? `${user.bio.slice(0, 140)} —— ${name} 的方块社区主页`
      : `${name} 的方块社区主页，查看 TA 的帖子、动态与资料`;

    return {
      title: `${name} 的主页`,
      description: desc,
      alternates: { canonical: `${origin}/users/${id}` },
      openGraph: {
        title: `${name} | ${SITE_NAME}`,
        description: desc,
        url: `${origin}/users/${id}`,
        siteName: SITE_NAME,
        type: 'profile',
      },
    };
  } catch (e) {
    console.error('[users meta] 查询失败:', e);
    return { title: '用户主页', robots: { index: false, follow: true } };
  }
}

export default function UserLayout({ children }: { children: React.ReactNode }) {
  return children;
}
