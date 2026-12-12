/**
 * 游戏榜单（三档）- GET /api/games/[slug]/leaderboard?period=daily|weekly|all&limit=50
 * - daily：今日 0 点起；weekly：本周一 0 点起；all：全部
 * - Top N（默认 50，上限 100）；排除调试会话（is_debug）
 * - certified 为「认证档」预留标记位（本期不实现认证逻辑，恒 false；结构先行，未来官方认证赛事成绩置 true）
 * - 仅返回 昵称/头像可用字段/分数/时长/时间标签，无 email 等敏感字段
 */
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { toRows } from '@/lib/db/rows';
import { ensureGamesTables } from '../../../lib/ensure-tables';
import { isValidGameSlug } from '@/lib/games/constants';

export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const { slug: rawSlug } = await params;
    const slug = (rawSlug || '').trim();
    if (!isValidGameSlug(slug)) {
      return NextResponse.json({ error: '无效的游戏地址' }, { status: 400 });
    }

    const { searchParams } = new URL(request.url);
    const periodRaw = String(searchParams.get('period') || 'all').toLowerCase();
    const period = ['daily', 'weekly', 'all'].includes(periodRaw) ? periodRaw : 'all';
    const limit = Math.min(Math.max(parseInt(String(searchParams.get('limit') || '50'), 10) || 50, 1), 100);

    const db = await getDb();
    await ensureGamesTables();

    const safeSlug = slug.replace(/'/g, "''");
    const games = toRows<{ id: number }>(
      await db.execute(`SELECT id FROM games WHERE slug = '${safeSlug}' AND status = 'online' LIMIT 1`)
    );
    if (games.length === 0) {
      return NextResponse.json({ error: '游戏不存在或未上架' }, { status: 404 });
    }
    const gameId = Number(games[0].id);

    const periodFilter =
      period === 'daily'
        ? `AND s.created_at >= date_trunc('day', NOW())`
        : period === 'weekly'
          ? `AND s.created_at >= date_trunc('week', NOW())`
          : '';

    // 认证档预留：certified 列已存在（本期恒 false）；三档同结构，前端可按 period 渲染
    const list = toRows(
      await db.execute(`
        SELECT s.username, s.score, s.duration_sec, s.certified,
               to_char(s.created_at AT TIME ZONE 'Asia/Shanghai', 'MM-DD HH24:MI') AS time_label
        FROM game_scores s
        WHERE s.game_id = ${gameId} AND s.is_debug = false ${periodFilter}
        ORDER BY s.score DESC, s.created_at ASC
        LIMIT ${limit}
      `)
    );

    return NextResponse.json({
      success: true,
      data: {
        period,
        limit,
        certifiedSupported: true, // 认证档结构已预留（本期不实现认证逻辑）
        list,
      },
    });
  } catch (error) {
    console.error('[Games] 三档榜单查询失败:', error);
    return NextResponse.json({ error: '榜单查询失败' }, { status: 500 });
  }
}
