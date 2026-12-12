export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';
import { requireAdmin } from '@/lib/security';
import { Validator } from '@/lib/security';

/**
 * GET - 获取单个赛事详情
 * PUT - 更新赛事
 * DELETE - 删除赛事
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
      SELECT t.*, g.display_name as game_name, g.icon as game_icon,
        (SELECT COUNT(*) FROM tournament_participants WHERE tournament_id = t.id) as participant_count,
        (SELECT COUNT(*) FROM tournament_matches WHERE tournament_id = t.id) as match_count
      FROM tournaments t
      LEFT JOIN tournament_games g ON t.game_id = g.id
      WHERE t.id = ${safeId}
    `);

    if (result.rows.length === 0) {
      return NextResponse.json({ error: '赛事不存在' }, { status: 404 });
    }

    // 获取押注配置
    const bettingConfig = await db.execute(`
      SELECT * FROM tournament_betting_config WHERE tournament_id = ${safeId}
    `);

    return NextResponse.json({
      success: true,
      tournament: result.rows[0],
      bettingConfig: bettingConfig.rows[0] || null,
    });
  } catch (error) {
    console.error('获取赛事详情失败:', error);
    return NextResponse.json({ error: '获取赛事详情失败' }, { status: 500 });
  }
}

export async function PUT(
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

    const updates: string[] = [];
    const allowedFields = [
      'title', 'description', 'game_id', 'format', 'status', 'max_participants',
      'min_participants', 'start_time', 'end_time', 'registration_deadline',
      'rules', 'prize_pool', 'cover_image', 'is_featured', 'betting_enabled',
      'auto_format', 'group_size', 'best_of', 'third_place_match'
    ];

    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        if (['title', 'description', 'rules', 'prize_pool', 'cover_image'].includes(field)) {
          const val = Validator.sanitizeString(String(body[field]));
          updates.push(`${field} = '${val}'`);
        } else if (['is_featured', 'betting_enabled', 'auto_format', 'third_place_match'].includes(field)) {
          updates.push(`${field} = ${body[field] ? 'TRUE' : 'FALSE'}`);
        } else if (['start_time', 'end_time', 'registration_deadline'].includes(field)) {
          updates.push(`${field} = ${body[field] ? `'${body[field]}'` : 'NULL'}`);
        } else if (['game_id', 'max_participants', 'min_participants', 'group_size', 'best_of'].includes(field)) {
          const val = Validator.parsePositiveInt(body[field]);
          updates.push(`${field} = ${val}`);
        } else {
          updates.push(`${field} = '${Validator.sanitizeString(String(body[field]))}'`);
        }
      }
    }

    if (updates.length === 0) {
      return NextResponse.json({ error: '没有需要更新的字段' }, { status: 400 });
    }

    updates.push(`updated_at = NOW()`);
    await db.execute(`UPDATE tournaments SET ${updates.join(', ')} WHERE id = ${safeId}`);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('更新赛事失败:', error);
    return NextResponse.json({ error: '更新赛事失败' }, { status: 500 });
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

    // 级联删除
    await db.execute(`DELETE FROM tournament_bets WHERE match_id IN (SELECT id FROM tournament_matches WHERE tournament_id = ${safeId})`);
    await db.execute(`DELETE FROM tournament_matches WHERE tournament_id = ${safeId}`);
    await db.execute(`DELETE FROM tournament_participants WHERE tournament_id = ${safeId}`);
    await db.execute(`DELETE FROM tournament_betting_config WHERE tournament_id = ${safeId}`);
    await db.execute(`DELETE FROM tournament_news WHERE tournament_id = ${safeId}`);
    await db.execute(`DELETE FROM tournaments WHERE id = ${safeId}`);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('删除赛事失败:', error);
    return NextResponse.json({ error: '删除赛事失败' }, { status: 500 });
  }
}
