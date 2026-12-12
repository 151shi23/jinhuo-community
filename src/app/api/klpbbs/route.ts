export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';

// ============ Types ============
interface KLPBBSPost {
  tid: string;
  title: string;
  link: string;
  description: string;
  author: string;
  category: string;
  pubDate: string;
}

interface KLPBBSDetail {
  tid: string;
  title: string;
  author: string;
  content: string;
  replies: number;
  views: number;
  pubDate: string;
  category: string;
}

// ============ Cache ============
const cache = new Map<string, { data: unknown; timestamp: number }>();
const CACHE_TTL = 10 * 60 * 1000; // 10 minutes

function getCached<T>(key: string): T | null {
  const entry = cache.get(key);
  if (entry && Date.now() - entry.timestamp < CACHE_TTL) {
    return entry.data as T;
  }
  return null;
}

function setCache(key: string, data: unknown): void {
  cache.set(key, { data, timestamp: Date.now() });
}

// ============ RSS Parser ============
function parseRSSItems(xmlText: string): KLPBBSPost[] {
  const items: KLPBBSPost[] = [];
  const itemRegex = /<item>([\s\S]*?)<\/item>/g;
  let match;
  while ((match = itemRegex.exec(xmlText)) !== null) {
    const itemXml = match[1];
    const titleMatch = itemXml.match(/<title><!\[CDATA\[(.*?)\]\]><\/title>/) || itemXml.match(/<title>(.*?)<\/title>/);
    const linkMatch = itemXml.match(/<link>(.*?)<\/link>/);
    const descMatch = itemXml.match(/<description><!\[CDATA\[(.*?)\]\]><\/description>/) || itemXml.match(/<description>(.*?)<\/description>/);
    const dateMatch = itemXml.match(/<pubDate>(.*?)<\/pubDate>/);
    const catMatch = itemXml.match(/<category><!\[CDATA\[(.*?)\]\]><\/category>/) || itemXml.match(/<category>(.*?)<\/category>/);
    const authorMatch = itemXml.match(/<author>(.*?)<\/author>/);

    if (titleMatch && linkMatch) {
      // Extract tid from link
      const tidMatch = (linkMatch[1] || '').match(/thread-(\d+)/);
      const tid = tidMatch ? tidMatch[1] : '';

      // Clean description
      let desc = descMatch?.[1] || '';
      desc = desc.replace(/<img[^>]*>/gi, '');
      desc = desc.replace(/\[img\][^\[]*\[\/img\]/gi, '');
      desc = desc.replace(/加载中\.\.\./g, '');
      desc = desc.replace(/<[^>]+>/g, '').trim();
      desc = desc.slice(0, 300);

      items.push({
        tid,
        title: titleMatch[1] || '',
        link: linkMatch[1] || '',
        description: desc,
        author: authorMatch?.[1] || '',
        category: catMatch?.[1] || '',
        pubDate: dateMatch?.[1] || '',
      });
    }
  }
  return items;
}

// ============ Search HTML Parser ============
function parseSearchResults(html: string): KLPBBSPost[] {
  const posts: KLPBBSPost[] = [];
  // Discuz search results are in tbody elements with id starting with "normalthread_"
  const threadRegex = /<tbody id="normalthread_(\d+)"[^>]*>([\s\S]*?)<\/tbody>/g;
  let match;
  while ((match = threadRegex.exec(html)) !== null) {
    const tid = match[1];
    const content = match[2];

    // Extract title and link
    const titleMatch = content.match(/<a[^>]*class="[^"]*xst[^"]*"[^>]*>(.*?)<\/a>/);
    const title = titleMatch ? titleMatch[1].replace(/<[^>]+>/g, '') : '';

    // Extract author
    const authorMatch = content.match(/<a[^>]*href="[^"]*space-uid-[^"]*"[^>]*>(.*?)<\/a>/);
    const author = authorMatch ? authorMatch[1] : '';

    // Extract category
    const catMatch = content.match(/<em>.*?<a[^>]*>(.*?)<\/a>/);
    const category = catMatch ? catMatch[1] : '';

    // Extract date
    const dateMatch = content.match(/<em>(\d{4}-\d{1,2}-\d{1,2}[^<]*)<\/em>/);
    const pubDate = dateMatch ? dateMatch[1] : '';

    if (tid && title) {
      posts.push({
        tid,
        title,
        link: `https://klpbbs.com/thread-${tid}-1-1.html`,
        description: '',
        author,
        category,
        pubDate,
      });
    }
  }

  // Fallback: try simpler parsing if no results found
  if (posts.length === 0) {
    const simpleRegex = /<a[^>]*href="(https:\/\/klpbbs\.com\/thread-(\d+)-[^"]*)"[^>]*class="[^"]*xst[^"]*"[^>]*>(.*?)<\/a>/g;
    let simpleMatch;
    while ((simpleMatch = simpleRegex.exec(html)) !== null) {
      posts.push({
        tid: simpleMatch[2],
        title: simpleMatch[3].replace(/<[^>]+>/g, ''),
        link: simpleMatch[1],
        description: '',
        author: '',
        category: '',
        pubDate: '',
      });
    }
  }

  return posts;
}

// ============ Post Detail Parser (Printable Version) ============
function parsePrintablePost(html: string, tid: string): KLPBBSDetail | null {
  // Extract title from "标题: XXX" pattern
  const titleMatch = html.match(/<b>标题:\s*<\/b>(.*?)(?:<|$)/m) ||
    html.match(/标题[：:]\s*(.*?)[\s<]/m);
  const title = titleMatch ? titleMatch[1].replace(/<[^>]+>/g, '').trim() : '';

  // Extract author from "作者: XXX" pattern
  const authorMatch = html.match(/<b>作者:\s*<\/b>(.*?)(?:&|<|$)/m) ||
    html.match(/作者[：:]\s*(.*?)[\s<&]/m);
  const author = authorMatch ? authorMatch[1].trim() : '';

  // Extract date from "时间: XXX" pattern
  const dateMatch = html.match(/<b>时间:\s*<\/b><span[^>]*>(.*?)<\/span>/m) ||
    html.match(/时间[：:]\s*(.*?)[\s<]/m);
  const pubDate = dateMatch ? dateMatch[1].trim() : '';

  // Extract main content - everything between first <hr> and second <hr>
  const hrPositions: number[] = [];
  let hrMatch;
  const hrRegex = /<hr[^>]*>/gi;
  while ((hrMatch = hrRegex.exec(html)) !== null) {
    hrPositions.push(hrMatch.index + hrMatch[0].length);
  }

  let content = '';
  if (hrPositions.length >= 2) {
    // Content is between first and second <hr>
    content = html.slice(hrPositions[0], hrPositions[1]);
  } else if (hrPositions.length === 1) {
    // Content is after first <hr> until end of body
    const bodyEnd = html.indexOf('</body>');
    content = html.slice(hrPositions[0], bodyEnd > 0 ? bodyEnd : undefined);
  }

  // Clean content - keep text and basic formatting
  content = content.replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '');
  content = content.replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '');
  content = content.replace(/<img[^>]*src="([^"]*)"[^>]*>/gi, '![]($1)');
  content = content.replace(/<br\s*\/?>/gi, '\n');
  content = content.replace(/<\/p>/gi, '\n');
  content = content.replace(/<\/div>/gi, '\n');
  content = content.replace(/<\/li>/gi, '\n');
  content = content.replace(/<[^>]+>/g, '');
  content = content.replace(/&nbsp;/g, ' ');
  content = content.replace(/&lt;/g, '<');
  content = content.replace(/&gt;/g, '>');
  content = content.replace(/&amp;/g, '&');
  content = content.replace(/\n{3,}/g, '\n\n');
  content = content.trim().slice(0, 8000);

  // Extract category from footer links
  const catMatch = html.match(/<a[^>]*href="[^"]*forum-\d+[^"]*"[^>]*>(.*?)<\/a>/);
  const category = catMatch ? catMatch[1].replace(/<[^>]+>/g, '').trim() : '';

  if (!title && !content) return null;

  return {
    tid,
    title,
    author,
    content,
    replies: 0,
    views: 0,
    pubDate,
    category,
  };
}

// ============ Main Handler ============
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get('action') || 'latest';

  try {
    // ---- Latest Posts (RSS) ----
    if (action === 'latest') {
      const section = searchParams.get('section') || 'all';
      const limit = Math.min(parseInt(searchParams.get('limit') || '20'), 30);

      const sectionFid: Record<string, string> = {
        news: '2',
        resources: '45',
        servers: '56',
        mods: '41',
      };

      const cacheKey = `klpbbs_latest_${section}`;
      const cached = getCached<KLPBBSPost[]>(cacheKey);
      if (cached) {
        return NextResponse.json({ success: true, posts: cached.slice(0, limit), source: 'cache' });
      }

      let rssUrl = 'https://klpbbs.com/forum.php?mod=rss';
      if (section !== 'all' && sectionFid[section]) {
        rssUrl += `&fid=${sectionFid[section]}`;
      }

      const res = await fetch(rssUrl, {
        headers: { 'User-Agent': 'JinHuoCommunity/1.0' },
      });
      if (!res.ok) {
        return NextResponse.json({ success: false, error: `RSS获取失败: ${res.status}` }, { status: 502 });
      }

      const text = await res.text();
      const posts = parseRSSItems(text);
      setCache(cacheKey, posts);

      return NextResponse.json({
        success: true,
        posts: posts.slice(0, limit),
        total: posts.length,
        source: '苦力怕论坛 (klpbbs.com)',
      });
    }

    // ---- Search Posts ----
    if (action === 'search') {
      const keyword = searchParams.get('keyword') || '';
      if (!keyword.trim()) {
        return NextResponse.json({ success: false, error: '搜索关键词不能为空' }, { status: 400 });
      }
      const limit = Math.min(parseInt(searchParams.get('limit') || '20'), 30);

      const cacheKey = `klpbbs_search_${keyword}`;
      const cached = getCached<KLPBBSPost[]>(cacheKey);
      if (cached) {
        return NextResponse.json({ success: true, posts: cached.slice(0, limit), source: 'cache' });
      }

      const searchUrl = `https://klpbbs.com/search.php?mod=search&searchsubmit=yes&keyword=${encodeURIComponent(keyword)}&srchtype=title&orderby=dateline`;
      const res = await fetch(searchUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml',
          'Accept-Language': 'zh-CN,zh;q=0.9',
        },
      });

      if (!res.ok) {
        // Fallback to RSS filtering
        const rssRes = await fetch('https://klpbbs.com/forum.php?mod=rss', {
          headers: { 'User-Agent': 'JinHuoCommunity/1.0' },
        });
        if (rssRes.ok) {
          const rssText = await rssRes.text();
          const allPosts = parseRSSItems(rssText);
          const kw = keyword.toLowerCase();
          const filtered = allPosts.filter(p =>
            p.title.toLowerCase().includes(kw) ||
            p.description.toLowerCase().includes(kw) ||
            p.category.toLowerCase().includes(kw)
          );
          return NextResponse.json({
            success: true,
            posts: filtered.slice(0, limit),
            total: filtered.length,
            source: '苦力怕论坛 RSS (fallback)',
          });
        }
        return NextResponse.json({ success: false, error: `搜索失败: ${res.status}` }, { status: 502 });
      }

      const html = await res.text();
      const posts = parseSearchResults(html);

      if (posts.length > 0) {
        setCache(cacheKey, posts);
      }

      // If HTML parsing returned nothing, fallback to RSS
      if (posts.length === 0) {
        const rssRes = await fetch('https://klpbbs.com/forum.php?mod=rss', {
          headers: { 'User-Agent': 'JinHuoCommunity/1.0' },
        });
        if (rssRes.ok) {
          const rssText = await rssRes.text();
          const allPosts = parseRSSItems(rssText);
          const kw = keyword.toLowerCase();
          const filtered = allPosts.filter(p =>
            p.title.toLowerCase().includes(kw) ||
            p.description.toLowerCase().includes(kw)
          );
          return NextResponse.json({
            success: true,
            posts: filtered.slice(0, limit),
            total: filtered.length,
            source: '苦力怕论坛 RSS (fallback)',
          });
        }
      }

      return NextResponse.json({
        success: true,
        posts: posts.slice(0, limit),
        total: posts.length,
        source: '苦力怕论坛 (klpbbs.com)',
      });
    }

    // ---- Post Detail (Printable Version) ----
    if (action === 'detail') {
      const tid = searchParams.get('tid') || '';
      if (!tid) {
        return NextResponse.json({ success: false, error: '帖子ID不能为空' }, { status: 400 });
      }

      const cacheKey = `klpbbs_detail_${tid}`;
      const cached = getCached<KLPBBSDetail>(cacheKey);
      if (cached) {
        return NextResponse.json({ success: true, post: cached, source: 'cache' });
      }

      const detailUrl = `https://klpbbs.com/forum.php?mod=viewthread&tid=${tid}&action=printable`;
      const res = await fetch(detailUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml',
          'Accept-Language': 'zh-CN,zh;q=0.9',
        },
      });

      if (!res.ok) {
        return NextResponse.json({ success: false, error: `帖子获取失败: ${res.status}` }, { status: 502 });
      }

      const html = await res.text();
      const post = parsePrintablePost(html, tid);

      if (!post) {
        return NextResponse.json({ success: false, error: '无法解析帖子内容' }, { status: 500 });
      }

      setCache(cacheKey, post);

      return NextResponse.json({
        success: true,
        post,
        source: '苦力怕论坛 (klpbbs.com)',
      });
    }

    return NextResponse.json({ success: false, error: '未知的操作类型' }, { status: 400 });
  } catch (error) {
    console.error('KLPBBS API error:', error);
    return NextResponse.json({ success: false, error: '服务器内部错误' }, { status: 500 });
  }
}
