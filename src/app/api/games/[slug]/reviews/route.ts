/**
 * 游戏平台 - 游戏评价
 * POST /api/games/[slug]/reviews  { content, rating }
 * 需登录 + AEGIS 评论限制 + 内容审核；每人每游戏一条（重复提交视为更新）
 */
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { toRows } from '@/lib/db/rows';
import { ensureGamesTables } from '../../../lib/ensure-tables';
import { authenticateUser, Validator } from '@/lib/security';
import { guardFeature } from '@/lib/aegis/punish';
import { checkCommentContent } from '../../../lib/aegis-middleware';

export async function POST(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  try {
    await ensureGamesTables();
    const db = await getDb();
    const { slug } = await params;
    const safeSlug = String(slug).slice(0, 80).replace(/'/g, "''");

    const auth = await authenticateUser(db, request.headers.get('authorization'));
    if (!auth.user) {
      return NextResponse.json({ error: '请先登录' }, { status: 401 });
    }
    const userId = auth.user.id;

    // AEGIS 评论处罚检查
    const denied = await guardFeature(userId, 'comment');
    if (denied) return denied;

    const body = await request.json().catch(() => ({}));
    const content = String(body.content || '').trim();
    const rating = parseInt(String(body.rating ?? 5), 10) || 5;

    if (!Validator.isNonEmptyString(content) || !Validator.isValidLength(content, 1, 500)) {
      return NextResponse.json({ error: '评价内容需为 1-500 字' }, { status: 400 });
    }
    const safeRating = Math.min(5, Math.max(1, rating));
    const safeContent = Validator.sanitizeString(content);

    // 游戏存在且已上架
    const rows = toRows(await db.execute(`
      SELECT id, status, name FROM games WHERE slug = '${safeSlug}' LIMIT 1
    `));
    const game = rows[0];
    if (!game) {
      return NextResponse.json({ error: '游戏不存在' }, { status: 404 });
    }
    if (game.status !== 'online') {
      return NextResponse.json({ error: '该游戏暂未上架，无法评价' }, { status: 403 });
    }
    const gameId = Number(game.id);

    // AEGIS 内容审核（severe/critical 直接拒绝）
    const detection = await checkCommentContent(safeContent, userId);
    if (!detection.passed) {
      return NextResponse.json({ error: detection.message }, { status: 403 });
    }

    // UPSERT：每人每游戏一条评价
    const existing = toRows(await db.execute(`
      SELECT id FROM game_reviews WHERE game_id = ${gameId} AND user_id = ${userId} LIMIT 1
    `));

    let reviewId: number;
    if (existing.length > 0) {
      reviewId = Number(existing[0].id);
      await db.execute(`
        UPDATE game_reviews
        SET content = ${Validator.sqlString(safeContent)}, rating = ${safeRating}, created_at = NOW()
        WHERE id = ${reviewId}
      `);
    } else {
      const inserted = await db.execute(`
        INSERT INTO game_reviews (game_id, user_id, content, rating)
        VALUES (${gameId}, ${userId}, ${Validator.sqlString(safeContent)}, ${safeRating})
        RETURNING id
      `);
      reviewId = Number(toRows(inserted)[0].id);
    }

    return NextResponse.json({ success: true, data: { id: reviewId, message: existing.length > 0 ? '评价已更新' : '评价成功' } });
  } catch (error) {
    console.error('[Games] 提交游戏评价失败:', error);
    return NextResponse.json({ error: '提交评价失败' }, { status: 500 });
  }
}
