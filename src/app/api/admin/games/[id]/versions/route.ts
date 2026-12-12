/**
 * 管理端 - 游戏版本管理 / 回滚
 * GET  /api/admin/games/[id]/versions   版本列表（含完整安检报告）
 * POST /api/admin/games/[id]/versions   { action: 'rollback', versionId }
 *   - 回滚 = 把历史 archived 版本重新置为 live 并原子替换 games 主表指针
 * 鉴权：requireAdmin（ADMIN_EMAILS 白名单）
 */
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { toRows } from '@/lib/db/rows';
import { ensureGamesTables } from '../../../../lib/ensure-tables';
import { requireAdmin, Validator } from '@/lib/security';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const db = await getDb();
  const auth = await requireAdmin(db, request.headers.get('authorization'));
  if (!auth.user) {
    return NextResponse.json({ error: auth.error || '无权限' }, { status: 401 });
  }

  try {
    await ensureGamesTables();
    const { id } = await params;
    const gameId = Validator.parsePositiveInt(id, 0);
    if (!gameId) {
      return NextResponse.json({ error: '无效的游戏 ID' }, { status: 400 });
    }

    const list = toRows(
      await db.execute(`
        SELECT id, version, file_size, scan_verdict, scan_report, status,
               review_note, reviewed_by, reviewed_at, uploaded_by, created_at
        FROM game_versions
        WHERE game_id = ${gameId}
        ORDER BY id DESC
        LIMIT 100
      `),
    );

    return NextResponse.json({ success: true, data: { list } });
  } catch (error) {
    console.error('[AdminGameVersions] 版本列表查询失败:', error);
    return NextResponse.json({ error: '获取版本列表失败' }, { status: 500 });
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const db = await getDb();
  const auth = await requireAdmin(db, request.headers.get('authorization'));
  if (!auth.user) {
    return NextResponse.json({ error: auth.error || '无权限' }, { status: 401 });
  }

  try {
    await ensureGamesTables();
    const { id } = await params;
    const gameId = Validator.parsePositiveInt(id, 0);
    if (!gameId) {
      return NextResponse.json({ error: '无效的游戏 ID' }, { status: 400 });
    }

    const body = await request.json().catch(() => ({}));
    const action = String(body.action || '');
    const versionId = Validator.parsePositiveInt(body.versionId, 0);

    if (action !== 'rollback') {
      return NextResponse.json({ error: '无效的操作类型' }, { status: 400 });
    }
    if (!versionId) {
      return NextResponse.json({ error: '缺少版本 ID' }, { status: 400 });
    }

    // 目标版本必须已归档（历史版本）且属于该游戏
    const targetRows = toRows<{ id: number; version: string; file_key: string; file_size: number; status: string; scan_report: unknown }>(
      await db.execute(`
        SELECT id, version, file_key, file_size, status, scan_report
        FROM game_versions
        WHERE id = ${versionId} AND game_id = ${gameId}
        LIMIT 1
      `),
    );
    const target = targetRows[0];
    if (!target) {
      return NextResponse.json({ error: '版本不存在' }, { status: 404 });
    }
    if (String(target.status) !== 'archived') {
      return NextResponse.json(
        { error: `只能回滚到历史归档版本（当前状态：${target.status}）` },
        { status: 400 },
      );
    }

    const gameRows = toRows<{ id: number; name: string; developer_id: number }>(
      await db.execute(`SELECT id, name, developer_id FROM games WHERE id = ${gameId} LIMIT 1`),
    );
    if (gameRows.length === 0) {
      return NextResponse.json({ error: '游戏不存在' }, { status: 404 });
    }

    // 原子替换：当前 live → archived，目标 archived → live，games 主表指针同步
    await db.execute(`
      UPDATE game_versions SET status = 'archived'
      WHERE game_id = ${gameId} AND status = 'live'
    `);
    const promoted = toRows(
      await db.execute(`
        UPDATE game_versions
        SET status = 'live', review_note = '', reviewed_by = ${auth.user.id}, reviewed_at = NOW()
        WHERE id = ${versionId} AND status = 'archived'
        RETURNING version
      `),
    );
    if (promoted.length === 0) {
      return NextResponse.json({ error: '回滚失败：目标版本状态已变化' }, { status: 409 });
    }
    await db.execute(`
      UPDATE games
      SET file_key = '${String(target.file_key).replace(/'/g, "''")}',
          file_size = ${Number(target.file_size) || 0},
          version = '${String(target.version).replace(/'/g, "''")}',
          scan_report = ${target.scan_report ? `'${JSON.stringify(target.scan_report).replace(/'/g, "''")}'::jsonb` : 'NULL'},
          status = 'online', updated_at = NOW()
      WHERE id = ${gameId}
    `);

    await db.execute(`
      INSERT INTO notifications (user_id, type, content, is_read)
      VALUES (${Number(gameRows[0].developer_id)}, 'game', '你的游戏「${String(gameRows[0].name).replace(/'/g, "''")}」已回滚到版本 ${String(target.version).replace(/'/g, "''")} 并重新生效。', false)
    `);

    return NextResponse.json({
      success: true,
      data: { message: `已回滚到版本 ${target.version}`, version: target.version },
    });
  } catch (error) {
    console.error('[AdminGameVersions] 回滚失败:', error);
    return NextResponse.json({ error: '版本回滚失败' }, { status: 500 });
  }
}
