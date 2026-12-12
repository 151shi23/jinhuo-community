'use client';

/**
 * 官方内置联机对战：五子棋天梯（game_type=builtin 组件，非 iframe）
 * - 房间动线：建房（房间码复制分享）/ 凭码加入 → 双人就绪自动开局（随机黑白）
 * - 轮询驱动：1.5s GET state?since=（增量事件流），落子后立即拉取
 * - 断线恢复：localStorage 记住房间码，刷新自动回到对局
 * - 结算：胜+2 / 负+1 经验（服务端写 game_scores）；再来一局（双方确认，交换颜色）
 * 配色规范：底 #0f1117 / 面板 #181b22 / 棋盘 #23272f / 主色琥珀 #f59e0b / 文字 #e5e7eb
 */

import { useCallback, useEffect, useRef, useState } from 'react';

interface PlayerInfo {
  userId: number;
  username: string;
  color: string;
  idleSec: number;
}
interface RoomEvent {
  seq: number;
  type: string;
  actorId: number | null;
  payload: Record<string, unknown>;
  time: string;
}
interface RoomState {
  roomCode: string;
  status: string;
  board: string;
  currentTurn: number | null;
  winnerId: number | null;
  winReason: string;
  roundNo: number;
}
interface StateResponse {
  room: RoomState;
  players: PlayerInfo[];
  events: RoomEvent[];
  nowSeq: number;
  me: { userId: number };
}

const GOMOKU_SIZE = 15;
const TURN_TIMEOUT_SEC = 60;

const EVENT_LABELS: Record<string, string> = {
  create: '创建了房间',
  join: '加入了房间',
  start: '对局开始',
  move: '落子',
  win: '五连获胜',
  timeout: '超时判负',
  rematch_request: '请求再来一局',
  again: '再来一局开始',
};

export default function GomokuGame({ token, slug, onExit }: { token: string; slug: string; onExit: () => void }) {
  const [mode, setMode] = useState<'home' | 'room'>('home');
  const [joinCode, setJoinCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [actionErr, setActionErr] = useState('');
  const [state, setState] = useState<StateResponse | null>(null);
  const [lastMove, setLastMove] = useState<{ x: number; y: number } | null>(null);
  const [copied, setCopied] = useState(false);
  const [turnLeft, setTurnLeft] = useState(TURN_TIMEOUT_SEC);

  const sinceRef = useRef(0);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const turnTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const stateRef = useRef<StateResponse | null>(null);

  const roomCode = state?.room.roomCode || '';
  const meId = state?.me.userId || 0;
  /** 事件回调内从 localStorage 取当前用户 id（home 模式下 state 尚未加载，meId 为 0） */
  const readMyId = () => {
    try {
      return Number(JSON.parse(localStorage.getItem('user') || 'null')?.id || 0);
    } catch {
      return 0;
    }
  };
  const mePlayer = state?.players.find((p) => p.userId === meId);
  const myColor = mePlayer?.color || '';
  const myTurn = !!state && state.room.status === 'playing' && state.room.currentTurn === meId;
  const isHost = !!state && state.players.length > 0 && state.players[0].userId === meId;

  /** 拉取一次房间状态（增量 since） */
  const pollState = useCallback(
    async (code: string, reset = false) => {
      if (!code) return;
      try {
        const since = reset ? 0 : sinceRef.current;
        const res = await fetch(`/api/games/rooms/state?code=${code}&since=${since}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || !json?.success) {
          if (res.status === 404) {
            // 房间不存在 → 回主页
            localStorage.removeItem(`jinhuo_gomoku_room_${meId}`);
            stopPoll();
            setState(null);
            setMode('home');
          }
          return;
        }
        const data = json.data as StateResponse;
        sinceRef.current = data.nowSeq;
        stateRef.current = data;
        setState(data);
        // 最后一手（用于高亮）
        const moves = data.events.filter((e) => e.type === 'move');
        if (moves.length > 0) {
          const last = moves[moves.length - 1].payload as { x?: number; y?: number };
          if (typeof last.x === 'number' && typeof last.y === 'number') setLastMove({ x: last.x, y: last.y });
        } else if (reset) {
          setLastMove(null);
        }
        if (data.room.status !== 'playing') setTurnLeft(0);
        if (data.room.status === 'finished' || data.room.status === 'waiting') {
          localStorage.setItem(`jinhuo_gomoku_room_${data.me.userId}`, code);
        }
      } catch {
        // 网络抖动：下次轮询继续
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [token]
  );

  const stopPoll = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
    if (turnTimerRef.current) {
      clearInterval(turnTimerRef.current);
      turnTimerRef.current = null;
    }
  }, []);

  const startPoll = useCallback(
    (code: string) => {
      stopPoll();
      void pollState(code, true);
      pollRef.current = setInterval(() => void pollState(code), 1500);
      turnTimerRef.current = setInterval(() => {
        const s = stateRef.current;
        if (s && s.room.status === 'playing' && s.room.currentTurn) {
          setTurnLeft((prev) => (prev <= 1 ? TURN_TIMEOUT_SEC : prev - 1));
        }
      }, 1000);
    },
    [pollState, stopPoll]
  );

  /** 断线恢复：mount 时检查 localStorage 是否有进行中的房间 */
  useEffect(() => {
    let myId = 0;
    try {
      const user = JSON.parse(localStorage.getItem('user') || 'null');
      myId = Number(user?.id || 0);
    } catch {
      myId = 0;
    }
    const saved = myId ? localStorage.getItem(`jinhuo_gomoku_room_${myId}`) : null;
    if (saved) {
      setMode('room');
      startPoll(saved);
    }
    return stopPoll;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const createRoom = async () => {
    setBusy(true);
    setActionErr('');
    try {
      const res = await fetch('/api/games/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action: 'create' }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.data?.roomCode) {
        setActionErr(json.error || '创建房间失败');
        return;
      }
      const code = String(json.data.roomCode);
      localStorage.setItem(`jinhuo_gomoku_room_${readMyId() || 'x'}`, code);
      setMode('room');
      startPoll(code);
    } catch {
      setActionErr('网络异常，请稍后重试');
    } finally {
      setBusy(false);
    }
  };

  const joinRoom = async () => {
    const code = joinCode.trim().toUpperCase();
    if (code.length !== 6) {
      setActionErr('请输入 6 位房间码');
      return;
    }
    setBusy(true);
    setActionErr('');
    try {
      const res = await fetch('/api/games/rooms/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ roomCode: code }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json?.data?.roomCode) {
        setActionErr(json.error || '加入房间失败');
        return;
      }
      localStorage.setItem(`jinhuo_gomoku_room_${readMyId() || 'x'}`, code);
      setMode('room');
      startPoll(code);
    } catch {
      setActionErr('网络异常，请稍后重试');
    } finally {
      setBusy(false);
    }
  };

  const placeStone = async (x: number, y: number) => {
    if (!myTurn || !roomCode) return;
    const board = state?.room.board || '';
    if (board[y * GOMOKU_SIZE + x] !== '0') return;
    setBusy(true);
    try {
      const res = await fetch('/api/games/rooms/move', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ roomCode, x, y }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionErr(json.error || '落子失败');
        return;
      }
      setActionErr('');
      await pollState(roomCode);
    } catch {
      setActionErr('网络异常，落子未生效');
    } finally {
      setBusy(false);
    }
  };

  const requestRematch = async () => {
    if (!roomCode) return;
    setBusy(true);
    try {
      await fetch('/api/games/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action: 'rematch', roomCode }),
      });
      await pollState(roomCode);
    } finally {
      setBusy(false);
    }
  };

  const leaveRoom = () => {
    if (meId) localStorage.removeItem(`jinhuo_gomoku_room_${meId}`);
    stopPoll();
    setState(null);
    sinceRef.current = 0;
    setMode('home');
  };

  const copyCode = async () => {
    if (!roomCode) return;
    try {
      await navigator.clipboard.writeText(roomCode);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = roomCode;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  /* ---------- 首页：建房 / 加入 ---------- */
  if (mode === 'home' || !state) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-6 overflow-auto px-6 py-8">
        <div className="text-center">
          <div className="text-3xl">⚫⚪</div>
          <h1 className="mt-2 text-xl font-bold text-[#f9fafb]">五子棋 · 天梯</h1>
          <p className="mt-1 text-sm text-[#9ca3af]">真实多人联机对战 · 服务端权威判定 · 胜+2 / 负+1 经验</p>
        </div>

        <div className="w-full max-w-sm space-y-3 rounded-2xl border border-[#23272f] bg-[#181b22] p-5">
          <button
            onClick={createRoom}
            disabled={busy}
            className="w-full rounded-xl bg-[#f59e0b] py-3 text-sm font-bold text-[#0f1117] transition-all hover:bg-[#fbbf24] active:scale-95 disabled:opacity-50"
          >
            创建房间（生成房间码）
          </button>
          <div className="flex items-center gap-2">
            <input
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              placeholder="输入 6 位房间码"
              maxLength={6}
              className="min-w-0 flex-1 rounded-xl border border-[#23272f] bg-[#0f1117] px-3 py-2.5 text-sm tracking-widest text-[#f9fafb] outline-none placeholder:text-[#4b5563] focus:border-[#f59e0b]/60"
            />
            <button
              onClick={joinRoom}
              disabled={busy || joinCode.length !== 6}
              className="shrink-0 rounded-xl border border-[#f59e0b]/50 px-4 py-2.5 text-sm font-semibold text-[#f59e0b] transition-colors hover:bg-[#f59e0b]/10 disabled:opacity-40"
            >
              加入
            </button>
          </div>
          {actionErr && <p className="text-xs text-red-400">{actionErr}</p>}
          <button onClick={onExit} className="w-full rounded-xl border border-[#23272f] py-2.5 text-sm text-[#9ca3af] transition-colors hover:bg-[#23272f]">
            返回游戏详情
          </button>
        </div>
      </div>
    );
  }

  /* ---------- 房间内 ---------- */
  const black = state.players.find((p) => p.color === 'black');
  const white = state.players.find((p) => p.color === 'white');
  const board = state.room.board.padEnd(GOMOKU_SIZE * GOMOKU_SIZE, '0');
  const isWinner = state.room.winnerId === meId;
  const waitingRematch = state.room.status === 'finished';
  const roundNo = state.room.roundNo || 1;

  return (
    <div className="flex h-full flex-col overflow-auto">
      {/* 房间信息条 */}
      <div className="flex shrink-0 flex-wrap items-center gap-3 border-b border-[#23272f] bg-[#181b22] px-4 py-2.5">
        <span className="text-sm font-bold tracking-[0.2em] text-[#f59e0b]">{roomCode}</span>
        <button
          onClick={copyCode}
          className="rounded-lg border border-[#f59e0b]/40 px-2.5 py-1 text-xs text-[#f59e0b] transition-colors hover:bg-[#f59e0b]/10"
        >
          {copied ? '已复制 ✓' : '复制房间码'}
        </button>
        <span className="hidden text-xs text-[#9ca3af] sm:inline">把房间码发给好友（聊天室/帖子），输入即可加入</span>
        <span className="ml-auto text-xs text-[#9ca3af]">第 {roundNo} 局</span>
        <button onClick={leaveRoom} className="rounded-lg px-2.5 py-1 text-xs text-[#9ca3af] transition-colors hover:bg-[#23272f] hover:text-[#e5e7eb]">
          退出房间
        </button>
      </div>

      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 px-4 py-4 lg:flex-row">
        {/* 左：棋盘 */}
        <div className="flex min-w-0 flex-1 flex-col items-center gap-3">
          {/* 双方信息 */}
          <div className="flex w-full items-center justify-center gap-4 text-sm">
            <PlayerChip player={black} meId={meId} active={state.room.status === 'playing' && state.room.currentTurn === (black?.userId ?? -1)} label="黑" />
            <span className="text-[#4b5563]">VS</span>
            <PlayerChip player={white} meId={meId} active={state.room.status === 'playing' && state.room.currentTurn === (white?.userId ?? -1)} label="白" />
          </div>

          {/* 棋盘 */}
          <div className="relative">
            <div
              className="grid touch-none select-none rounded-xl border border-[#23272f] bg-[#23272f] p-1"
              style={{ gridTemplateColumns: `repeat(${GOMOKU_SIZE}, minmax(0, 1fr))`, width: 'min(92vw, 540px)' }}
            >
              {Array.from({ length: GOMOKU_SIZE * GOMOKU_SIZE }).map((_, idx) => {
                const x = idx % GOMOKU_SIZE;
                const y = Math.floor(idx / GOMOKU_SIZE);
                const v = board[idx];
                const isLast = lastMove && lastMove.x === x && lastMove.y === y;
                const clickable = myTurn && v === '0' && !busy;
                return (
                  <button
                    key={idx}
                    onClick={() => void placeStone(x, y)}
                    disabled={!clickable}
                    aria-label={`${x},${y}`}
                    className={`relative flex aspect-square items-center justify-center border border-[#2d323c] transition-colors ${clickable ? 'cursor-pointer hover:bg-[#f59e0b]/15' : 'cursor-default'} `}
                  >
                    {v !== '0' && (
                      <span
                        className={`block h-[78%] w-[78%] rounded-full shadow-md ${
                          v === '1'
                            ? 'bg-gradient-to-br from-[#3a3f47] to-[#111318]'
                            : 'bg-gradient-to-br from-[#f9fafb] to-[#c9ced6]'
                        } ${isLast ? 'ring-2 ring-[#f59e0b]' : ''}`}
                      />
                    )}
                  </button>
                );
              })}
            </div>

            {/* 等待对方动效 */}
            {state.room.status === 'playing' && !myTurn && (
              <div className="pointer-events-none absolute -bottom-10 left-0 right-0 text-center">
                <span className="inline-block animate-pulse rounded-full bg-[#181b22] px-4 py-1.5 text-xs text-[#9ca3af]">
                  等待对方落子...
                </span>
              </div>
            )}
            {state.room.status === 'waiting' && (
              <div className="pointer-events-none absolute -bottom-10 left-0 right-0 text-center">
                <span className="inline-block animate-pulse rounded-full bg-[#181b22] px-4 py-1.5 text-xs text-[#f59e0b]">
                  等待对手输入房间码加入...
                </span>
              </div>
            )}
          </div>

          {/* 回合/超时提示 */}
          {state.room.status === 'playing' && (
            <p className={`mt-5 text-center text-sm ${myTurn ? 'font-semibold text-[#f59e0b]' : 'text-[#9ca3af]'}`}>
              {myTurn ? `轮到你了（${myColor === 'black' ? '黑方' : '白方'}），请落子` : '对方思考中'}
              {myTurn && <span className="ml-1 font-mono text-xs">剩 {turnLeft}s</span>}
            </p>
          )}
          {actionErr && <p className="text-center text-xs text-red-400">{actionErr}</p>}
        </div>

        {/* 右：事件流 */}
        <div className="w-full shrink-0 lg:w-64">
          <div className="rounded-xl border border-[#23272f] bg-[#181b22] p-3">
            <h3 className="mb-2 text-xs font-bold text-[#9ca3af]">对局事件流</h3>
            <div className="max-h-56 space-y-1.5 overflow-auto text-xs lg:max-h-96">
              {state.events.slice(-12).reverse().map((e) => {
                const actor = state.players.find((p) => p.userId === e.actorId);
                const payload = e.payload as { x?: number; y?: number; color?: string };
                const coordText = typeof payload?.x === 'number' ? ` (${String.fromCharCode(65 + (payload.x ?? 0))},${(payload.y ?? 0) + 1})` : '';
                return (
                  <div key={e.seq} className="flex items-start justify-between gap-2 border-b border-[#23272f]/60 pb-1.5 last:border-0">
                    <span className="text-[#e5e7eb]">
                      {actor?.username || `玩家${e.actorId}`} {EVENT_LABELS[e.type] || e.type}
                      {coordText}
                    </span>
                    <span className="shrink-0 font-mono text-[10px] text-[#4b5563]">{e.time}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* 结算浮层 */}
      {waitingRematch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0f1117]/85 px-6">
          <div className="w-full max-w-xs rounded-2xl border border-[#23272f] bg-[#181b22] p-6 text-center shadow-2xl">
            <div className="text-4xl">{isWinner ? '🏆' : '💪'}</div>
            <h2 className="mt-2 text-lg font-bold text-[#f9fafb]">{isWinner ? '你赢了！' : '你输了'}</h2>
            <p className="mt-1 text-sm text-[#9ca3af]">
              {state.room.winReason === 'timeout' ? '对方超时判负' : '五连致胜'} · 经验 {isWinner ? '+2' : '+1'} 已入账
            </p>
            <button
              onClick={requestRematch}
              disabled={busy}
              className="mt-4 w-full rounded-xl bg-[#f59e0b] py-2.5 text-sm font-bold text-[#0f1117] transition-all hover:bg-[#fbbf24] active:scale-95 disabled:opacity-50"
            >
              再来一局（交换颜色）
            </button>
            <p className="mt-2 text-[11px] text-[#4b5563]">双方都确认后自动重开</p>
          </div>
        </div>
      )}
    </div>
  );
}

function PlayerChip({
  player,
  meId,
  active,
  label,
}: {
  player?: PlayerInfo;
  meId: number;
  active: boolean;
  label: string;
}) {
  if (!player) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-[#23272f] px-3 py-1.5 text-xs text-[#4b5563]">
        <span className={`inline-block h-3 w-3 rounded-full ${label === '白' ? 'bg-[#4b5563]' : 'bg-[#111318] border border-[#4b5563]'}`} />
        等待玩家
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition-colors ${
        active ? 'border-[#f59e0b]/60 bg-[#f59e0b]/10 text-[#f59e0b]' : 'border-[#23272f] bg-[#181b22] text-[#9ca3af]'
      }`}
    >
      <span
        className={`inline-block h-3 w-3 rounded-full ${player.color === 'black' ? 'bg-gradient-to-br from-[#3a3f47] to-[#111318]' : 'bg-gradient-to-br from-[#f9fafb] to-[#c9ced6]'}`}
      />
      {player.username}
      {player.userId === meId ? '（你）' : ''}
      <span className="font-mono text-[10px]">{label}</span>
    </span>
  );
}
