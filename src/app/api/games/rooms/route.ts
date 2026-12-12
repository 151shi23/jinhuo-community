/**
 * 联机房间 - POST /api/games/rooms
 * body: { action: 'create' }                    → 建房（返回房间码）
 * body: { action: 'rematch', roomCode }         → 再来一局（双方确认后重开、交换颜色）
 * 门禁：AEGIS game_host
 */
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { toRows } from '@/lib/db/rows';
import { ensureGamesTables } from '../../lib/ensure-tables';
import { authenticateUser } from '@/lib/security';
import { guardFeature } from '@/lib/aegis/punish';
import { generateRoomCode, isValidRoomCode, emptyBoardString } from '@/lib/games/gomoku';

async function pushEvent(db: Awaited<ReturnType<typeof getDb>>, roomId: number, type: string, actorId: number, payload: Record<string, unknown>) {
  const seqRows = toRows(await db.execute(`SELECT COALESCE(MAX(seq), 0) + 1 AS next FROM game_events WHERE room_id = ${roomId}`));
  const seq = Number(seqRows[0]?.next || 1);
  const safePayload = JSON.stringify(payload).replace(/'/g, "''");
  await db.execute(`
    INSERT INTO game_events (room_id, seq, type, actor_id, payload)
    VALUES (${roomId}, ${seq}, '${type.replace(/'/g, "''")}', ${actorId}, '${safePayload}')
  `);
  return seq;
}

export async function POST(request: NextRequest) {
  try {
    const db = await getDb();
    const auth = await authenticateUser(db, request.headers.get('authorization'));
    if (!auth.user) {
      return NextResponse.json({ error: '请先登录后再进行对战' }, { status: 401 });
    }
    const userId = auth.user.id;
    const username = String(auth.user.username || '玩家').replace(/'/g, "''").slice(0, 60);

    const denied = await guardFeature(userId, 'game_host');
    if (denied) return denied;

    await ensureGamesTables();

    let body: { action?: string; roomCode?: string } = {};
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: '请求格式错误' }, { status: 400 });
    }

    /* ---------- 建房 ---------- */
    if (body.action === 'create') {
      // 玩家若已有进行中的房间，直接返回该房间（防重复建房）
      const existing = toRows(
        await db.execute(`
          SELECT r.room_code, r.status FROM game_rooms r
          JOIN game_room_players p ON p.room_id = r.id
          WHERE p.user_id = ${userId} AND r.status IN ('waiting', 'playing')
          ORDER BY r.id DESC LIMIT 1
        `)
      );
      if (existing.length > 0) {
        return NextResponse.json({ success: true, data: { roomCode: existing[0].room_code, status: existing[0].status, resumed: true } });
      }

      let roomCode = '';
      for (let i = 0; i < 8; i++) {
        const candidate = generateRoomCode();
        const dup = toRows(await db.execute(`SELECT id FROM game_rooms WHERE room_code = '${candidate}' LIMIT 1`));
        if (dup.length === 0) {
          roomCode = candidate;
          break;
        }
      }
      if (!roomCode) {
        return NextResponse.json({ error: '房间码生成失败，请重试' }, { status: 500 });
      }

      const inserted = toRows(
        await db.execute(`
          INSERT INTO game_rooms (room_code, game_slug, host_user_id, status, board)
          VALUES ('${roomCode}', 'gomoku-official', ${userId}, 'waiting', '${emptyBoardString()}')
          RETURNING id
        `)
      );
      const roomId = Number(inserted[0].id);
      await db.execute(`
        INSERT INTO game_room_players (room_id, user_id, username, color)
        VALUES (${roomId}, ${userId}, '${username}', '')
      `);
      await pushEvent(db, roomId, 'create', userId, { roomCode });

      return NextResponse.json({ success: true, data: { roomCode, status: 'waiting', resumed: false } });
    }

    /* ---------- 再来一局 ---------- */
    if (body.action === 'rematch') {
      const code = String(body.roomCode || '').toUpperCase();
      if (!isValidRoomCode(code)) {
        return NextResponse.json({ error: '无效的房间码' }, { status: 400 });
      }
      const rooms = toRows(await db.execute(`SELECT id, status, host_user_id, round_no FROM game_rooms WHERE room_code = '${code}' LIMIT 1`));
      if (rooms.length === 0) {
        return NextResponse.json({ error: '房间不存在' }, { status: 404 });
      }
      const room = rooms[0];
      if (room.status !== 'finished') {
        return NextResponse.json({ error: '对局尚未结束，无法再来一局' }, { status: 400 });
      }
      const players = toRows(await db.execute(`SELECT user_id, color FROM game_room_players WHERE room_id = ${room.id}`));
      if (!players.some((p) => Number(p.user_id) === userId)) {
        return NextResponse.json({ error: '你不是该房间成员' }, { status: 403 });
      }

      const isHost = Number(room.host_user_id) === userId;
      // 幂等：重复点击不重复标记
      if ((isHost && room.rematch_host) || (!isHost && room.rematch_guest)) {
        return NextResponse.json({ success: true, data: { waiting: true } });
      }
      await db.execute(`UPDATE game_rooms SET rematch_host = rematch_host OR ${isHost}, rematch_guest = rematch_guest OR ${!isHost}, updated_at = NOW() WHERE id = ${room.id}`);
      await pushEvent(db, Number(room.id), 'rematch_request', userId, { by: isHost ? 'host' : 'guest' });

      // 双方都同意 → 重开（交换颜色、轮次重掷、保留 round_no+1）
      const fresh = toRows(await db.execute(`SELECT rematch_host, rematch_guest FROM game_rooms WHERE id = ${room.id} LIMIT 1`));
      if (fresh[0] && fresh[0].rematch_host && fresh[0].rematch_guest) {
        const black = players.find((p) => p.color === 'black');
        const white = players.find((p) => p.color === 'white');
        // 颜色互换：原黑 → 白，原白 → 黑
        if (black) await db.execute(`UPDATE game_room_players SET color = 'white' WHERE room_id = ${room.id} AND user_id = ${Number(black.user_id)}`);
        if (white) await db.execute(`UPDATE game_room_players SET color = 'black' WHERE room_id = ${room.id} AND user_id = ${Number(white.user_id)}`);
        await db.execute(`
          UPDATE game_rooms
          SET status = 'playing', board = '${emptyBoardString()}', winner_id = NULL, win_reason = '',
              rematch_host = FALSE, rematch_guest = FALSE, round_no = ${Number(room.round_no || 1) + 1},
              current_turn = (SELECT user_id FROM game_room_players WHERE room_id = ${room.id} AND color = 'black' LIMIT 1),
              turn_started_at = NOW(), updated_at = NOW()
          WHERE id = ${room.id}
        `);
        await pushEvent(db, Number(room.id), 'again', userId, { round: Number(room.round_no || 1) + 1 });
        return NextResponse.json({ success: true, data: { restarted: true } });
      }
      return NextResponse.json({ success: true, data: { waiting: true } });
    }

    return NextResponse.json({ error: '未知操作' }, { status: 400 });
  } catch (error) {
    console.error('[Games] 房间操作失败:', error);
    return NextResponse.json({ error: '房间操作失败，请稍后重试' }, { status: 500 });
  }
}
