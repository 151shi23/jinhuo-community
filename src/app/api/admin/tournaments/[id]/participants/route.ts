export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';
import { requireAdmin } from '@/lib/security';
import { Validator } from '@/lib/security';

/**
 * GET - 获取赛事选手列表
 * POST - 添加选手
 * DELETE - 移除选手
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureAllTables();
    const db = await getDb();

    const auth = await requireAdmin(db, request.headers.get('authorization'));
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error || '未授权' }, { status: 401 });
    }

    const { id } = await params;
    if (!Validator.isPositiveInteger(id)) {
      return NextResponse.json({ error: '无效的赛事ID' }, { status: 400 });
    }
    const safeId = Validator.parsePositiveInt(id);

    const result = await db.execute(`
      SELECT tp.*, u.nickname, u.email, u.avatar_url
      FROM tournament_participants tp
      LEFT JOIN users u ON tp.user_id = u.id
      WHERE tp.tournament_id = ${safeId}
      ORDER BY tp.seed ASC NULLS LAST, tp.registered_at ASC
    `);

    return NextResponse.json({ success: true, participants: result.rows });
  } catch (error) {
    console.error('获取选手列表失败:', error);
    return NextResponse.json({ error: '获取选手列表失败' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureAllTables();
    const db = await getDb();

    const auth = await requireAdmin(db, request.headers.get('authorization'));
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error || '未授权' }, { status: 401 });
    }

    const { id } = await params;
    if (!Validator.isPositiveInteger(id)) {
      return NextResponse.json({ error: '无效的赛事ID' }, { status: 400 });
    }
    const safeId = Validator.parsePositiveInt(id);

    const body = await request.json();

    // 更新选手状态
    if (body.action === 'update_status') {
      const uid = body.user_id;
      const status = body.status;
      if (!Validator.isPositiveInteger(uid)) {
        return NextResponse.json({ error: '无效的用户ID' }, { status: 400 });
      }
      const validStatuses = ['pending', 'confirmed', 'active', 'eliminated', 'withdrawn'];
      if (!validStatuses.includes(status)) {
        return NextResponse.json({ error: '无效的状态' }, { status: 400 });
      }
      const safeUid = Validator.parsePositiveInt(uid);
      await db.execute(`
        UPDATE tournament_participants SET status = '${status}'
        WHERE tournament_id = ${safeId} AND user_id = ${safeUid}
      `);
      return NextResponse.json({ success: true });
    }

    // 支持批量添加
    const userIds: number[] = Array.isArray(body.user_ids) ? body.user_ids : [body.user_id];

    const added: number[] = [];
    const skipped: string[] = [];

    for (const uid of userIds) {
      if (!Validator.isPositiveInteger(uid)) {
        skipped.push(`无效ID: ${uid}`);
        continue;
      }
      const safeUid = Validator.parsePositiveInt(uid);

      // 检查用户是否存在
      const userCheck = await db.execute(`SELECT id FROM users WHERE id = ${safeUid}`);
      if (userCheck.rows.length === 0) {
        skipped.push(`用户不存在: ${safeUid}`);
        continue;
      }

      // 检查是否已报名
      const existCheck = await db.execute(
        `SELECT id FROM tournament_participants WHERE tournament_id = ${safeId} AND user_id = ${safeUid}`
      );
      if (existCheck.rows.length > 0) {
        skipped.push(`用户已报名: ${safeUid}`);
        continue;
      }

      // 获取当前最大种子号
      const maxSeed = await db.execute(
        `SELECT COALESCE(MAX(seed), 0) as max_seed FROM tournament_participants WHERE tournament_id = ${safeId}`
      );
      const nextSeed = (Number(maxSeed.rows[0]?.max_seed) || 0) + 1;

      await db.execute(`
        INSERT INTO tournament_participants (tournament_id, user_id, seed, team_name, game_account_id)
        VALUES (${safeId}, ${safeUid}, ${nextSeed},
          ${body.team_name ? `'${body.team_name.replace(/['";\\]/g, '')}'` : 'NULL'},
          ${body.game_account_id ? `'${body.game_account_id.replace(/['";\\]/g, '')}'` : 'NULL'})
      `);
      added.push(safeUid);
    }

    return NextResponse.json({ success: true, added, skipped });
  } catch (error) {
    console.error('添加选手失败:', error);
    return NextResponse.json({ error: '添加选手失败' }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await ensureAllTables();
    const db = await getDb();

    const auth = await requireAdmin(db, request.headers.get('authorization'));
    if (auth.error || !auth.user) {
      return NextResponse.json({ error: auth.error || '未授权' }, { status: 401 });
    }

    const { id } = await params;
    if (!Validator.isPositiveInteger(id)) {
      return NextResponse.json({ error: '无效的赛事ID' }, { status: 400 });
    }
    const safeId = Validator.parsePositiveInt(id);

    const body = await request.json();

    const userIds: number[] = Array.isArray(body.user_ids) ? body.user_ids : [body.user_id];

    for (const uid of userIds) {
      if (!Validator.isPositiveInteger(uid)) continue;
      const safeUid = Validator.parsePositiveInt(uid);
      await db.execute(
        `DELETE FROM tournament_participants WHERE tournament_id = ${safeId} AND user_id = ${safeUid}`
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('移除选手失败:', error);
    return NextResponse.json({ error: '移除选手失败' }, { status: 500 });
  }
}
