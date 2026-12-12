/**
 * 加入房间 - POST /api/games/rooms/join
 * body: { roomCode }  → 凭房间码加入；第二人加入后自动开局（随机黑白）
 * 门禁：AEGIS game_host
 */
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { toRows } from '@/lib/db/rows';
import { ensureGamesTables } from '../../../lib/ensure-tables';
import { authenticateUser } from '@/lib/security';
import { guardFeature } from '@/lib/aegis/punish';
import { isValidRoomCode, emptyBoardString } from '@/lib/games/gomoku';

async function pushEvent(db: Awaited<ReturnType<typeof getDb>>, roomId: number, type: string, actorId: number, payload: Record<string, unknown>) {
  const seqRows = toRows(await db.execute(`SELECT COALESCE(MAX(seq), 0) + 1 AS next FROM game_events WHERE room_id = ${roomId}`));
  const seq = Number(seqRows[0]?.next || 1);
  const safePayload = JSON.stringify(payload).replace(/'/g, "''");
  await db.execute(`
    INSERT INTO game_events (room_id, seq, type, actor_id, payload)
    VALUES (${roomId}, ${seq}, '${type.replace(/'/g, "''")}', ${actorId}, '${safePayload}')
  `);
}

export async function POST(request: NextRequest) {
  try {
    const db = await getDb();
    const auth = await authenticateUser(db, request.headers.get('authorization'));
    if (!auth.user) {
      return NextResponse.json({ error: '请先登录后再加入对战' }, { status: 401 });
    }
    const userId = auth.user.id;
    const username = String(auth.user.username || '玩家').replace(/'/g, "''").slice(0, 60);

    const denied = await guardFeature(userId, 'game_host');
    if (denied) return denied;

    await ensureGamesTables();

    let body: { roomCode?: string } = {};
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: '请求格式错误' }, { status: 400 });
    }
    const code = String(body.roomCode || '').trim().toUpperCase();
    if (!isValidRoomCode(code)) {
      return NextResponse.json({ error: '房间码格式不正确（6 位大写字母/数字）' }, { status: 400 });
    }

    const rooms = toRows(await db.execute(`SELECT id, status, host_user_id FROM game_rooms WHERE room_code = '${code}' LIMIT 1`));
    if (rooms.length === 0) {
      return NextResponse.json({ error: '房间不存在或已解散' }, { status: 404 });
    }
    const room = rooms[0];

    // 已在房间内 → 幂等返回
    const already = toRows(await db.execute(`SELECT id FROM game_room_players WHERE room_id = ${room.id} AND user_id = ${userId} LIMIT 1`));
    if (already.length > 0) {
      return NextResponse.json({ success: true, data: { roomCode: code, status: room.status, resumed: true } });
    }

    if (room.status !== 'waiting') {
      return NextResponse.json({ error: '该房间已开局或已结束，无法加入' }, { status: 400 });
    }

    const players = toRows(await db.execute(`SELECT user_id FROM game_room_players WHERE room_id = ${room.id}`));
    if (players.length >= 2) {
      return NextResponse.json({ error: '房间已满员' }, { status: 400 });
    }

    await db.execute(`
      INSERT INTO game_room_players (room_id, user_id, username, color)
      VALUES (${room.id}, ${userId}, '${username}', '')
    `);
    await pushEvent(db, Number(room.id), 'join', userId, { username });

    // 第二人加入 → 自动开局：随机黑白
    if (players.length === 1) {
      const hostId = Number(room.host_user_id);
      const guestId = userId;
      const hostIsBlack = Math.random() < 0.5;
      const blackId = hostIsBlack ? hostId : guestId;
      const whiteId = hostIsBlack ? guestId : hostId;
      await db.execute(`UPDATE game_room_players SET color = 'black' WHERE room_id = ${room.id} AND user_id = ${blackId}`);
      await db.execute(`UPDATE game_room_players SET color = 'white' WHERE room_id = ${room.id} AND user_id = ${whiteId}`);
      await db.execute(`
        UPDATE game_rooms
        SET status = 'playing', board = '${emptyBoardString()}', current_turn = ${blackId},
            turn_started_at = NOW(), last_move_at = NULL, updated_at = NOW()
        WHERE id = ${room.id}
      `);
      await pushEvent(db, Number(room.id), 'start', userId, { black: blackId, white: whiteId });
    }

    return NextResponse.json({ success: true, data: { roomCode: code, status: players.length === 1 ? 'playing' : 'waiting', resumed: false } });
  } catch (error) {
    console.error('[Games] 加入房间失败:', error);
    return NextResponse.json({ error: '加入房间失败，请稍后重试' }, { status: 500 });
  }
}
