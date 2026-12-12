'use client';

import { useRef } from 'react';

interface TeamInfo {
  name: string;
  logo: string;
  isTeam: boolean;
}

interface TournamentPosterProps {
  title: string;
  description: string;
  rulesSummary: string;
  gameName: string;
  gameIcon: string;
  teams: TeamInfo[];
  prizePool: string;
  startTime: string;
  type: 'registration' | 'confirmed';
}

export default function TournamentPoster({
  title, description, rulesSummary, gameName, gameIcon,
  teams, prizePool, startTime, type,
}: TournamentPosterProps) {
  const posterRef = useRef<HTMLDivElement>(null);

  const exportPNG = async () => {
    if (!posterRef.current) return;
    try {
      const html2canvas = (await import('html2canvas')).default;
      const canvas = await html2canvas(posterRef.current, {
        backgroundColor: '#0f1117',
        scale: 2,
        useCORS: true,
      });
      const link = document.createElement('a');
      link.download = `${title}_poster.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch (err) {
      console.error('导出失败:', err);
    }
  };

  return (
    <div className="space-y-3">
      <div ref={posterRef} className="lg-soft rounded-xl overflow-hidden" style={{ width: 480 }}>
        {/* 顶部装饰条 */}
        <div className="h-1.5 bg-gradient-to-r from-[#f59e0b] via-[#d97706] to-[#f59e0b]" />

        {/* 头部区域 */}
        <div className="relative px-6 pt-6 pb-4">
          <div className="absolute top-0 right-0 w-32 h-32 bg-[#f59e0b]/5 rounded-full blur-3xl" />
          <div className="flex items-center gap-2 mb-3">
            <span className="text-2xl">{gameIcon}</span>
            <span className="text-xs bg-[#23272f] text-[#9ca3af] px-2 py-0.5 rounded-full">{gameName}</span>
            {type === 'registration' && (
              <span className="text-xs bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full">报名中</span>
            )}
            {type === 'confirmed' && (
              <span className="text-xs bg-amber-500/20 text-amber-400 px-2 py-0.5 rounded-full">名单已确认</span>
            )}
          </div>
          <h1 className="text-2xl font-bold text-[#f9fafb] mb-2 leading-tight">{title}</h1>
          {description && (
            <p className="text-sm text-[#9ca3af] leading-relaxed">{description}</p>
          )}
        </div>

        {/* 赛事信息 */}
        <div className="px-6 py-3 border-t border-[#23272f]">
          <div className="grid grid-cols-2 gap-3">
            {startTime && (
              <div>
                <div className="text-[10px] text-[#6b7280] mb-0.5">开赛时间</div>
                <div className="text-xs text-[#e5e7eb]">{new Date(startTime).toLocaleString('zh-CN', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })}</div>
              </div>
            )}
            {prizePool && (
              <div>
                <div className="text-[10px] text-[#6b7280] mb-0.5">奖池</div>
                <div className="text-xs text-[#f59e0b] font-medium">{prizePool}</div>
              </div>
            )}
          </div>
        </div>

        {/* 规则摘要 */}
        {rulesSummary && (
          <div className="px-6 py-3 border-t border-[#23272f]">
            <div className="text-[10px] text-[#6b7280] mb-1.5">赛事规则</div>
            <div className="space-y-0.5">
              {rulesSummary.split('\n').filter(Boolean).slice(0, 8).map((line, i) => (
                <p key={i} className="text-xs text-[#9ca3af] leading-relaxed">{line}</p>
              ))}
            </div>
          </div>
        )}

        {/* 参赛队伍 */}
        {teams.length > 0 && (
          <div className="px-6 py-4 border-t border-[#23272f]">
            <div className="text-[10px] text-[#6b7280] mb-3">参赛{teams[0]?.isTeam ? '战队' : '选手'} ({teams.length})</div>
            <div className="flex flex-wrap gap-2">
              {teams.map((team, i) => (
                <div key={i} className="flex items-center gap-1.5 bg-[#181b22] rounded-lg px-2.5 py-1.5 border border-[#23272f]">
                  {team.logo ? (
                    <img src={team.logo} alt="" className="w-5 h-5 rounded-full object-cover" />
                  ) : (
                    <div className="w-5 h-5 rounded-full bg-[#23272f] flex items-center justify-center text-[10px] text-[#f59e0b] font-bold">
                      {team.name.charAt(0)}
                    </div>
                  )}
                  <span className="text-xs text-[#e5e7eb]">{team.name}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 底部 */}
        <div className="px-6 py-3 border-t border-[#23272f] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-[#f59e0b]" />
            <span className="text-xs text-[#9ca3af] font-medium">烬火赛事</span>
          </div>
          <span className="text-[10px] text-[#6b7280]">扫码查看详情</span>
        </div>
      </div>

      <button onClick={exportPNG} className="w-full px-4 py-2 bg-[#f59e0b] text-[#0f1117] text-sm font-medium rounded-lg hover:bg-[#d97706] transition-colors flex items-center justify-center gap-2">
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" /></svg>
        下载高清海报 PNG
      </button>
    </div>
  );
}
