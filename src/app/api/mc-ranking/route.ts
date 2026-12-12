export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';

const MC_API_BASE = 'https://mc-launcher.webapp.163.com';

// In-memory cache to avoid excessive external API calls
const cache = new Map<string, { data: unknown; timestamp: number }>();
const CACHE_TTL = 10 * 60 * 1000; // 10 minutes

// Valid ranking types
const VALID_TYPES = new Set([
  'pe_download',
  'pe_sell',
  'pc_download',
  'pc_like',
  'pe_hot',
]);

// Valid sub-types for filtering
const VALID_SUB_TYPES = new Set([
  'add_ons',
  'world',
  'resource_pack',
  'lobby',
  'skin',
  '',
]);

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type') || 'pe_download';
    const subType = searchParams.get('sub_type') || '';
    const start = parseInt(searchParams.get('start') || '0', 10);
    const span = Math.min(parseInt(searchParams.get('span') || '20', 10), 50);

    // Validate type
    if (!VALID_TYPES.has(type)) {
      return NextResponse.json(
        { error: '无效的榜单类型' },
        { status: 400 }
      );
    }

    // Validate sub_type
    if (!VALID_SUB_TYPES.has(subType)) {
      return NextResponse.json(
        { error: '无效的资源类型' },
        { status: 400 }
      );
    }

    // Determine endpoint and first_type based on ranking type
    const isHotRising = type === 'pe_hot';
    const isPC = type === 'pc_download' || type === 'pc_like';
    const firstType = isPC ? 3 : 2;

    const endpoint = isHotRising ? '/square/us_rank_list/' : '/square/rank_list/';
    const apiUrl = `${MC_API_BASE}${endpoint}?type=${type}&start=${start}&span=${span}&first_type=${firstType}`;

    // Check cache
    const cacheKey = `${type}_${subType}_${start}_${span}`;
    const cached = cache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      return NextResponse.json({ success: true, data: cached.data });
    }

    // Build request headers with optional cookie authentication
    const mcCookie = process.env.MC_API_COOKIE || '';
    const headers: Record<string, string> = {
      'Accept': 'application/json',
      'Referer': 'https://mcdev.webapp.163.com/',
      'Origin': 'https://mcdev.webapp.163.com',
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
    };
    if (mcCookie) {
      headers['Cookie'] = mcCookie;
    }

    // Fetch from NetEase API
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);

    try {
      const response = await fetch(apiUrl, {
        headers,
        signal: controller.signal,
      });

      clearTimeout(timeout);

      if (!response.ok) {
        console.error(`MC API returned ${response.status} for type=${type}`);
        return NextResponse.json(
          { success: false, error: '获取排行榜数据失败', items: [], total: 0, type, sub_type: subType },
          { status: 200 }
        );
      }

      const rawData = await response.json();

      // Handle "no_login" response
      if (rawData?.status === 'no_login' || rawData?.msg === '未登录') {
        return NextResponse.json({
          success: false,
          error: '网易MC API 需要登录认证。请在环境变量 MC_API_COOKIE 中配置有效的 Cookie。',
          items: [],
          total: 0,
          type,
          sub_type: subType,
          needAuth: true,
        });
      }

      // Extract items from response - handle multiple possible formats
      type RankingItem = {
        item_id: string;
        item_name: string;
        rank: number;
        rank_change: number;
        sub_type: string;
        [key: string]: unknown;
      };

      let items: RankingItem[] = [];

      if (rawData?.data?.data && Array.isArray(rawData.data.data)) {
        items = rawData.data.data;
      } else if (rawData?.data && Array.isArray(rawData.data)) {
        items = rawData.data;
      } else if (Array.isArray(rawData)) {
        items = rawData;
      }

      // Filter by sub_type if specified
      if (subType) {
        items = items.filter((item) => item.sub_type === subType);
      }

      // Re-rank after filtering
      items = items.map((item, index) => ({
        ...item,
        rank: index + 1,
      }));

      const result = {
        items: items.slice(0, span),
        total: items.length,
        type,
        sub_type: subType,
      };

      // Update cache
      cache.set(cacheKey, { data: result, timestamp: Date.now() });

      return NextResponse.json({ success: true, data: result });
    } catch (fetchError) {
      clearTimeout(timeout);
      if (fetchError instanceof DOMException && fetchError.name === 'AbortError') {
        return NextResponse.json(
          { success: false, error: '请求超时，请稍后重试', items: [], total: 0, type, sub_type: subType },
          { status: 200 }
        );
      }
      throw fetchError;
    }
  } catch (error) {
    console.error('MC Ranking API error:', error);
    return NextResponse.json(
      { success: false, error: '服务器内部错误', items: [], total: 0 },
      { status: 200 }
    );
  }
}
