/**
 * 广告点击上报 API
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

    const existing = await db.execute(
      `SELECT id FROM ad_stats WHERE ad_id = ${adId} AND stat_date = '${today}' LIMIT 1`
    );

    if (existing.rows.length > 0) {
      await db.execute(
        `UPDATE ad_stats SET clicks = clicks + 1 WHERE id = ${Validator.parsePositiveInt((existing.rows[0] as { id: number }).id, 0)}`
      );
    } else {
      await db.execute(
        `INSERT INTO ad_stats (ad_id, stat_date, impressions, clicks, created_at) VALUES (${adId}, '${today}', 0, 1, NOW())`
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[Ads] 点击上报失败:', error);
    return NextResponse.json({ error: '上报失败' }, { status: 500 });
  }
}
