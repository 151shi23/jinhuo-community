/**
 * 寂零快跑·多人竞速房间 - /api/games/[slug]/race
 * 竞速模式：玩家建房/凭码加入 → 比赛期间每 2s 上报当前里程 → 返回房间全体成员实时进度
 * 认证：Authorization Bearer（父页代游戏转发，凭证不出沙箱）
 * action：
 *   create  {username}                     → 建房（房主）
 *   join    {code, username}               → 凭码加入
 *   progress {code, meters}                → 心跳+里程上报，返回成员列表（含对手 max_meters）
 *   finish  {code, meters}                 → 标记本局完赛（结算里程锁定）
 *   leave   {code}                         → 退房
 * 自动清理：成员 last_seen > 75s 剔除；房间无成员关闭
 */
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { toRows } from '@/lib/db/rows';
import { ensureGamesTables } from '../../../lib/ensure-tables';
import { authenticateUser, Validator } from '@/lib/security';
import { isValidGameSlug } from '@/lib/games/constants';

async function loadGame(db: Awaited<ReturnType<typeof getDb>>, slug: string) {
  const safeSlug = slug.replace(/'/g, "''");
  const rows = toRows(
    await db.execute(`SELECT id FROM games WHERE slug = '${safeSlug}' AND status = 'online' LIMIT 1`)
  );
  return rows[0] || null;
}

/** 清理：踢掉 75s 未心跳的成员；关闭空房间 */
async function sweepStale(db: Awaited<ReturnType<typeof getDb>>, roomId: number) {
  await db.execute(`
    DELETE FROM game_race_members
    WHERE room_id = ${roomId} AND last_seen < NOW() - INTERVAL '75 seconds'
  `);
  const left = toRows(await db.execute(`SELECT id FROM game_race_members WHERE room_id = ${roomId}`));
  if (left.length === 0) {
    await db.execute(`UPDATE game_race_rooms SET status = 'closed' WHERE id = ${roomId}`);
  }
}

async function roomByCode(db: Awaited<ReturnType<typeof getDb>>, code: string) {
  const safeCode = Validator.sqlString(String(code).toUpperCase());
  const rows = toRows(
    await db.execute(`
      SELECT id, game_id, room_code, status, host_user_id FROM game_race_rooms
      WHERE room_code = ${safeCode} AND status IN ('open', 'racing') LIMIT 1
    `)
  );
  return rows[0] || null;
}

async function memberList(db: Awaited<ReturnType<typeof getDb>>, roomId: number) {
  const rows = toRows(
    await db.execute(`
      SELECT user_id, username, max_meters, finished FROM game_race_members
      WHERE room_id = ${roomId} ORDER BY max_meters DESC
    `)
  );
  return rows.map((r) => ({
    userId: Number(r.user_id),
    username: String(r.username || ''),
    maxMeters: Number(r.max_meters || 0),
    finished: r.finished === true,
  }));
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  try {
    const { slug: rawSlug } = await params;
    const slug = (rawSlug || '').trim();
    if (!isValidGameSlug(slug)) {
      return NextResponse.json({ error: '无效的游戏地址' }, { status: 400 });
    }
    const db = await getDb();
    await ensureGamesTables();
    const auth = await authenticateUser(db, request.headers.get('authorization'));
    if (!auth.user) {
      return NextResponse.json({ error: '请先登录后再使用竞速房间' }, { status: 401 });
    }
    const userId = Number(auth.user.id);
    const game = await loadGame(db, slug);
    if (!game) {
      return NextResponse.json({ error: '游戏不存在或未上架' }, { status: 404 });
    }
    const gameId = Number(game.id);

    const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
    const action = String(body.action || '');

    // ---- create ----
    if (action === 'create') {
      // 一人一房：先退出所有未关房间
      await db.execute(`
        DELETE FROM game_race_members WHERE user_id = ${userId}
      `);
      await db.execute(`
        UPDATE game_race_rooms SET status = 'closed'
        WHERE host_user_id = ${userId} AND status IN ('open', 'racing')
      `);
      // 生成 6 位房码（冲突重试 5 次）
      let code = '';
      for (let i = 0; i < 5; i++) {
        const cand = Array.from({ length: 6 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('');
        const dup = toRows(await db.execute(`SELECT id FROM game_race_rooms WHERE room_code = '${cand}'`));
        if (dup.length === 0) { code = cand; break; }
      }
      if (!code) return NextResponse.json({ error: '房码生成失败，请重试' }, { status: 500 });
      const ins = await db.execute(`
        INSERT INTO game_race_rooms (game_id, room_code, status, host_user_id)
        VALUES (${gameId}, '${code}', 'open', ${userId})
        RETURNING id
      `);
      const roomId = Number(toRows(ins)[0]?.id);
      const username = Validator.sanitizeString(String(body.username || `玩家${userId}`)).slice(0, 20);
      await db.execute(`
        INSERT INTO game_race_members (room_id, user_id, username, meters, max_meters, last_seen)
        VALUES (${roomId}, ${userId}, '${username.replace(/'/g, "''")}', 0, 0, NOW())
        ON CONFLICT (room_id, user_id) DO UPDATE SET username = '${username.replace(/'/g, "''")}', last_seen = NOW()
      `);
      const members = await memberList(db, roomId);
      return NextResponse.json({ success: true, data: { code, hostUserId: userId, members } });
    }

    // ---- join ----
    if (action === 'join') {
      const room = await roomByCode(db, String(body.code || ''));
      if (!room) return NextResponse.json({ error: '房间不存在或已关闭' }, { status: 404 });
      const roomId = Number(room.id);
      await db.execute(`DELETE FROM game_race_members WHERE user_id = ${userId}`);
      const username = Validator.sanitizeString(String(body.username || `玩家${userId}`)).slice(0, 20);
      await db.execute(`
        INSERT INTO game_race_members (room_id, user_id, username, meters, max_meters, last_seen)
        VALUES (${roomId}, ${userId}, '${username.replace(/'/g, "''")}', 0, 0, NOW())
        ON CONFLICT (room_id, user_id) DO UPDATE SET username = '${username.replace(/'/g, "''")}', meters = 0, max_meters = 0, finished = FALSE, last_seen = NOW()
      `);
      await db.execute(`UPDATE game_race_rooms SET status = 'racing' WHERE id = ${roomId} AND status = 'open'`);
      const members = await memberList(db, roomId);
      return NextResponse.json({ success: true, data: { code: room.room_code, hostUserId: Number(room.host_user_id), members } });
    }

    // ---- progress / finish / leave 需要 code 找房 ----
    const room = await roomByCode(db, String(body.code || ''));
    if (!room) return NextResponse.json({ error: '房间已关闭或不存在' }, { status: 404 });
    const roomId = Number(room.id);
    await sweepStale(db, roomId);

    if (action === 'progress') {
      const meters = parseInt(String(body.meters), 10);
      const safeMeters = Number.isFinite(meters) && meters >= 0 && meters <= 10_000_000 ? meters : 0;
      await db.execute(`
        UPDATE game_race_members
        SET meters = ${safeMeters},
            max_meters = GREATEST(max_meters, ${safeMeters}),
            last_seen = NOW()
        WHERE room_id = ${roomId} AND user_id = ${userId}
      `);
      const members = await memberList(db, roomId);
      return NextResponse.json({ success: true, data: { members } });
    }

    if (action === 'finish') {
      const meters = parseInt(String(body.meters), 10);
      const safeMeters = Number.isFinite(meters) && meters >= 0 && meters <= 10_000_000 ? meters : 0;
      await db.execute(`
        UPDATE game_race_members
        SET finished = TRUE, max_meters = GREATEST(max_meters, ${safeMeters}), last_seen = NOW()
        WHERE room_id = ${roomId} AND user_id = ${userId}
      `);
      const members = await memberList(db, roomId);
      return NextResponse.json({ success: true, data: { members } });
    }

    if (action === 'leave') {
      await db.execute(`DELETE FROM game_race_members WHERE room_id = ${roomId} AND user_id = ${userId}`);
      await sweepStale(db, roomId);
      return NextResponse.json({ success: true });
    }

    return NextResponse.json({ error: '未知操作' }, { status: 400 });
  } catch (error) {
    console.error('竞速房间操作失败:', error);
    return NextResponse.json({ error: '竞速房间操作失败' }, { status: 500 });
  }
}
