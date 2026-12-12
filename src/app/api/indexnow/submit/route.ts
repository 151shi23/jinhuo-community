/**
 * IndexNow 主动推送（必应/Seznam/Yandex 共用协议）
 *
 * GET  /api/indexnow/submit  → 返回当前 key 与使用说明
 * POST /api/indexnow/submit  → 管理员推送 URL 给必应
 *   body: { "all": true, "origin"?: "https://..." }  全量（帖子+用户主页+静态页）
 *   body: { "urls": ["https://..."] }                指定 URL（1~10000 条）
 *
 * 主路径：POST 批量（keyLocation = /{key}.txt，Bing 严格要求 key 文件名 = key）
 * 降级路径：POST 被拒（403/422 等）时自动切 GET 逐条推送（无需 keyLocation）
 *
 * key 验证文件（二选一，内容均为 key）：public/{key}.txt 与 public/indexnow-key.txt
 */

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { toRows } from '@/lib/db/rows';
import { requireAdmin } from '@/lib/security';
import { siteOrigin } from '@/lib/site';
import { readFile } from 'fs/promises';
import path from 'path';

export const dynamic = 'force-dynamic';

const INDEXNOW_ENDPOINT = 'https://api.indexnow.org/indexnow';
const ALLOWED_HOST_SUFFIX = '.coze.site';

async function getIndexNowKey(): Promise<string | null> {
  try {
    const key = (await readFile(path.join(process.cwd(), 'public', 'indexnow-key.txt'), 'utf8')).trim();
    return key.length >= 8 ? key : null;
  } catch {
    return null;
  }
}

// origin 覆盖安全校验：仅允许本平台部署域名
function normalizeOrigin(raw?: string): string {
  const fallback = siteOrigin();
  if (!raw || typeof raw !== 'string') return fallback;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:') return fallback;
    if (!u.host.endsWith(ALLOWED_HOST_SUFFIX)) return fallback;
    return `${u.protocol}//${u.host}`;
  } catch {
    return fallback;
  }
}

// Bing Webmaster API（SubmitUrlBatch）：站长后台验证过站点即可用，绕开 IndexNow key 验证
// 配置方式：Bing Webmaster 后台 → Settings → API Access → 生成 API Key → 写入 env BING_WEBMASTER_API_KEY
async function submitViaWebmasterApi(urls: string[], siteUrl: string): Promise<{ ok: boolean; status: number; body: string }> {
  const apiKey = process.env.BING_WEBMASTER_API_KEY;
  if (!apiKey) return { ok: false, status: 0, body: 'BING_WEBMASTER_API_KEY 未配置' };
  try {
    const resp = await fetch(
      `https://ssl.bing.com/webmaster/api.svc/json/SubmitUrlBatch?apikey=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify({ siteUrl, urlList: urls }),
        signal: AbortSignal.timeout(20000),
      }
    );
    const body = (await resp.text()).slice(0, 300);
    // 成功响应 {"d":null}；失败含 ErrorCode/Message
    return { ok: resp.ok && !body.includes('ErrorCode'), status: resp.status, body };
  } catch (e) {
    return { ok: false, status: 0, body: `Webmaster API 异常: ${String(e).slice(0, 100)}` };
  }
}

export async function GET() {
  const key = await getIndexNowKey();
  if (!key) {
    return NextResponse.json({ success: false, error: 'INDEXNOW_KEY_MISSING', message: 'public/indexnow-key.txt 不存在' }, { status: 500 });
  }
  return NextResponse.json({
    success: true,
    data: {
      key,
      keyFileUrl: `${siteOrigin()}/${key}.txt`,
      usage: {
        pushAll: 'POST /api/indexnow/submit {"all":true,"origin":"https://正式域名"}（管理员）',
        pushUrls: 'POST /api/indexnow/submit {"urls":["https://..."]}（管理员）',
        bingWebmaster: 'https://www.bing.com/webmasters 添加站点并提交 sitemap.xml',
      },
    },
  });
}

export async function POST(request: NextRequest) {
  const db = await getDb();
  const auth = await requireAdmin(db, request.headers.get('authorization'));
  if (auth.error || !auth.user) {
    return NextResponse.json({ error: auth.error || '需要管理员权限' }, { status: 403 });
  }

  const key = await getIndexNowKey();
  if (!key) {
    return NextResponse.json({ success: false, error: 'INDEXNOW_KEY_MISSING' }, { status: 500 });
  }

  const body = await request.json().catch(() => ({}));
  const origin = normalizeOrigin(body?.origin);
  let urls: string[] = [];

  if (body?.all === true) {
    urls.push(`${origin}/home`);
    const staticPaths = ['/categories', '/search', '/leaderboard', '/rank', '/store', '/workshop', '/novels', '/tournaments', '/news', '/announcements', '/guide', '/minecraft', '/activities', '/fonts', '/resources-doc', '/video-accounts'];
    urls.push(...staticPaths.map((p: string) => `${origin}${p}`));
    const posts = toRows(
      await db.execute(`SELECT id FROM posts WHERE status = 'approved' ORDER BY id DESC LIMIT 10000`)
    ) as Array<{ id: number }>;
    urls.push(...posts.map((p: { id: number }) => `${origin}/posts/${p.id}`));
    const users = toRows(await db.execute(`SELECT id FROM users ORDER BY id ASC LIMIT 1000`)) as Array<{ id: number }>;
    urls.push(...users.map((u: { id: number }) => `${origin}/users/${u.id}`));
  } else {
    const raw: string[] = Array.isArray(body?.urls) ? body.urls.map(String) : [];
    urls = raw.filter((u) => u.startsWith('http')).slice(0, 10000);
    if (!urls.length) {
      return NextResponse.json({ error: '参数无效：需要 {"all":true} 或 {"urls":[...]}' }, { status: 400 });
    }
  }

  // 主路径：POST 批量提交
  try {
    const resp = await fetch(INDEXNOW_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host: new URL(origin).host, key, keyLocation: `${origin}/${key}.txt`, urlList: urls }),
      signal: AbortSignal.timeout(15000),
    });
    if (resp.ok || resp.status === 202) {
      return NextResponse.json({
        success: true,
        data: { method: 'POST', httpStatus: resp.status, submitted: urls.length, host: new URL(origin).host, key, note: '已受理，必应将异步抓取' },
      });
    }
    let diag = '';
    try { diag = (await resp.text()).slice(0, 200); } catch {}
    console.warn('[indexnow] POST 被拒 status=', resp.status, 'diag=', diag, '，尝试 Yandex 端点降级');
    // 降级 1：Yandex 专用端点（验证缓存独立于 api.indexnow.org，Bing 缓存期间仍可用）
    try {
      const yResp = await fetch('https://yandex.com/indexnow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json; charset=utf-8' },
        body: JSON.stringify({ host: new URL(origin).host, key, keyLocation: `${origin}/${key}.txt`, urlList: urls }),
        signal: AbortSignal.timeout(20000),
      });
      if (yResp.ok || yResp.status === 202) {
        return NextResponse.json({
          success: true,
          data: { method: 'Yandex-indexnow', httpStatus: yResp.status, submitted: urls.length, host: new URL(origin).host, key, note: 'api.indexnow.org 被拒（Bing 验证缓存冷却中），已走 Yandex 端点提交成功' },
        });
      }
      const yBody = await yResp.text().catch(() => '');
      console.warn('[indexnow] Yandex 降级被拒 status=', yResp.status, 'body=', yBody.slice(0, 200));
    } catch (e) {
      console.warn('[indexnow] Yandex 降级异常:', String(e).slice(0, 200));
    }
  } catch (e) {
    console.warn('[indexnow] POST 异常，自动降级 GET 推送:', e);
  }

  // 降级路径：GET 单条协议（GET /indexnow?url=..&key=..，不依赖 keyLocation）
  let ok = 0;
  let fail = 0;
  for (const u of urls) {
    try {
      const r = await fetch(`${INDEXNOW_ENDPOINT}?url=${encodeURIComponent(u)}&key=${key}`, { signal: AbortSignal.timeout(10000) });
      if (r.status === 200 || r.status === 202) ok++;
      else fail++;
    } catch {
      fail++;
    }
    await new Promise((res) => setTimeout(res, 200)); // 限频保护
  }
  // IndexNow 双路全失败 → Bing Webmaster API 自动兜底（已验证站点，无需 key 文件）
  if (ok === 0) {
    const wm = await submitViaWebmasterApi(urls, new URL(origin).href.replace(/\/$/, ''));
    if (wm.ok) {
      return NextResponse.json({
        success: true,
        data: { method: 'Webmaster-API', submitted: urls.length, host: new URL(origin).host, key, note: 'IndexNow 验证缓存未冷却，已自动改走 Bing Webmaster SubmitUrlBatch 提交', wmDetail: wm.body },
      });
    }
    return NextResponse.json({
      success: false,
      error: 'INDEXNOW_PUSH_FAILED',
      message: 'POST 与 GET 降级均失败（Bing 验证缓存冷却中，稍后自动恢复）；Webmaster API 兜底结果：' + wm.body,
    }, { status: 502 });
  }
  return NextResponse.json({
    success: true,
    data: {
      method: 'GET-fallback',
      submitted: ok,
      failed: fail,
      host: new URL(origin).host,
      key,
      note: 'POST 被拒已自动降级 GET 逐条推送；部署 public/{key}.txt 后 POST 批量将直接生效',
    },
  });
}
