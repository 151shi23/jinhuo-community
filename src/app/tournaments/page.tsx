'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FORMAT_NAMES, STATUS_NAMES, type TournamentFormat } from '@/lib/tournament/engine';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import AdBanner from '@/components/AdBanner';

interface Tournament {
  id: number; title: string; description: string; format: string; status: string;
  start_time: string; end_time: string; registration_deadline: string;
  prize_pool: string; cover_image: string; is_featured: boolean;
  betting_enabled: boolean; max_participants: number; best_of: number;
  game_name: string; game_icon: string; game_key: string;
  participant_count: number; completed_matches: number; total_matches: number;
}
interface Game { id: number; name: string; display_name: string; icon: string; }

export default function TournamentsPage() {
  const router = useRouter();
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterGame, setFilterGame] = useState(0);
  const [filterStatus, setFilterStatus] = useState('');

  useEffect(() => {
    Promise.all([
      fetch('/api/tournaments').then(r => r.json()),
      fetch('/api/tournaments/games').then(r => r.json()),
    ]).then(([tData, gData]) => {
      if (tData.success) setTournaments(tData.tournaments || []);
      if (gData.success) setGames(gData.games || []);
    }).catch(console.error).finally(() => setLoading(false));
  }, []);

  const filtered = tournaments.filter(t => {
    if (filterGame && t.game_key !== games.find(g => g.id === filterGame)?.name) return false;
    if (filterStatus && t.status !== filterStatus) return false;
    return true;
  });

  const statusColors: Record<string, string> = {
    registration: 'bg-emerald-500/20 text-emerald-400',
    upcoming: 'bg-blue-500/20 text-blue-400',
    ongoing: 'bg-amber-500/20 text-amber-400',
    completed: 'bg-[#23272f] text-[#6b7280]',
    cancelled: 'bg-red-500/20 text-red-400',
  };

  return (
    <ResponsiveLayout title="赛事中心">
    <div className="min-h-screen bg-[#0f1117] text-[#e5e7eb]">
      {/* Header */}
      <div className="border-b border-[#23272f]">
        <div className="max-w-5xl mx-auto px-4 py-6">
          <h1 className="text-2xl font-bold text-[#f9fafb] mb-1">赛事中心</h1>
          <p className="text-sm text-[#6b7280]">参与竞技，赢取荣耀</p>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 py-6">
        {/* 赛事中心顶部广告 */}
        <AdBanner slotId="tournament_top" className="mb-4" showFallback={false} />

        {/* Filters */}
        <div className="flex gap-2 mb-6 overflow-x-auto pb-2">
          <button
            onClick={() => { setFilterGame(0); setFilterStatus(''); }}
            className={`px-3 py-1.5 rounded-full text-xs whitespace-nowrap transition-colors ${!filterGame && !filterStatus ? 'bg-[#f59e0b] text-[#0f1117] font-medium' : 'bg-[#181b22] text-[#9ca3af] hover:text-white border border-[#23272f]'}`}
          >
            全部
          </button>
          {games.map(g => (
            <button
              key={g.id}
              onClick={() => setFilterGame(filterGame === g.id ? 0 : g.id)}
              className={`px-3 py-1.5 rounded-full text-xs whitespace-nowrap transition-colors ${filterGame === g.id ? 'bg-[#f59e0b] text-[#0f1117] font-medium' : 'bg-[#181b22] text-[#9ca3af] hover:text-white border border-[#23272f]'}`}
            >
              {g.icon} {g.display_name}
            </button>
          ))}
          <div className="w-px bg-[#23272f] mx-1" />
          {['registration', 'ongoing', 'completed'].map(s => (
            <button
              key={s}
              onClick={() => setFilterStatus(filterStatus === s ? '' : s)}
              className={`px-3 py-1.5 rounded-full text-xs whitespace-nowrap transition-colors ${filterStatus === s ? 'bg-[#f59e0b] text-[#0f1117] font-medium' : 'bg-[#181b22] text-[#9ca3af] hover:text-white border border-[#23272f]'}`}
            >
              {STATUS_NAMES[s]}
            </button>
          ))}
        </div>

        {/* Tournament Cards */}
        {loading ? (
          <div className="text-center py-20 text-[#6b7280]">加载中...</div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20">
            <svg className="w-16 h-16 mx-auto text-[#2d323c] mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>
            <p className="text-[#6b7280] text-sm">暂无赛事</p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filtered.map(t => (
              <div
                key={t.id}
                onClick={() => router.push(`/tournaments/${t.id}`)}
                className="lg-card rounded-xl overflow-hidden hover:border-[#2d323c] transition-all cursor-pointer group"
              >
                {/* Cover */}
                {t.cover_image ? (
                  <div className="h-32 bg-cover bg-center" style={{ backgroundImage: `url(${t.cover_image})` }} />
                ) : (
                  <div className="h-32 bg-gradient-to-br from-[#1a1f2b] to-[#0f1117] flex items-center justify-center">
                    <span className="text-4xl opacity-30">{t.game_icon}</span>
                  </div>
                )}
                <div className="p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <span className={`text-xs px-2 py-0.5 rounded-full ${statusColors[t.status] || ''}`}>
                      {STATUS_NAMES[t.status] || t.status}
                    </span>
                    {t.is_featured && <span className="text-xs bg-amber-500/20 text-amber-400 px-2 py-0.5 rounded-full">精选</span>}
                    {t.betting_enabled && <span className="text-xs bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full">可押注</span>}
                  </div>
                  <h3 className="font-bold text-[#f9fafb] mb-1 group-hover:text-[#f59e0b] transition-colors">{t.title}</h3>
                  {t.description && <p className="text-xs text-[#6b7280] line-clamp-2 mb-3">{t.description}</p>}
                  <div className="flex items-center justify-between text-xs text-[#6b7280]">
                    <div className="flex items-center gap-3">
                      <span>{t.game_icon} {t.game_name}</span>
                      <span>{FORMAT_NAMES[t.format as TournamentFormat]}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span>{t.participant_count}{t.max_participants ? `/${t.max_participants}` : ''} 人</span>
                      {t.prize_pool && <span className="text-amber-400">{t.prize_pool}</span>}
                    </div>
                  </div>
                  {/* Progress bar for ongoing */}
                  {t.status === 'ongoing' && t.total_matches > 0 && (
                    <div className="mt-3">
                      <div className="flex justify-between text-xs text-[#6b7280] mb-1">
                        <span>进度</span>
                        <span>{t.completed_matches}/{t.total_matches}</span>
                      </div>
                      <div className="h-1 bg-[#23272f] rounded-full overflow-hidden">
                        <div className="h-full bg-[#f59e0b] rounded-full transition-all" style={{ width: `${(t.completed_matches / t.total_matches) * 100}%` }} />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
    </ResponsiveLayout>
  );
}
