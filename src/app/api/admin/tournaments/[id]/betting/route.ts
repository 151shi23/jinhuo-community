export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { ensureAllTables } from '@/app/api/lib/ensure-tables';
import { requireAdmin } from '@/lib/security';
import { Validator } from '@/lib/security';

/**
 * GET - 获取押注配置
 * PUT - 更新押注配置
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
      SELECT * FROM tournament_betting_config WHERE tournament_id = ${safeId}
    `);

    if (result.rows.length === 0) {
      // 创建默认配置
      await db.execute(`
        INSERT INTO tournament_betting_config (tournament_id, enabled)
        VALUES (${safeId}, FALSE)
        ON CONFLICT (tournament_id) DO NOTHING
      `);
      const newResult = await db.execute(`
        SELECT * FROM tournament_betting_config WHERE tournament_id = ${safeId}
      `);
      return NextResponse.json({ success: true, config: newResult.rows[0] });
    }

    return NextResponse.json({ success: true, config: result.rows[0] });
  } catch (error) {
    console.error('获取押注配置失败:', error);
    return NextResponse.json({ error: '获取押注配置失败' }, { status: 500 });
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
    const boolFields = ['enabled', 'allow_live_betting'];
    const intFields = ['min_bet', 'max_bet', 'lock_minutes_before', 'commission_rate', 'max_betters_per_match'];
    const strFields = ['odds_mode', 'currency_name'];

    for (const field of boolFields) {
      if (body[field] !== undefined) {
        updates.push(`${field} = ${body[field] ? 'TRUE' : 'FALSE'}`);
      }
    }
    for (const field of intFields) {
      if (body[field] !== undefined) {
        const val = Validator.parsePositiveInt(body[field]);
        updates.push(`${field} = ${val}`);
      }
    }
    for (const field of strFields) {
      if (body[field] !== undefined) {
        const val = Validator.sanitizeString(String(body[field]));
        updates.push(`${field} = '${val}'`);
      }
    }

    if (updates.length === 0) {
      return NextResponse.json({ error: '没有需要更新的字段' }, { status: 400 });
    }

    updates.push(`updated_at = NOW()`);

    // 检查配置是否存在
    const existing = await db.execute(
      `SELECT id FROM tournament_betting_config WHERE tournament_id = ${safeId}`
    );

    if (existing.rows.length === 0) {
      await db.execute(`
        INSERT INTO tournament_betting_config (tournament_id, enabled)
        VALUES (${safeId}, FALSE)
      `);
    }

    await db.execute(
      `UPDATE tournament_betting_config SET ${updates.join(', ')} WHERE tournament_id = ${safeId}`
    );

    // 同步更新赛事表的 betting_enabled
    const configResult = await db.execute(
      `SELECT enabled FROM tournament_betting_config WHERE tournament_id = ${safeId}`
    );
    const isEnabled = configResult.rows[0]?.enabled;
    await db.execute(
      `UPDATE tournaments SET betting_enabled = ${isEnabled ? 'TRUE' : 'FALSE'} WHERE id = ${safeId}`
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('更新押注配置失败:', error);
    return NextResponse.json({ error: '更新押注配置失败' }, { status: 500 });
  }
}
