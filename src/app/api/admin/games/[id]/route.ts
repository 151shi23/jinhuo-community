/**
 * 管理端 - 游戏审核详情 / 通过 / 拒绝
 * GET   /api/admin/games/[id]   审核详情（含完整安检报告）
 * PATCH /api/admin/games/[id]   { action: 'approve' | 'reject', note? }
 * 鉴权：ADMIN_EMAILS 白名单
 */
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { toRows } from '@/lib/db/rows';
import { ensureGamesTables } from '../../../lib/ensure-tables';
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

    const rows = toRows(await db.execute(`
      SELECT id, slug, name, description, category, cover_url, game_type, file_key, file_size,
             scan_report, version, status, review_note, developer_id, developer_name,
             price_coins, play_count, like_count, created_at, updated_at, published_at
      FROM games WHERE id = ${gameId} LIMIT 1
    `));

    if (rows.length === 0) {
      return NextResponse.json({ error: '游戏不存在' }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: { game: rows[0] } });
  } catch (error) {
    console.error('[AdminGames] 审核详情查询失败:', error);
    return NextResponse.json({ error: '获取审核详情失败' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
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

    const rows = toRows(await db.execute(`
      SELECT id, name, slug, status, developer_id FROM games WHERE id = ${gameId} LIMIT 1
    `));
    const game = rows[0];
    if (!game) {
      return NextResponse.json({ error: '游戏不存在' }, { status: 404 });
    }

    const body = await request.json().catch(() => ({}));
    const action = String(body.action || '');
    const note = String(body.note || '').trim();
    const targetVersion = String(body.version || '').trim().slice(0, 20);

    // 定位待审版本（新游戏 = pending；老游戏新版本 = online 且存在 pending_review 版本）
    const pendingVersionRows = toRows<{ id: number; version: string; file_key: string; file_size: number; scan_report: unknown }>(
      await db.execute(`
        SELECT id, version, file_key, file_size, scan_report
        FROM game_versions
        WHERE game_id = ${gameId} AND status = 'pending_review'
          ${targetVersion ? `AND version = '${targetVersion.replace(/'/g, "''")}'` : ''}
        ORDER BY id DESC
        LIMIT 1
      `),
    );

    if (action === 'approve') {
      if (String(game.status) === 'pending') {
        // 新游戏首次上架
        await db.execute(`
          UPDATE games
          SET status = 'online', review_note = '', reviewed_by = ${auth.user.id},
              reviewed_at = NOW(), published_at = NOW(), updated_at = NOW()
          WHERE id = ${gameId}
        `);
        await db.execute(`
          UPDATE game_versions
          SET status = 'live', review_note = '', reviewed_by = ${auth.user.id}, reviewed_at = NOW()
          WHERE game_id = ${gameId} AND status = 'pending_review'
        `);
        // 通知作者
        await db.execute(`
          INSERT INTO notifications (user_id, type, content, is_read)
          VALUES (${Number(game.developer_id)}, 'game', '你的游戏「${String(game.name).replace(/'/g, "''")}」已通过审核并上架，快去游戏中心看看吧！', false)
        `);
        return NextResponse.json({ success: true, data: { message: '已通过并上架', status: 'online' } });
      }

      if (String(game.status) === 'online') {
        // 老游戏新版本：原子替换线上版本（旧 live 归档 → 新版本 live → 主表指针更新）
        const next = pendingVersionRows[0];
        if (!next) {
          return NextResponse.json({ error: '该游戏没有待审的新版本' }, { status: 400 });
        }
        await db.execute(`
          UPDATE game_versions SET status = 'archived'
          WHERE game_id = ${gameId} AND status = 'live'
        `);
        const promoted = toRows(
          await db.execute(`
            UPDATE game_versions
            SET status = 'live', review_note = '', reviewed_by = ${auth.user.id}, reviewed_at = NOW()
            WHERE id = ${Number(next.id)} AND status = 'pending_review'
            RETURNING version
          `),
        );
        if (promoted.length === 0) {
          return NextResponse.json({ error: '版本状态已变化，请刷新后重试' }, { status: 409 });
        }
        await db.execute(`
          UPDATE games
          SET file_key = '${String(next.file_key).replace(/'/g, "''")}',
              file_size = ${Number(next.file_size) || 0},
              version = '${String(next.version).replace(/'/g, "''")}',
              scan_report = ${next.scan_report ? `'${JSON.stringify(next.scan_report).replace(/'/g, "''")}'::jsonb` : 'NULL'},
              review_note = '', reviewed_by = ${auth.user.id}, reviewed_at = NOW(), updated_at = NOW()
          WHERE id = ${gameId}
        `);
        await db.execute(`
          INSERT INTO notifications (user_id, type, content, is_read)
          VALUES (${Number(game.developer_id)}, 'game', '你的游戏「${String(game.name).replace(/'/g, "''")}」新版本 ${String(next.version).replace(/'/g, "''")} 已通过审核并替换线上版本。', false)
        `);
        return NextResponse.json({
          success: true,
          data: { message: `新版本 ${next.version} 已替换线上版本`, status: 'online', version: next.version },
        });
      }

      return NextResponse.json({ error: '该作品不在待审核状态' }, { status: 400 });
    }

    if (action === 'reject') {
      if (!Validator.isNonEmptyString(note)) {
        return NextResponse.json({ error: '拒绝时必须填写理由' }, { status: 400 });
      }
      if (note.length > 500) {
        return NextResponse.json({ error: '拒绝理由不能超过 500 字' }, { status: 400 });
      }
      if (String(game.status) === 'online') {
        // 拒绝的是新版本：game_versions 记 rejected，线上版本不受影响
        const next = pendingVersionRows[0];
        if (!next) {
          return NextResponse.json({ error: '该游戏没有待审的新版本' }, { status: 400 });
        }
        await db.execute(`
          UPDATE game_versions
          SET status = 'rejected', review_note = ${Validator.sqlString(Validator.sanitizeString(note))},
              reviewed_by = ${auth.user.id}, reviewed_at = NOW()
          WHERE id = ${Number(next.id)}
        `);
        await db.execute(`
          INSERT INTO notifications (user_id, type, content, is_read)
          VALUES (${Number(game.developer_id)}, 'game', '你的游戏「${String(game.name).replace(/'/g, "''")}」新版本 ${String(next.version).replace(/'/g, "''")} 未通过人工审核：${Validator.sanitizeString(note)}。线上版本不受影响。', false)
        `);
        return NextResponse.json({ success: true, data: { message: '新版本已拒绝，线上版本不受影响', status: 'online' } });
      }

      await db.execute(`
        UPDATE games
        SET status = 'rejected', review_note = ${Validator.sqlString(Validator.sanitizeString(note))},
            reviewed_by = ${auth.user.id}, reviewed_at = NOW(), updated_at = NOW()
        WHERE id = ${gameId}
      `);
      await db.execute(`
        UPDATE game_versions
        SET status = 'rejected', review_note = ${Validator.sqlString(Validator.sanitizeString(note))},
            reviewed_by = ${auth.user.id}, reviewed_at = NOW()
        WHERE game_id = ${gameId} AND status = 'pending_review'
      `);
      await db.execute(`
        INSERT INTO notifications (user_id, type, content, is_read)
        VALUES (${Number(game.developer_id)}, 'game', '你的游戏「${String(game.name).replace(/'/g, "''")}」未通过审核：${Validator.sanitizeString(note)}。修改后可在工坊重新提交。', false)
      `);
      return NextResponse.json({ success: true, data: { message: '已拒绝', status: 'rejected' } });
    }

    return NextResponse.json({ error: '无效的操作类型' }, { status: 400 });
  } catch (error) {
    console.error('[AdminGames] 审核操作失败:', error);
    return NextResponse.json({ error: '审核操作失败' }, { status: 500 });
  }
}
