/**
 * 游戏工坊 - 版本历史与安检报告（作者端）
 * GET /api/workshop/games/[id]/versions
 *   - 登录且为本作品作者
 *   - 返回该游戏全部版本记录（含完整安检报告 / 拒绝原因）
 */
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { toRows } from '@/lib/db/rows';
import { ensureGamesTables } from '../../../../lib/ensure-tables';
import { authenticateUser, Validator } from '@/lib/security';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const db = await getDb();
    const auth = await authenticateUser(db, request.headers.get('authorization'));
    if (!auth.user) {
      return NextResponse.json({ error: '请先登录' }, { status: 401 });
    }
    await ensureGamesTables();

    const { id } = await params;
    const gameId = Validator.parsePositiveInt(id, 0);
    if (!gameId) {
      return NextResponse.json({ error: '无效的游戏 ID' }, { status: 400 });
    }

    const gameRows = toRows<{ id: number; developer_id: number; name: string; status: string; version: string }>(
      await db.execute(`
        SELECT id, developer_id, name, status, version FROM games WHERE id = ${gameId} LIMIT 1
      `),
    );
    if (gameRows.length === 0) {
      return NextResponse.json({ error: '游戏不存在' }, { status: 404 });
    }
    if (Number(gameRows[0].developer_id) !== Number(auth.user.id)) {
      return NextResponse.json({ error: '只能查看自己的作品' }, { status: 403 });
    }

    const versions = toRows(
      await db.execute(`
        SELECT id, version, file_size, scan_verdict, scan_report, status,
               review_note, reviewed_by, reviewed_at, created_at
        FROM game_versions
        WHERE game_id = ${gameId}
        ORDER BY id DESC
        LIMIT 50
      `),
    );

    return NextResponse.json({
      success: true,
      data: {
        game: { id: gameRows[0].id, name: gameRows[0].name, status: gameRows[0].status, version: gameRows[0].version },
        list: versions,
      },
    });
  } catch (error) {
    console.error('[WorkshopVersions] 版本查询失败:', error);
    return NextResponse.json({ error: '获取版本历史失败' }, { status: 500 });
  }
}
