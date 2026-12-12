'use client';

import { useRef } from 'react';

export interface KDAStats {
  playerName: string;
  teamName: string;
  avatarUrl: string;
  totalMatches: number;
  wins: number;
  losses: number;
  avgKills: number;
  avgDeaths: number;
  avgAssists: number;
  kda: number;
  highestKills: number;
  highestKillStreak: number;
  mvpCount: number;
  winRate: number;
}

interface KDACardProps {
  stats: KDAStats;
  tournamentTitle: string;
}

export default function KDACard({ stats, tournamentTitle }: KDACardProps) {
  const cardRef = useRef<HTMLDivElement>(null);

  const exportPNG = async () => {
    if (!cardRef.current) return;
    try {
      const html2canvas = (await import('html2canvas')).default;
      const canvas = await html2canvas(cardRef.current, {
        backgroundColor: '#0f1117',
        scale: 2,
        useCORS: true,
      });
      const link = document.createElement('a');
      link.download = `${stats.playerName}_KDA_${tournamentTitle}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch (err) {
      console.error('导出失败:', err);
      alert('导出失败，请重试');
    }
  };

  const winRateColor = stats.winRate >= 60 ? '#22c55e' : stats.winRate >= 40 ? '#f59e0b' : '#ef4444';
  const kdaColor = stats.kda >= 3 ? '#22c55e' : stats.kda >= 1.5 ? '#f59e0b' : '#ef4444';

  return (
    <div className="space-y-3">
      <div ref={cardRef} className="lg-soft rounded-xl overflow-hidden" style={{ width: 400 }}>
        {/* 头部 */}
        <div className="bg-gradient-to-r from-[#1a1f2b] to-[#0f1117] px-5 py-4 border-b border-[#23272f]">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-[#23272f] flex items-center justify-center text-lg font-bold text-[#f59e0b] overflow-hidden">
              {stats.avatarUrl ? (
                <img src={stats.avatarUrl} alt="" className="w-full h-full object-cover" />
              ) : (
                stats.playerName.charAt(0).toUpperCase()
              )}
            </div>
            <div className="flex-1">
              <h3 className="text-base font-bold text-[#f9fafb]">{stats.playerName}</h3>
              <p className="text-xs text-[#6b7280]">{stats.teamName || '自由选手'} · {tournamentTitle}</p>
            </div>
            <div className="text-right">
              <div className="text-2xl font-bold" style={{ color: winRateColor }}>{stats.winRate.toFixed(1)}%</div>
              <div className="text-[10px] text-[#6b7280]">胜率</div>
            </div>
          </div>
        </div>

        {/* 核心数据 */}
        <div className="px-5 py-4">
          <div className="grid grid-cols-4 gap-3 mb-4">
            <StatBox label="总场次" value={stats.totalMatches} />
            <StatBox label="胜场" value={stats.wins} color="#22c55e" />
            <StatBox label="败场" value={stats.losses} color="#ef4444" />
            <StatBox label="KDA" value={stats.kda.toFixed(2)} color={kdaColor} />
          </div>

          {/* KDA 详细 */}
          <div className="lg-card rounded-lg p-3 mb-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-[#6b7280]">场均数据</span>
              <span className="text-xs text-[#f59e0b] font-medium">
                {stats.avgKills.toFixed(1)} / {stats.avgDeaths.toFixed(1)} / {stats.avgAssists.toFixed(1)}
              </span>
            </div>
            <div className="flex gap-1 h-2 rounded-full overflow-hidden bg-[#23272f]">
              <div className="bg-[#22c55e] rounded-l-full" style={{ width: `${(stats.avgKills / (stats.avgKills + stats.avgDeaths + stats.avgAssists || 1)) * 100}%` }} />
              <div className="bg-[#ef4444]" style={{ width: `${(stats.avgDeaths / (stats.avgKills + stats.avgDeaths + stats.avgAssists || 1)) * 100}%` }} />
              <div className="bg-[#f59e0b] rounded-r-full" style={{ width: `${(stats.avgAssists / (stats.avgKills + stats.avgDeaths + stats.avgAssists || 1)) * 100}%` }} />
            </div>
            <div className="flex justify-between mt-1.5">
              <span className="text-[10px] text-[#22c55e]">击杀 {stats.avgKills.toFixed(1)}</span>
              <span className="text-[10px] text-[#ef4444]">死亡 {stats.avgDeaths.toFixed(1)}</span>
              <span className="text-[10px] text-[#f59e0b]">助攻 {stats.avgAssists.toFixed(1)}</span>
            </div>
          </div>

          {/* 成就 */}
          <div className="grid grid-cols-3 gap-2">
            <MiniStat label="最高单场击杀" value={stats.highestKills} />
            <MiniStat label="最高连杀" value={stats.highestKillStreak} />
            <MiniStat label="MVP次数" value={stats.mvpCount} highlight />
          </div>
        </div>

        {/* 底部 */}
        <div className="px-5 py-2 border-t border-[#23272f] flex items-center justify-between">
          <span className="text-[10px] text-[#6b7280]">烬火赛事 · 战绩卡片</span>
          <span className="text-[10px] text-[#6b7280]">{new Date().toLocaleDateString('zh-CN')}</span>
        </div>
      </div>

      <button onClick={exportPNG} className="w-full px-4 py-2 bg-[#f59e0b] text-[#0f1117] text-sm font-medium rounded-lg hover:bg-[#d97706] transition-colors flex items-center justify-center gap-2">
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
        导出 PNG
      </button>
    </div>
  );
}

function StatBox({ label, value, color }: { label: string; value: string | number; color?: string }) {
  return (
    <div className="text-center">
      <div className="text-lg font-bold" style={{ color: color || '#f9fafb' }}>{value}</div>
      <div className="text-[10px] text-[#6b7280]">{label}</div>
    </div>
  );
}

function MiniStat({ label, value, highlight }: { label: string; value: number; highlight?: boolean }) {
  return (
    <div className="lg-soft rounded-lg p-2 text-center">
      <div className={`text-sm font-bold ${highlight ? 'text-[#f59e0b]' : 'text-[#f9fafb]'}`}>{value}</div>
      <div className="text-[10px] text-[#6b7280]">{label}</div>
    </div>
  );
}
