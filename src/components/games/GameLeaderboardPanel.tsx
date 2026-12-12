'use client';

import { useCallback, useEffect, useState } from 'react';

interface BoardRow {
  username: string;
  score: number;
  duration_sec: number;
  certified: boolean;
  time_label: string;
}

interface BoardData {
  period: string;
  limit: number;
  certifiedSupported: boolean;
  list: BoardRow[];
}

const PERIODS: Array<[string, string]> = [
  ['daily', '日榜'],
  ['weekly', '周榜'],
  ['all', '总榜'],
];

function fmtDuration(sec: number): string {
  if (!sec || sec <= 0) return '-';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  if (m >= 60) {
    const h = Math.floor(m / 60);
    return `${h}h${m % 60}m`;
  }
  return `${m}:${String(s).padStart(2, '0')}`;
}

function RankBadge({ rank }: { rank: number }) {
  if (rank === 1) return <span className="w-6 h-6 shrink-0 rounded-full bg-[#f59e0b] text-[#0f1117] text-xs font-bold flex items-center justify-center">1</span>;
  if (rank === 2) return <span className="w-6 h-6 shrink-0 rounded-full bg-[#9ca3af] text-[#0f1117] text-xs font-bold flex items-center justify-center">2</span>;
  if (rank === 3) return <span className="w-6 h-6 shrink-0 rounded-full bg-[#b45309] text-[#f9fafb] text-xs font-bold flex items-center justify-center">3</span>;
  return <span className="w-6 h-6 shrink-0 text-xs text-[#6b7280] flex items-center justify-center">{rank}</span>;
}

export default function GameLeaderboardPanel({ slug }: { slug: string }) {
  const [period, setPeriod] = useState<'daily' | 'weekly' | 'all'>('all');
  const [board, setBoard] = useState<BoardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState('');

  const loadBoard = useCallback(async (p: 'daily' | 'weekly' | 'all') => {
    setLoading(true);
    setErr('');
    const ac = new AbortController();
    try {
      const res = await fetch(`/api/games/${slug}/leaderboard?period=${p}&limit=50`, { signal: ac.signal });
      const json = await res.json();
      if (json.success) {
        setBoard(json.data as BoardData);
      } else {
        setErr(json.error || '榜单加载失败');
      }
    } catch {
      setErr('榜单加载失败');
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadBoard(period);
  }, [period, loadBoard]);

  return (
    <div className="bg-[#181b22] border border-[#23272f] rounded-xl p-4">
      <div className="flex items-center justify-between gap-2 flex-wrap mb-3">
        <h2 className="text-sm font-semibold text-[#f9fafb]">排行榜</h2>
        <div className="flex gap-1 p-0.5 bg-[#0f1117] border border-[#23272f] rounded-md">
          {PERIODS.map(([key, label]) => (
            <button
              key={key}
              onClick={() => setPeriod(key as 'daily' | 'weekly' | 'all')}
              data-testid={`board-tab-${key}`}
              className={`px-2.5 py-1 rounded text-xs font-medium transition-colors ${period === key ? 'bg-[#f59e0b]/15 text-[#f59e0b]' : 'text-[#6b7280] hover:text-[#e5e7eb]'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div data-testid="board-loading" className="py-10 text-center text-[#6b7280] text-sm">加载中...</div>
      ) : err ? (
        <div className="py-10 text-center text-[#6b7280] text-sm">{err}</div>
      ) : !board || board.list.length === 0 ? (
        <div className="py-10 text-center text-[#6b7280] text-sm">
          该档位还没有成绩，去玩一局抢下榜首
        </div>
      ) : (
        <ul className="divide-y divide-[#23272f]/60" data-testid="board-list">
          {board.list.map((row, idx) => (
            <li key={`${row.username}-${row.score}-${idx}`} className="flex items-center gap-3 py-2.5" data-testid="board-row">
              <RankBadge rank={idx + 1} />
              <div className="min-w-0 flex-1 flex items-center gap-1.5">
                <span className="text-sm text-[#e5e7eb] truncate">{row.username}</span>
                {row.certified && (
                  <span
                    data-testid="board-certified"
                    title="服务端认证成绩：来自官方游戏或服务端结算"
                    className="shrink-0 inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] bg-[#f59e0b]/10 text-[#f59e0b] border border-[#f59e0b]/30"
                  >
                    <svg className="w-2.5 h-2.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
                    认证
                  </span>
                )}
              </div>
              <span className="shrink-0 text-xs text-[#6b7280] hidden sm:inline">{fmtDuration(row.duration_sec)}</span>
              <span className="shrink-0 text-sm font-semibold text-[#f59e0b] tabular-nums">{row.score.toLocaleString('zh-CN')}</span>
            </li>
          ))}
        </ul>
      )}

      {board?.certifiedSupported && (
        <p className="mt-3 text-[11px] text-[#6b7280] flex items-center gap-1">
          <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6 9 17l-5-5" /></svg>
          「认证」标记由服务端结算体系签发（官方游戏/服务端对战），伪造成绩无法获得
        </p>
      )}
    </div>
  );
}
