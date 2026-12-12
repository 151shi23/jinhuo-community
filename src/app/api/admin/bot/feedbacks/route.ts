/**
 * 管理端 - 机器人代收反馈管理
 *
 * GET   /api/admin/bot/feedbacks?status=&limit=   列表 + 统计
 * PATCH /api/admin/bot/feedbacks                  { id, status } 更新处理状态
 * 鉴权：requireAdmin（ADMIN_EMAILS 白名单）
 */

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db';
import { toRows } from '@/lib/db/rows';
import { requireAdmin } from '@/lib/security';
import { ensureBotTables } from '@/lib/bot';

export const dynamic = 'force-dynamic';

const FEEDBACK_STATUSES = ['open', 'processing', 'resolved'];

export async function GET(request: NextRequest) {
  const result = await requireAdmin(getDb, request.headers.get('authorization'));
  if (result.error || !result.user) {
    return NextResponse.json({ error: result.error || '需要管理员权限' }, { status: 403 });
  }

  await ensureBotTables();
  const db = await getDb();

  const status = request.nextUrl.searchParams.get('status') || '';
  const limitRaw = parseInt(request.nextUrl.searchParams.get('limit') || '50', 10);
  const limit = Number.isFinite(limitRaw) && limitRaw >= 1 && limitRaw <= 100 ? limitRaw : 50;

  const where = FEEDBACK_STATUSES.includes(status) ? `WHERE f.status = '${status}'` : '';
  const list = toRows(
    await db.execute(`
      SELECT f.id, f.user_id, f.platform, f.platform_user_id, f.category, f.content, f.contact,
             f.status, f.created_at,
             COALESCE(u.username, '') AS username
      FROM bot_feedbacks f
      LEFT JOIN users u ON u.id = f.user_id
      ${where}
      ORDER BY f.created_at DESC
      LIMIT ${limit}
    `)
  );
  const statsRows = toRows(await db.execute(`SELECT status, COUNT(*)::int AS n FROM bot_feedbacks GROUP BY status`));
  const stats: Record<string, number> = { open: 0, processing: 0, resolved: 0 };
  for (const s of statsRows) stats[String(s.status)] = Number(s.n) || 0;

  return NextResponse.json({
    success: true,
    data: {
      total: list.length,
      stats,
      items: list.map((r) => ({
        id: Number(r.id),
        user_id: Number(r.user_id) || null,
        username: r.username || null,
        platform: r.platform,
        platform_user_id: r.platform_user_id,
        category: r.category,
        content: r.content,
        contact: r.contact || null,
        status: r.status,
        created_at: r.created_at,
      })),
    },
  });
}

export async function PATCH(request: NextRequest) {
  const result = await requireAdmin(getDb, request.headers.get('authorization'));
  if (result.error || !result.user) {
    return NextResponse.json({ error: result.error || '需要管理员权限' }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const id = parseInt(String(body?.id ?? ''), 10);
  const status = String(body?.status ?? '').trim().toLowerCase();
  if (!Number.isFinite(id) || id <= 0) {
    return NextResponse.json({ error: '无效的反馈 ID' }, { status: 400 });
  }
  if (!FEEDBACK_STATUSES.includes(status)) {
    return NextResponse.json({ error: 'status 必须是 open / processing / resolved' }, { status: 400 });
  }

  await ensureBotTables();
  const db = await getDb();
  const rows = toRows(
    await db.execute(`UPDATE bot_feedbacks SET status = '${status}' WHERE id = ${id} RETURNING id, user_id`)
  );
  if (!rows[0]) {
    return NextResponse.json({ error: '反馈不存在' }, { status: 404 });
  }

  // 已关联用户且状态更新为已处理：站内通知
  const userId = Number(rows[0].user_id) || 0;
  if (status === 'resolved' && userId > 0) {
    const { notifyUser } = await import('@/lib/bot');
    await notifyUser(db, userId, `你的反馈（编号 #${id}）已处理完成，感谢你对社区的支持！`);
  }

  return NextResponse.json({ success: true, data: { id, status } });
}
