/**
 * 游戏工坊 - 单个作品管理
 * PUT    /api/workshop/games/[id]   { name?, description?, category?, coverUrl?, version?, action?: 'update'|'submit'|'unpublish' }
 *   - update：修改资料（仅 draft/rejected/pending）
 *   - submit：重新提交审核（draft/rejected → pending）
 *   - unpublish：下架（online → offline）
 * DELETE /api/workshop/games/[id]   删除作品（仅 draft/rejected/offline）
 */
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { toRows } from '@/lib/db/rows';
import { ensureGamesTables } from '../../../lib/ensure-tables';
import { authenticateUser, Validator } from '@/lib/security';
import { isGameCategory } from '@/lib/games/constants';

async function loadOwnedGame(db: Awaited<ReturnType<typeof getDb>>, gameId: number, userId: number) {
  const rows = toRows(await db.execute(`
    SELECT id, slug, name, status, developer_id FROM games WHERE id = ${gameId} LIMIT 1
  `));
  const game = rows[0];
  if (!game) return { error: '游戏不存在', status: 404 as const };
  if (Number(game.developer_id) !== userId) return { error: '无权操作该作品', status: 403 as const };
  return { game };
}

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await ensureGamesTables();
    const db = await getDb();
    const auth = await authenticateUser(db, request.headers.get('authorization'));
    if (!auth.user) {
      return NextResponse.json({ error: '请先登录' }, { status: 401 });
    }
    const userId = auth.user.id;
    const { id } = await params;
    const gameId = Validator.parsePositiveInt(id, 0);
    if (!gameId) {
      return NextResponse.json({ error: '无效的作品 ID' }, { status: 400 });
    }

    const owned = await loadOwnedGame(db, gameId, userId);
    if (owned.error) {
      return NextResponse.json({ error: owned.error }, { status: owned.status });
    }
    const game = owned.game!;
    const status = String(game.status);

    const body = await request.json().catch(() => ({}));
    const action = String(body.action || 'update');

    // 下架：online → offline
    if (action === 'unpublish') {
      if (status !== 'online') {
        return NextResponse.json({ error: '仅已上架的游戏可以下架' }, { status: 400 });
      }
      await db.execute(`
        UPDATE games SET status = 'offline', updated_at = NOW() WHERE id = ${gameId}
      `);
      return NextResponse.json({ success: true, data: { message: '已下架', status: 'offline' } });
    }

    // 修改资料：draft/rejected/pending/offline 允许（online 需先下架）
    if (!['draft', 'rejected', 'pending', 'offline'].includes(status)) {
      return NextResponse.json({ error: '已上架的游戏需先下架才能修改资料' }, { status: 400 });
    }

    const updates: string[] = [];
    if (body.name !== undefined) {
      const name = String(body.name).trim();
      if (!Validator.isNonEmptyString(name) || !Validator.isValidLength(name, 1, 60)) {
        return NextResponse.json({ error: '游戏名称需为 1-60 字' }, { status: 400 });
      }
      updates.push(`name = ${Validator.sqlString(name)}`);
    }
    if (body.description !== undefined) {
      const description = String(body.description).trim();
      if (description.length > 2000) {
        return NextResponse.json({ error: '游戏简介不能超过 2000 字' }, { status: 400 });
      }
      updates.push(`description = ${Validator.sqlString(Validator.sanitizeString(description))}`);
    }
    if (body.category !== undefined) {
      const category = String(body.category).trim();
      if (!isGameCategory(category)) {
        return NextResponse.json({ error: '无效的游戏分类' }, { status: 400 });
      }
      updates.push(`category = '${category}'`);
    }
    if (body.coverUrl !== undefined) {
      const coverUrl = String(body.coverUrl).trim();
      if (coverUrl && !/^https?:\/\//.test(coverUrl)) {
        return NextResponse.json({ error: '封面必须为有效的图片链接' }, { status: 400 });
      }
      updates.push(`cover_url = ${Validator.sqlString(coverUrl)}`);
    }
    if (body.version !== undefined) {
      updates.push(`version = ${Validator.sqlString(String(body.version).trim().slice(0, 20) || '1.0.0')}`);
    }

    // 重新提交审核
    let message = '资料已更新';
    let newStatus = status;
    if (action === 'submit') {
      if (status === 'pending') {
        return NextResponse.json({ error: '作品正在审核中，请耐心等待' }, { status: 400 });
      }
      updates.push(`status = 'pending'`, `review_note = ''`);
      message = '已重新提交审核';
      newStatus = 'pending';
    }

    if (updates.length > 0) {
      await db.execute(`
        UPDATE games SET ${updates.join(', ')}, updated_at = NOW() WHERE id = ${gameId}
      `);
    }

    return NextResponse.json({ success: true, data: { message, status: newStatus } });
  } catch (error) {
    console.error('[Workshop] 更新作品失败:', error);
    return NextResponse.json({ error: '更新作品失败' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await ensureGamesTables();
    const db = await getDb();
    const auth = await authenticateUser(db, request.headers.get('authorization'));
    if (!auth.user) {
      return NextResponse.json({ error: '请先登录' }, { status: 401 });
    }
    const { id } = await params;
    const gameId = Validator.parsePositiveInt(id, 0);
    if (!gameId) {
      return NextResponse.json({ error: '无效的作品 ID' }, { status: 400 });
    }

    const owned = await loadOwnedGame(db, gameId, auth.user.id);
    if (owned.error) {
      return NextResponse.json({ error: owned.error }, { status: owned.status });
    }
    const status = String(owned.game!.status);
    if (status === 'online') {
      return NextResponse.json({ error: '已上架的作品需先下架再删除' }, { status: 400 });
    }
    if (status === 'pending') {
      return NextResponse.json({ error: '审核中的作品不能删除，请等待审核结果' }, { status: 400 });
    }

    await db.execute(`
      DELETE FROM game_reviews WHERE game_id = ${gameId}
    `);
    await db.execute(`
      DELETE FROM games WHERE id = ${gameId}
    `);

    return NextResponse.json({ success: true, data: { message: '作品已删除' } });
  } catch (error) {
    console.error('[Workshop] 删除作品失败:', error);
    return NextResponse.json({ error: '删除作品失败' }, { status: 500 });
  }
}
