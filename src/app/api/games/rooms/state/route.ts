/**
 * 房间状态轮询 - GET /api/games/rooms/state?code=XXXXXX&since=0
 * - 返回房间快照 + 玩家 + since 之后的事件（增量轮询）
 * - 轮询即心跳（刷新本人 last_seen）
 * - D2：当前回合方 turn_started_at 超 60 秒无落子操作 → 服务端判负（对方胜）并自动结算经验
 * 门禁：AEGIS game_host
 */
export const dynamic = 'force-dynamic';

import { NextRequest, NextResponse } from 'next/server';
import { getDb } from 'coze-coding-dev-sdk';
import { toRows } from '@/lib/db/rows';
import { ensureGamesTables } from '../../../lib/ensure-tables';
import { authenticateUser } from '@/lib/security';
import { guardFeature } from '@/lib/aegis/punish';
import { isValidRoomCode } from '@/lib/games/gomoku';

export const TURN_TIMEOUT_SEC = 60;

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

/** 超时判负 + 经验结算（胜+2 / 负+1 写 game_scores） */
async function settleGame(db: Awaited<ReturnType<typeof getDb>>, room: Record<string, unknown>, winnerId: number, loserId: number, winReason: string, lastMove: Record<string, unknown> | null) {
  const roomId = Number(room.id);
  await pushEvent(db, roomId, winReason === 'timeout' ? 'timeout' : 'win', winnerId, lastMove ? { ...lastMove, winnerId } : { winnerId });
  await db.execute(`
    UPDATE game_rooms
    SET status = 'finished', winner_id = ${winnerId}, win_reason = '${winReason.replace(/'/g, "''")}',
        current_turn = NULL, turn_started_at = NULL, updated_at = NOW()
    WHERE id = ${roomId}
  `);

  const gameRows = toRows(await db.execute(`SELECT id FROM games WHERE slug = 'gomoku-official' AND status = 'online' LIMIT 1`));
  if (gameRows.length === 0) return;
  const gameId = Number(gameRows[0].id);
  const nameRows = toRows(await db.execute(`SELECT user_id, username FROM game_room_players WHERE room_id = ${roomId}`));
  for (const p of nameRows) {
    const uid = Number(p.user_id);
    const isWinner = uid === winnerId;
    const uname = String(p.username || '玩家').replace(/'/g, "''").slice(0, 100);
    const score = isWinner ? 2 : 1; // D3：胜 +2 / 负 +1 经验
    await db.execute(`
      INSERT INTO game_scores (game_id, user_id, username, score, duration_sec, play_token, certified, is_debug)
      VALUES (${gameId}, ${uid}, '${uname}', ${score}, 0, 'gomoku-room-${roomId}', true, false)
    `);
  }
}

export async function GET(request: NextRequest) {
  try {
    const db = await getDb();
    const auth = await authenticateUser(db, request.headers.get('authorization'));
    if (!auth.user) {
      return NextResponse.json({ error: '请先登录后再查看对战' }, { status: 401 });
    }
    const userId = auth.user.id;

    const denied = await guardFeature(userId, 'game_host');
    if (denied) return denied;

    await ensureGamesTables();

    const url = new URL(request.url);
    const code = (url.searchParams.get('code') || '').trim().toUpperCase();
    const since = Math.max(parseInt(url.searchParams.get('since') || '0', 10) || 0, 0);
    if (!isValidRoomCode(code)) {
      return NextResponse.json({ error: '无效的房间码' }, { status: 400 });
    }

    const rooms = toRows(await db.execute(`SELECT * FROM game_rooms WHERE room_code = '${code}' LIMIT 1`));
    if (rooms.length === 0) {
      return NextResponse.json({ error: '房间不存在或已解散' }, { status: 404 });
    }
    const room = rooms[0];

    // 心跳：刷新本人 last_seen
    await db.execute(`UPDATE game_room_players SET last_seen = NOW() WHERE room_id = ${room.id} AND user_id = ${userId}`);

    // D2：超时判负（当前回合方 60 秒无落子操作 → 服务端判负）
    // 依据 turn_started_at（每次落子/回合切换刷新），对方页面开着但不走子同样判负
    if (room.status === 'playing' && room.current_turn && room.turn_started_at) {
      const turnRows = toRows(await db.execute(`
        SELECT p.user_id, p.username,
               EXTRACT(EPOCH FROM (NOW() - r.turn_started_at)) AS idle_sec
        FROM game_room_players p
        CROSS JOIN (SELECT turn_started_at FROM game_rooms WHERE id = ${room.id}) r
        WHERE p.room_id = ${room.id} AND p.user_id = ${Number(room.current_turn)}
        LIMIT 1
      `));
      const turnPlayer = turnRows[0];
      if (turnPlayer && Number(turnPlayer.idle_sec || 0) >= TURN_TIMEOUT_SEC) {
        const playersAll = toRows(await db.execute(`SELECT user_id, color FROM game_room_players WHERE room_id = ${room.id}`));
        const loserId = Number(turnPlayer.user_id);
        const winner = playersAll.find((p) => Number(p.user_id) !== loserId);
        if (winner) {
          const lastMoveRow = toRows(await db.execute(`
            SELECT payload FROM game_events WHERE room_id = ${room.id} AND type = 'move' ORDER BY seq DESC LIMIT 1
          `));
          await settleGame(
            db,
            room,
            Number(winner.user_id),
            loserId,
            'timeout',
            lastMoveRow[0]?.payload ? (lastMoveRow[0].payload as Record<string, unknown>) : null
          );
        }
      }
    }

    // 重新读取（判负可能已发生）
    const fresh = toRows(await db.execute(`SELECT * FROM game_rooms WHERE id = ${room.id} LIMIT 1`));
    const r = fresh[0];
    const players = toRows(
      await db.execute(`
        SELECT user_id, username, color, EXTRACT(EPOCH FROM (NOW() - COALESCE(last_seen, joined_at)))::int AS idle_sec
        FROM game_room_players WHERE room_id = ${r.id} ORDER BY id ASC
      `)
    );
    const events = toRows(
      await db.execute(`
        SELECT seq, type, actor_id, payload, to_char(created_at AT TIME ZONE 'Asia/Shanghai', 'HH24:MI:SS') AS time_label
        FROM game_events WHERE room_id = ${r.id} AND seq > ${since} ORDER BY seq ASC LIMIT 60
      `)
    );
    const maxSeqRows = toRows(await db.execute(`SELECT COALESCE(MAX(seq), 0) AS max_seq FROM game_events WHERE room_id = ${r.id}`));

    return NextResponse.json({
      success: true,
      data: {
        room: {
          roomCode: r.room_code,
          status: r.status,
          board: r.board,
          currentTurn: r.current_turn ? Number(r.current_turn) : null,
          turnStartedAtSec: r.turn_started_at ? Math.floor(Date.now() / 1000) : null,
          winnerId: r.winner_id ? Number(r.winner_id) : null,
          winReason: String(r.win_reason || ''),
          roundNo: Number(r.round_no || 1),
        },
        players: players.map((p) => ({
          userId: Number(p.user_id),
          username: String(p.username || '玩家'),
          color: String(p.color || ''),
          idleSec: Number(p.idle_sec || 0),
        })),
        events: events.map((e) => ({
          seq: Number(e.seq),
          type: String(e.type),
          actorId: e.actor_id ? Number(e.actor_id) : null,
          payload: e.payload,
          time: String(e.time_label || ''),
        })),
        nowSeq: Number(maxSeqRows[0]?.max_seq || 0),
        me: { userId },
      },
    });
  } catch (error) {
    console.error('[Games] 房间状态查询失败:', error);
    return NextResponse.json({ error: '房间状态查询失败' }, { status: 500 });
  }
}
