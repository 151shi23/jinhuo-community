/**
 * 广告展示API
 * 根据推荐算法获取要展示的广告
 * 支持3套推荐算法：
 * 1. 轮播展示 (round_robin) - 按顺序轮流展示
 * 2. 随机展示 (random) - 随机选择广告
 * 3. 权重展示 (weighted) - 根据权重和点击率智能选择
 */

export const dynamic = 'force-dynamic';

import { getDb } from 'coze-coding-dev-sdk';
import { NextRequest, NextResponse } from 'next/server';
import { ensureAdsTables } from '@/lib/db-init-ads';
import { signAdMediaUrl } from '@/lib/ads/media';
import { Validator } from '@/lib/security';

// 推荐算法类型
type AlgorithmType = 'round_robin' | 'random' | 'weighted';

interface Ad {
  id: number;
  slot_id: string;
  name: string;
  description: string | null;
  type: string;
  media_url: string | null;
  media_key?: string | null;
  cta_text?: string | null;
  link_url: string | null;
  weight: number;
}

// 轮播算法：按顺序选择广告
async function roundRobinSelection(ads: Ad[], slotId: string): Promise<Ad | null> {
  if (ads.length === 0) return null;
  if (ads.length === 1) return ads[0];

  const db = await getDb();

  // 获取该广告位上次展示的广告索引
  const result = await db.execute(`
    SELECT ad_id
    FROM ad_impressions
    WHERE slot_id = ${Validator.sqlString(slotId)}
    ORDER BY shown_at DESC
    LIMIT 1
  `);

  let lastIndex = -1;
  if (result.rows.length > 0) {
    const lastAdId = (result.rows[0] as { ad_id: number }).ad_id;
    lastIndex = ads.findIndex(ad => ad.id === lastAdId);
  }

  // 选择下一个广告
  const nextIndex = (lastIndex + 1) % ads.length;
  return ads[nextIndex];
}

// 随机算法：随机选择广告
function randomSelection(ads: Ad[]): Ad | null {
  if (ads.length === 0) return null;
  const randomIndex = Math.floor(Math.random() * ads.length);
  return ads[randomIndex];
}

// 权重算法：根据权重和点击率智能选择
async function weightedSelection(ads: Ad[]): Promise<Ad | null> {
  if (ads.length === 0) return null;
  if (ads.length === 1) return ads[0];

  const db = await getDb();

  // 一次聚合查询所有广告的统计数据
  const adIds = ads.map(ad => parseInt(String(ad.id))).filter(n => !isNaN(n));
  if (adIds.length === 0) return randomSelection(ads);
  const statsResult = await db.execute(`
    SELECT
      ad_id,
      COALESCE(SUM(impressions), 0) as impressions,
      COALESCE(SUM(clicks), 0) as clicks
    FROM ad_stats
    WHERE ad_id IN (${adIds.join(',')})
    GROUP BY ad_id
  `);

  // 构建统计数据映射
  const statsMap = new Map<number, { impressions: number; clicks: number }>();
  for (const row of statsResult.rows) {
    const typedRow = row as { ad_id: number; impressions: string; clicks: string };
    statsMap.set(typedRow.ad_id, {
      impressions: parseInt(typedRow.impressions) || 0,
      clicks: parseInt(typedRow.clicks) || 0
    });
  }

  // 综合权重 = 基础权重 * (1 + 点击率系数)
  // 点击率系数：点击率越高，系数越低（避免某个广告垄断展示）
  const weightedAds: { ad: Ad; score: number }[] = ads.map(ad => {
    const stats = statsMap.get(ad.id) || { impressions: 0, clicks: 0 };
    const ctr = stats.impressions > 0 ? stats.clicks / stats.impressions : 0;

    // 权重算法：
    // 1. 基础权重
    // 2. 点击率修正：点击率适中时权重更高（避免冷启动问题和热门垄断）
    // 3. 展示次数修正：展示少的广告获得轻微加成
    const ctrFactor = ctr > 0 ? (1 - Math.min(ctr * 10, 0.5)) : 1.2; // 冷启动加成
    const impressionFactor = stats.impressions < 100 ? 1.1 : 1; // 低展示量加成

    const score = ad.weight * ctrFactor * impressionFactor;

    return { ad, score };
  });

  // 按权重随机选择
  const totalScore = weightedAds.reduce((sum, item) => sum + item.score, 0);
  if (totalScore <= 0) return randomSelection(ads);
  let random = Math.random() * totalScore;

  for (const item of weightedAds) {
    random -= item.score;
    if (random <= 0) {
      return item.ad;
    }
  }

  return ads[0];
}

// GET: 获取要展示的广告
export async function GET(request: NextRequest) {
  try {
    // 确保表存在
    await ensureAdsTables();

    const { searchParams } = new URL(request.url);
    const slotIdRaw = searchParams.get('slot_id');
    const algorithm = (searchParams.get('algorithm') as AlgorithmType) || 'weighted';
    const count = Math.min(Math.max(parseInt(searchParams.get('count') || '1') || 1, 1), 10);

    if (!slotIdRaw || !/^[a-zA-Z0-9_-]{1,50}$/.test(slotIdRaw)) {
      return NextResponse.json({
        success: false,
        error: '无效的广告位ID'
      }, { status: 400 });
    }
    const slotId = slotIdRaw;

    const db = await getDb();

    // 检查广告位是否启用
    const slotResult = await db.execute(
      `SELECT * FROM ad_slots WHERE id = ${Validator.sqlString(slotId)} AND is_active = true`
    );

    if (slotResult.rows.length === 0) {
      return NextResponse.json({
        success: true,
        ads: []
      });
    }

    // 获取该广告位所有有效的广告
    const now = new Date().toISOString();
    const nowSql = now.replace('T', ' ').split('.')[0];
    const adsResult = await db.execute(`
      SELECT * FROM ads
      WHERE slot_id = ${Validator.sqlString(slotId)}
        AND is_active = true
        AND (start_time IS NULL OR start_time <= '${nowSql}')
        AND (end_time IS NULL OR end_time >= '${nowSql}')
      ORDER BY weight DESC
    `);

    let availableAds = adsResult.rows as unknown as Ad[];

    if (availableAds.length === 0) {
      return NextResponse.json({
        success: true,
        ads: []
      });
    }

    // 根据算法选择广告
    let selectedAds: Ad[] = [];

    if (count === 1) {
      let selectedAd: Ad | null = null;

      switch (algorithm) {
        case 'round_robin':
          selectedAd = await roundRobinSelection(availableAds, slotId);
          break;
        case 'random':
          selectedAd = randomSelection(availableAds);
          break;
        case 'weighted':
        default:
          selectedAd = await weightedSelection(availableAds);
          break;
      }

      if (selectedAd) {
        selectedAds = [selectedAd];
      }
    } else {
      // 多个广告时，根据算法选择
      if (algorithm === 'random') {
        // 随机打乱并取前N个
        const shuffled = [...availableAds].sort(() => Math.random() - 0.5);
        selectedAds = shuffled.slice(0, count);
      } else {
        // 默认按权重排序取前N个
        selectedAds = availableAds.slice(0, count);
      }
    }

    // 处理媒体URL：统一签名逻辑（media_key 优先）
    const processedAds = await Promise.all(selectedAds.map(async (ad) => {
      const mediaUrl = await signAdMediaUrl(ad);
      return {
        id: ad.id,
        slot_id: ad.slot_id,
        name: ad.name,
        description: ad.description,
        type: ad.type,
        media_url: mediaUrl,
        cta_text: (ad as { cta_text?: string | null }).cta_text ?? null,
        link_url: ad.link_url,
        weight: ad.weight,
      };
    }));

    const slot = slotResult.rows[0] as { aspect_ratio?: string; max_ads?: number };

    return NextResponse.json({
      success: true,
      ads: processedAds,
      slot: {
        id: slotId,
        aspect_ratio: slot?.aspect_ratio || null,
        max_ads: slot?.max_ads || 1,
      },
      algorithm
    });

  } catch (error) {
    console.error('获取广告失败:', error);
    return NextResponse.json({
      success: false,
      error: '获取广告失败'
    }, { status: 500 });
  }
}
