/**
 * 落子 - POST /api/games/rooms/move
 * body: { roomCode, x, y }
 * 服务端权威校验：对局中 / 本人参战 / 轮到本人 / 坐标合法 / 格子未占用
 * 五连即胜 → 自动结算（胜+2 / 负+1 经验写 game_scores）
 * 门禁：AEGIS game_play（走子=游玩动作）
 */
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { toRows } from '@/lib/db/rows';
import { ensureGamesTables } from '../../../lib/ensure-tables';
import { authenticateUser } from '@/lib/security';
import { guardFeature } from '@/lib/aegis/punish';
import { isValidRoomCode, boardFromString, boardToString, isValidCoord, checkWin } from '@/lib/games/gomoku';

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
      return NextResponse.json({ error: '请先登录后再对战' }, { status: 401 });
    }
    const userId = auth.user.id;

    const denied = await guardFeature(userId, 'game_play');
    if (denied) return denied;

    await ensureGamesTables();

    let body: { roomCode?: string; x?: unknown; y?: unknown } = {};
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: '请求格式错误' }, { status: 400 });
    }
    const code = String(body.roomCode || '').trim().toUpperCase();
    if (!isValidRoomCode(code)) {
      return NextResponse.json({ error: '无效的房间码' }, { status: 400 });
    }
    const x = Number(body.x);
    const y = Number(body.y);
    if (!isValidCoord(x, y)) {
      return NextResponse.json({ error: '落子坐标越界（棋盘 15x15）' }, { status: 400 });
    }

    const rooms = toRows(await db.execute(`SELECT * FROM game_rooms WHERE room_code = '${code}' LIMIT 1`));
    if (rooms.length === 0) {
      return NextResponse.json({ error: '房间不存在或已解散' }, { status: 404 });
    }
    const room = rooms[0];

    if (room.status !== 'playing') {
      return NextResponse.json({ error: '对局未在进行中' }, { status: 400 });
    }

    const players = toRows(await db.execute(`SELECT user_id, color FROM game_room_players WHERE room_id = ${room.id}`));
    const me = players.find((p) => Number(p.user_id) === userId);
    if (!me) {
      return NextResponse.json({ error: '你不是该房间成员' }, { status: 403 });
    }
    // D5：偷走校验——未轮到本人 → 拒绝
    if (Number(room.current_turn) !== userId) {
      return NextResponse.json({ error: '还没轮到你落子，请等待对方', code: 'NOT_YOUR_TURN' }, { status: 403 });
    }

    const board = boardFromString(String(room.board || ''));
    if (board[y][x] !== 0) {
      return NextResponse.json({ error: '该位置已有棋子', code: 'OCCUPIED' }, { status: 400 });
    }

    const color = String(me.color || '');
    const colorNum = color === 'black' ? 1 : 2;
    board[y][x] = colorNum;
    await db.execute(`
      UPDATE game_rooms SET board = '${boardToString(board)}', last_move_at = NOW(), updated_at = NOW()
      WHERE id = ${room.id}
    `);
    await db.execute(`UPDATE game_room_players SET last_seen = NOW() WHERE room_id = ${room.id} AND user_id = ${userId}`);

    const won = checkWin(board, x, y, colorNum);
    if (won) {
      // 胜利：结算 + 事件
      const opponent = players.find((p) => Number(p.user_id) !== userId);
      const winnerId = userId;
      const loserId = opponent ? Number(opponent.user_id) : 0;
      await pushEvent(db, Number(room.id), 'move', userId, { x, y, color });
      await pushEvent(db, Number(room.id), 'win', userId, { x, y, color, reason: 'five' });
      await db.execute(`
        UPDATE game_rooms
        SET status = 'finished', winner_id = ${winnerId}, win_reason = 'five',
            current_turn = NULL, turn_started_at = NULL, updated_at = NOW()
        WHERE id = ${room.id}
      `);
      const gameRows = toRows(await db.execute(`SELECT id FROM games WHERE slug = 'gomoku-official' AND status = 'online' LIMIT 1`));
      if (gameRows.length > 0) {
        const gameId = Number(gameRows[0].id);
        const nameRows = toRows(await db.execute(`SELECT user_id, username FROM game_room_players WHERE room_id = ${room.id}`));
        for (const p of nameRows) {
          const uid = Number(p.user_id);
          const uname = String(p.username || '玩家').replace(/'/g, "''").slice(0, 100);
          const score = uid === winnerId ? 2 : 1; // 胜 +2 / 负 +1
          await db.execute(`
            INSERT INTO game_scores (game_id, user_id, username, score, duration_sec, play_token, certified, is_debug)
            VALUES (${gameId}, ${uid}, '${uname}', ${score}, 0, 'gomoku-room-${room.id}', true, false)
          `);
        }
      }
      return NextResponse.json({ success: true, data: { won: true, winReason: 'five' } });
    }

    // 未胜：轮转到对方
    const opponent = players.find((p) => Number(p.user_id) !== userId);
    if (!opponent) {
      return NextResponse.json({ error: '对手不在线信息异常' }, { status: 400 });
    }
    await db.execute(`
      UPDATE game_rooms SET current_turn = ${Number(opponent.user_id)}, turn_started_at = NOW(), updated_at = NOW()
      WHERE id = ${room.id}
    `);
    await pushEvent(db, Number(room.id), 'move', userId, { x, y, color });

    return NextResponse.json({ success: true, data: { won: false } });
  } catch (error) {
    console.error('[Games] 落子失败:', error);
    return NextResponse.json({ error: '落子失败，请稍后重试' }, { status: 500 });
  }
}
