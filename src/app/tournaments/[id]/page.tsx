'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { FORMAT_NAMES, STATUS_NAMES, calculateOdds, type TournamentFormat } from '@/lib/tournament/engine';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

interface Tournament {
  id: number; title: string; description: string; format: string; status: string;
  start_time: string; end_time: string; registration_deadline: string;
  prize_pool: string; cover_image: string; rules: string;
  betting_enabled: boolean; max_participants: number; best_of: number;
  game_name: string; game_icon: string; game_key: string;
  participant_count: number; completed_matches: number; total_matches: number;
}
interface Participant { id: number; seed: number; group_label: string; status: string; wins: number; losses: number; draws: number; points: number; nickname: string; avatar_url: string; user_id: number; }
interface Match { id: number; round: number; match_number: number; stage: string; group_label: string; participant1_id: number; participant2_id: number; winner_id: number; score1: number; score2: number; status: string; scheduled_at: string; best_of: number; is_third_place: boolean; bracket_position: number; p1_nickname: string; p1_avatar: string; p2_nickname: string; p2_avatar: string; p1_seed: number; p2_seed: number; bet_count: number; bet_amount_p1: number; bet_amount_p2: number; }
interface BettingConfig { enabled: boolean; min_bet: number; max_bet: number; lock_minutes_before: number; odds_mode: string; currency_name: string; allow_live_betting: boolean; }
interface NewsItem { id: number; title: string; content: string; type: string; is_pinned: boolean; created_at: string; author_name: string; }

export default function TournamentDetailPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [matches, setMatches] = useState<Match[]>([]);
  const [news, setNews] = useState<NewsItem[]>([]);
  const [bettingConfig, setBettingConfig] = useState<BettingConfig | null>(null);
  const [isRegistered, setIsRegistered] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'bracket' | 'participants' | 'news' | 'rules'>('bracket');
  const [betModal, setBetModal] = useState<Match | null>(null);
  const [betTarget, setBetTarget] = useState<number>(0);
  const [betAmount, setBetAmount] = useState(10);
  const [betting, setBetting] = useState(false);

  const getToken = () => { const u = localStorage.getItem('user'); return u ? JSON.parse(u).token || '' : ''; };
  const authHeaders = () => ({ 'Content-Type': 'application/json', 'Authorization': `Bearer ${getToken()}` });

  const loadData = useCallback(async () => {
    try {
      const r = await fetch(`/api/tournaments/${id}`, { headers: authHeaders() });
      const d = await r.json();
      if (d.success) {
        setTournament(d.tournament);
        setParticipants(d.participants || []);
        setMatches(d.matches || []);
        setNews(d.news || []);
        setBettingConfig(d.bettingConfig);
        setIsRegistered(d.isRegistered);
      }
    } catch (e) { console.error(e); } finally { setLoading(false); }
  }, [id]);

  useEffect(() => { loadData(); }, [loadData]);

  const handleRegister = async (action: 'register' | 'unregister') => {
    try {
      const r = await fetch(`/api/tournaments/${id}`, {
        method: 'POST', headers: authHeaders(),
        body: JSON.stringify({ action }),
      });
      const d = await r.json();
      if (d.success) { setIsRegistered(action === 'register'); loadData(); alert(d.message); }
      else alert(d.error);
    } catch { alert('操作失败'); }
  };

  const placeBet = async () => {
    if (!betModal || !betTarget || betAmount <= 0) return;
    setBetting(true);
    try {
      const r = await fetch(`/api/tournaments/${id}/bet`, {
        method: 'POST', headers: authHeaders(),
        body: JSON.stringify({ match_id: betModal.id, participant_id: betTarget, amount: betAmount }),
      });
      const d = await r.json();
      if (d.success) { alert(d.message); setBetModal(null); loadData(); }
      else alert(d.error);
    } catch { alert('押注失败'); } finally { setBetting(false); }
  };

  // Group matches
  const rounds = new Map<number, Match[]>();
  matches.forEach(m => { if (!rounds.has(m.round)) rounds.set(m.round, []); rounds.get(m.round)!.push(m); });

  const stageNames: Record<string, string> = { bracket: '淘汰赛', winners: '胜者组', losers: '败者组', grand_final: '总决赛', round_robin: '循环赛', swiss: '瑞士制', group: '小组赛', knockout: '淘汰赛' };
  const statusColors: Record<string, string> = { registration: 'bg-emerald-500/20 text-emerald-400', upcoming: 'bg-blue-500/20 text-blue-400', ongoing: 'bg-amber-500/20 text-amber-400', completed: 'bg-[#23272f] text-[#6b7280]', cancelled: 'bg-red-500/20 text-red-400' };
  const newsTypes: Record<string, string> = { announcement: '公告', preview: '预告', result: '战报', update: '动态' };

  if (loading) return <div className="min-h-screen bg-[#0f1117] flex items-center justify-center text-[#9ca3af]">加载中...</div>;
  if (!tournament) return <div className="min-h-screen bg-[#0f1117] flex items-center justify-center text-[#6b7280]">赛事不存在</div>;

  return (
    <ResponsiveLayout title="赛事详情">
    <div className="min-h-screen bg-[#0f1117] text-[#e5e7eb]">
      {/* Hero */}
      <div className="relative border-b border-[#23272f]">
        {tournament.cover_image ? (
          <div className="absolute inset-0 bg-cover bg-center opacity-20" style={{ backgroundImage: `url(${tournament.cover_image})` }} />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-[#1a1f2b] to-[#0f1117]" />
        )}
        <div className="relative max-w-5xl mx-auto px-4 py-8">
          <button onClick={() => router.push('/tournaments')} className="text-[#9ca3af] hover:text-white transition-colors mb-4 flex items-center gap-1 text-sm">
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
            返回赛事列表
          </button>
          <div className="flex items-start justify-between">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className={`text-xs px-2 py-0.5 rounded-full ${statusColors[tournament.status] || ''}`}>{STATUS_NAMES[tournament.status]}</span>
                {tournament.betting_enabled && <span className="text-xs bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded-full">可押注</span>}
              </div>
              <h1 className="text-2xl font-bold text-[#f9fafb] mb-2">{tournament.title}</h1>
              <div className="flex items-center gap-4 text-sm text-[#6b7280]">
                <span>{tournament.game_icon} {tournament.game_name}</span>
                <span>{FORMAT_NAMES[tournament.format as TournamentFormat]}</span>
                <span>BO{tournament.best_of}</span>
                <span>{tournament.participant_count}{tournament.max_participants ? `/${tournament.max_participants}` : ''} 选手</span>
              </div>
              {tournament.prize_pool && <div className="mt-2 text-amber-400 text-sm font-medium">奖池: {tournament.prize_pool}</div>}
            </div>
            {/* Register Button */}
            {(tournament.status === 'registration' || tournament.status === 'upcoming') && (
              <div>
                {isRegistered ? (
                  <button onClick={() => handleRegister('unregister')} className="px-4 py-2 bg-red-500/20 text-red-400 text-sm rounded-lg hover:bg-red-500/30 transition-colors">取消报名</button>
                ) : (
                  <button onClick={() => handleRegister('register')} className="px-6 py-2 bg-[#f59e0b] text-[#0f1117] font-medium text-sm rounded-lg hover:bg-[#d97706] transition-colors">立即报名</button>
                )}
              </div>
            )}
          </div>
          {/* Progress */}
          {tournament.status === 'ongoing' && tournament.total_matches > 0 && (
            <div className="mt-4 max-w-md">
              <div className="flex justify-between text-xs text-[#6b7280] mb-1"><span>赛事进度</span><span>{tournament.completed_matches}/{tournament.total_matches} 场</span></div>
              <div className="h-1.5 bg-[#23272f] rounded-full overflow-hidden"><div className="h-full bg-[#f59e0b] rounded-full transition-all" style={{ width: `${(tournament.completed_matches / tournament.total_matches) * 100}%` }} /></div>
            </div>
          )}
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 py-6">
        {/* Tabs */}
        <div className="flex gap-1 mb-6 bg-[#181b22] rounded-lg p-1 border border-[#23272f]">
          {[{ key: 'bracket', label: '赛程' }, { key: 'participants', label: `选手 (${participants.length})` }, { key: 'news', label: `动态 (${news.length})` }, { key: 'rules', label: '规则' }].map(tab => (
            <button key={tab.key} onClick={() => setActiveTab(tab.key as any)} className={`flex-1 px-3 py-2 rounded-md text-sm transition-colors ${activeTab === tab.key ? 'bg-[#f59e0b] text-[#0f1117] font-medium' : 'text-[#9ca3af] hover:text-white'}`}>{tab.label}</button>
          ))}
        </div>

        {/* Bracket Tab */}
        {activeTab === 'bracket' && (
          <div className="space-y-4">
            {!matches.length ? (
              <div className="text-center py-16 text-[#6b7280] text-sm">赛程尚未生成</div>
            ) : (
              Array.from(rounds.entries()).sort(([a], [b]) => a - b).map(([round, rm]) => (
                <div key={round} className="lg-card rounded-xl p-4">
                  <h3 className="text-sm font-medium text-[#f9fafb] mb-3">{stageNames[rm[0]?.stage] || rm[0]?.stage} - 第 {round} 轮{rm[0]?.group_label ? ` (${rm[0].group_label}组)` : ''}</h3>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {rm.map(m => {
                      const canBet = bettingConfig?.enabled && m.status === 'pending' && m.participant1_id && m.participant2_id;
                      const totalBet = (m.bet_amount_p1 || 0) + (m.bet_amount_p2 || 0);
                      const { odds1, odds2 } = totalBet > 0 ? calculateOdds(m.bet_amount_p1 || 0, m.bet_amount_p2 || 0, 5) : { odds1: 1.8, odds2: 1.8 };
                      return (
                        <div key={m.id} className={`lg-soft rounded-lg p-3 ${m.status === 'completed' ? 'border-l-2 border-emerald-500' : 'border border-[#23272f]'}`}>
                          <div className="flex items-center justify-between">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <span className={`text-sm ${m.winner_id === m.participant1_id ? 'text-[#f59e0b] font-medium' : 'text-[#e5e7eb]'}`}>{m.p1_nickname || '待定'}</span>
                                {m.p1_seed && <span className="text-xs text-[#6b7280]">#{m.p1_seed}</span>}
                              </div>
                              <div className="flex items-center gap-2">
                                <span className={`text-sm ${m.winner_id === m.participant2_id ? 'text-[#f59e0b] font-medium' : 'text-[#e5e7eb]'}`}>{m.p2_nickname || '待定'}</span>
                                {m.p2_seed && <span className="text-xs text-[#6b7280]">#{m.p2_seed}</span>}
                              </div>
                            </div>
                            <div className="text-right">
                              {m.status === 'completed' ? (
                                <div className="text-sm font-mono text-[#f9fafb]">{m.score1} : {m.score2}</div>
                              ) : (
                                <div className="text-xs text-[#6b7280]">vs</div>
                              )}
                              {canBet && (
                                <button onClick={() => { setBetModal(m); setBetTarget(m.participant1_id); setBetAmount(bettingConfig?.min_bet || 10); }} className="mt-1 text-xs text-emerald-400 hover:text-emerald-300">
                                  押注
                                </button>
                              )}
                            </div>
                          </div>
                          {canBet && totalBet > 0 && (
                            <div className="mt-2 pt-2 border-t border-[#23272f] flex items-center justify-between text-xs text-[#6b7280]">
                              <span>{m.bet_count}注 / {totalBet}{bettingConfig?.currency_name}</span>
                              <div className="flex gap-2">
                                <span className="text-emerald-400">@{odds1}</span>
                                <span className="text-blue-400">@{odds2}</span>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Participants Tab */}
        {activeTab === 'participants' && (
          <div className="lg-card rounded-xl overflow-hidden">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-[#23272f] text-[#6b7280] text-xs"><th className="px-4 py-3 text-left">种子</th><th className="px-4 py-3 text-left">选手</th><th className="px-4 py-3 text-center">胜</th><th className="px-4 py-3 text-center">负</th><th className="px-4 py-3 text-center">积分</th></tr></thead>
              <tbody>
                {participants.map((p, i) => (
                  <tr key={p.id} className="border-b border-[#23272f] last:border-0 hover:bg-[#1a1f2b] transition-colors">
                    <td className="px-4 py-3 text-[#6b7280]">#{p.seed || i + 1}</td>
                    <td className="px-4 py-3 text-[#e5e7eb]">{p.nickname || `用户${p.user_id}`}</td>
                    <td className="px-4 py-3 text-center text-emerald-400">{p.wins}</td>
                    <td className="px-4 py-3 text-center text-red-400">{p.losses}</td>
                    <td className="px-4 py-3 text-center text-amber-400 font-medium">{p.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {!participants.length && <div className="text-center py-12 text-[#6b7280] text-sm">暂无选手</div>}
          </div>
        )}

        {/* News Tab */}
        {activeTab === 'news' && (
          <div className="space-y-3">
            {news.length === 0 ? <div className="text-center py-16 text-[#6b7280] text-sm">暂无动态</div> : news.map(n => (
              <div key={n.id} className="lg-card rounded-xl p-4">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xs bg-[#23272f] text-[#9ca3af] px-2 py-0.5 rounded-full">{newsTypes[n.type] || n.type}</span>
                  {n.is_pinned && <span className="text-xs text-amber-400">置顶</span>}
                </div>
                <h4 className="font-medium text-[#f9fafb] mb-1">{n.title}</h4>
                {n.content && <p className="text-sm text-[#9ca3af] whitespace-pre-wrap">{n.content}</p>}
                <p className="text-xs text-[#6b7280] mt-2">{n.author_name} - {new Date(n.created_at).toLocaleString('zh-CN')}</p>
              </div>
            ))}
          </div>
        )}

        {/* Rules Tab */}
        {activeTab === 'rules' && (
          <div className="lg-card rounded-xl p-6">
            <h3 className="text-sm font-medium text-[#f9fafb] mb-4">赛事规则</h3>
            {tournament.rules ? (
              <div className="text-sm text-[#9ca3af] whitespace-pre-wrap leading-relaxed">{tournament.rules}</div>
            ) : (
              <div className="text-sm text-[#6b7280]">暂无规则说明</div>
            )}
            <div className="mt-6 pt-4 border-t border-[#23272f]">
              <h4 className="text-sm font-medium text-[#f9fafb] mb-3">赛制说明</h4>
              <div className="text-sm text-[#9ca3af] space-y-2">
                <p><span className="text-[#6b7280]">赛制：</span>{FORMAT_NAMES[tournament.format as TournamentFormat]}</p>
                <p><span className="text-[#6b7280]">局数：</span>BO{tournament.best_of}</p>
                {tournament.start_time && <p><span className="text-[#6b7280]">开始时间：</span>{new Date(tournament.start_time).toLocaleString('zh-CN')}</p>}
                {tournament.end_time && <p><span className="text-[#6b7280]">结束时间：</span>{new Date(tournament.end_time).toLocaleString('zh-CN')}</p>}
                {tournament.registration_deadline && <p><span className="text-[#6b7280]">报名截止：</span>{new Date(tournament.registration_deadline).toLocaleString('zh-CN')}</p>}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bet Modal */}
      {betModal && bettingConfig && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4" onClick={() => setBetModal(null)}>
          <div className="lg-modal w-full max-w-sm" onClick={e => e.stopPropagation()}>
            <h3 className="text-sm font-medium text-[#f9fafb] mb-4">押注 - {betModal.p1_nickname} vs {betModal.p2_nickname}</h3>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => setBetTarget(betModal.participant1_id)} className={`p-3 rounded-lg text-sm transition-colors ${betTarget === betModal.participant1_id ? 'bg-[#f59e0b] text-[#0f1117] font-medium' : 'bg-[#0f1117] text-[#e5e7eb] border border-[#2d323c]'}`}>{betModal.p1_nickname || '选手1'}</button>
                <button onClick={() => setBetTarget(betModal.participant2_id)} className={`p-3 rounded-lg text-sm transition-colors ${betTarget === betModal.participant2_id ? 'bg-[#f59e0b] text-[#0f1117] font-medium' : 'bg-[#0f1117] text-[#e5e7eb] border border-[#2d323c]'}`}>{betModal.p2_nickname || '选手2'}</button>
              </div>
              <div>
                <label className="block text-xs text-[#9ca3af] mb-1.5">押注金额 ({bettingConfig.currency_name})</label>
                <input type="number" value={betAmount} onChange={e => setBetAmount(parseInt(e.target.value) || 0)} className="w-full lg-input rounded-lg px-3 py-2 text-sm" min={bettingConfig.min_bet} max={bettingConfig.max_bet} />
                <div className="flex gap-2 mt-2">
                  {[bettingConfig.min_bet, 50, 100, 500].filter(v => v <= bettingConfig.max_bet).map(v => (
                    <button key={v} onClick={() => setBetAmount(v)} className="px-2 py-1 bg-[#23272f] text-[#9ca3af] text-xs rounded hover:text-white">{v}</button>
                  ))}
                </div>
              </div>
              <div className="text-xs text-[#6b7280]">
                范围: {bettingConfig.min_bet} - {bettingConfig.max_bet} {bettingConfig.currency_name}
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-4">
              <button onClick={() => setBetModal(null)} className="px-3 py-1.5 bg-[#23272f] text-[#9ca3af] text-xs rounded-lg">取消</button>
              <button onClick={placeBet} disabled={betting} className="px-4 py-1.5 bg-emerald-500 text-white text-xs font-medium rounded-lg hover:bg-emerald-600 disabled:opacity-50">{betting ? '押注中...' : '确认押注'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
    </ResponsiveLayout>
  );
}
