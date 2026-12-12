/**
 * 广告曝光上报 API
 * - ad_stats 按天聚合（统计报表）
 * - ad_impressions 展示明细（轮播算法依赖）
 */
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureAdsTables } from '@/lib/db-init-ads';
import { Validator } from '@/lib/security';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const adId = Validator.parsePositiveInt(body?.ad_id, 0);
    if (!adId) {
      return NextResponse.json({ error: '缺少 ad_id' }, { status: 400 });
    }

    await ensureAdsTables();
    const db = await getDb();
    const today = new Date().toISOString().split('T')[0];

    // 尝试更新今日记录，不存在则插入
    const existing = await db.execute(
      `SELECT id FROM ad_stats WHERE ad_id = ${adId} AND stat_date = '${today}' LIMIT 1`
    );

    if (existing.rows.length > 0) {
      await db.execute(
        `UPDATE ad_stats SET impressions = impressions + 1 WHERE id = ${Validator.parsePositiveInt((existing.rows[0] as { id: number }).id, 0)}`
      );
    } else {
      await db.execute(
        `INSERT INTO ad_stats (ad_id, stat_date, impressions, clicks, created_at) VALUES (${adId}, '${today}', 1, 0, NOW())`
      );
    }

    // 写入展示明细（轮播算法取"该广告位最近展示的广告"）
    const slotId = typeof body?.slot_id === 'string' && /^[a-zA-Z0-9_-]{1,50}$/.test(body.slot_id)
      ? Validator.sqlString(body.slot_id)
      : 'NULL';
    await db.execute(
      `INSERT INTO ad_impressions (ad_id, slot_id) VALUES (${adId}, ${slotId})`
    ).catch(() => {});

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[Ads] 曝光上报失败:', error);
    return NextResponse.json({ error: '上报失败' }, { status: 500 });
  }
}
