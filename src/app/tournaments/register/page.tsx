'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get('t') || '';

  const [tournament, setTournament] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  // Form fields
  const [teamName, setTeamName] = useState('');
  const [gameAccountId, setGameAccountId] = useState('');
  const [members, setMembers] = useState<{ nickname: string; game_id: string }[]>([]);

  const getToken = () => {
    const u = localStorage.getItem('user');
    return u ? JSON.parse(u).token || '' : '';
  };

  useEffect(() => {
    if (!token) { setLoading(false); setError('无效的报名链接'); return; }
    (async () => {
      try {
        const r = await fetch(`/api/tournaments/register?t=${encodeURIComponent(token)}`);
        const d = await r.json();
        if (d.success) {
          setTournament(d.tournament);
          // Initialize members array for team tournaments
          if (d.tournament.tournament_type === 'team') {
            const count = d.tournament.team_size_min || 2;
            setMembers(Array(count).fill(null).map(() => ({ nickname: '', game_id: '' })));
          }
        } else {
          setError(d.error || '报名链接无效或已过期');
        }
      } catch { setError('网络错误'); } finally { setLoading(false); }
    })();
  }, [token]);

  const handleSubmit = async () => {
    if (!getToken()) { alert('请先登录'); router.push('/login'); return; }
    if (!gameAccountId.trim()) { alert('请填写游戏ID'); return; }
    if (tournament.tournament_type === 'team') {
      if (!teamName.trim()) { alert('请填写队伍名称'); return; }
      const minSize = tournament.team_size_min || 2;
      const filledMembers = members.filter(m => m.nickname.trim());
      if (filledMembers.length < minSize) { alert(`至少需要 ${minSize} 名队员`); return; }
    }

    setSubmitting(true);
    try {
      const r = await fetch('/api/tournaments/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${getToken()}` },
        body: JSON.stringify({
          token,
          team_name: teamName || undefined,
          game_account_id: gameAccountId,
          members: tournament.tournament_type === 'team' ? members.filter(m => m.nickname.trim()) : undefined,
        }),
      });
      const d = await r.json();
      if (d.success) { setSuccess(true); }
      else alert(d.error || '报名失败');
    } catch { alert('报名失败'); } finally { setSubmitting(false); }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-2 border-[#f59e0b] border-t-transparent rounded-full" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center p-4">
        <div className="lg-modal max-w-md w-full text-center">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-red-500/10 flex items-center justify-center">
            <svg className="w-8 h-8 text-red-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </div>
          <h2 className="text-lg font-bold text-[#f9fafb] mb-2">报名失败</h2>
          <p className="text-sm text-[#9ca3af]">{error}</p>
          <button onClick={() => router.push('/tournaments')} className="mt-6 px-4 py-2 bg-[#f59e0b] text-[#0f1117] rounded-lg text-sm font-medium hover:bg-[#d97706] transition-colors">
            返回赛事列表
          </button>
        </div>
      </div>
    );
  }

  if (success) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center p-4">
        <div className="lg-modal max-w-md w-full text-center">
          <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-green-500/10 flex items-center justify-center">
            <svg className="w-8 h-8 text-green-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-lg font-bold text-[#f9fafb] mb-2">报名成功</h2>
          <p className="text-sm text-[#9ca3af] mb-4">你已成功报名「{tournament.title}」</p>
          <p className="text-xs text-[#6b7280] mb-6">请等待管理员确认名单，赛事开始前会通知你。</p>
          <button onClick={() => router.push(`/tournaments/${tournament.id}`)} className="px-4 py-2 bg-[#f59e0b] text-[#0f1117] rounded-lg text-sm font-medium hover:bg-[#d97706] transition-colors">
            查看赛事详情
          </button>
        </div>
      </div>
    );
  }

  const isTeam = tournament.tournament_type === 'team';
  const teamSizeMin = tournament.team_size_min || 2;
  const teamSizeMax = tournament.team_size_max || 5;

  return (
    <div className="min-h-screen bg-[#0f1117] py-8 px-4">
      <div className="max-w-lg mx-auto">
        {/* Header */}
        <div className="lg-card rounded-xl p-6 mb-4">
          <div className="flex items-center gap-3 mb-3">
            <span className="text-2xl">{tournament.game_icon}</span>
            <div>
              <h1 className="text-lg font-bold text-[#f9fafb]">{tournament.title}</h1>
              <p className="text-xs text-[#9ca3af]">赛事报名</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="px-2 py-1 bg-[#23272f] rounded-full text-[#9ca3af]">
              {isTeam ? `团队赛 (${teamSizeMin}-${teamSizeMax}人/队)` : '单人赛'}
            </span>
            <span className="px-2 py-1 bg-[#23272f] rounded-full text-[#9ca3af]">
              {tournament.format_name || tournament.format}
            </span>
            {tournament.prize_pool && (
              <span className="px-2 py-1 bg-amber-500/10 rounded-full text-amber-400">
                奖池: {tournament.prize_pool}
              </span>
            )}
          </div>
          {tournament.description && (
            <p className="mt-3 text-sm text-[#9ca3af] line-clamp-3">{tournament.description}</p>
          )}
        </div>

        {/* Registration Form */}
        <div className="lg-card rounded-xl p-6">
          <h2 className="text-sm font-medium text-[#f9fafb] mb-4">报名信息</h2>

          {isTeam && (
            <div className="mb-4">
              <label className="block text-xs text-[#9ca3af] mb-1.5">队伍名称 *</label>
              <input
                type="text"
                value={teamName}
                onChange={e => setTeamName(e.target.value)}
                className="w-full lg-input rounded-lg px-3 py-2 text-sm"
                placeholder="输入队伍名称"
              />
            </div>
          )}

          <div className="mb-4">
            <label className="block text-xs text-[#9ca3af] mb-1.5">游戏账号ID *</label>
            <input
              type="text"
              value={gameAccountId}
              onChange={e => setGameAccountId(e.target.value)}
              className="w-full lg-input rounded-lg px-3 py-2 text-sm"
              placeholder="你的游戏内ID"
            />
          </div>

          {isTeam && (
            <div className="mb-4">
              <label className="block text-xs text-[#9ca3af] mb-1.5">
                队员信息 (至少 {teamSizeMin} 人，最多 {teamSizeMax} 人)
              </label>
              <div className="space-y-2">
                {members.map((m, i) => (
                  <div key={i} className="flex gap-2">
                    <input
                      type="text"
                      value={m.nickname}
                      onChange={e => {
                        const next = [...members];
                        next[i] = { ...next[i], nickname: e.target.value };
                        setMembers(next);
                      }}
                      className="flex-1 lg-input rounded-lg px-3 py-2 text-sm"
                      placeholder={`队员${i + 1} 昵称`}
                    />
                    <input
                      type="text"
                      value={m.game_id}
                      onChange={e => {
                        const next = [...members];
                        next[i] = { ...next[i], game_id: e.target.value };
                        setMembers(next);
                      }}
                      className="flex-1 lg-input rounded-lg px-3 py-2 text-sm"
                      placeholder="游戏ID"
                    />
                  </div>
                ))}
                {members.length < teamSizeMax && (
                  <button
                    onClick={() => setMembers([...members, { nickname: '', game_id: '' }])}
                    className="w-full py-2 border border-dashed border-[#2d323c] rounded-lg text-xs text-[#9ca3af] hover:border-[#f59e0b] hover:text-[#f59e0b] transition-colors"
                  >
                    + 添加队员
                  </button>
                )}
              </div>
            </div>
          )}

          {tournament.rules && (
            <div className="mb-4 p-3 bg-[#0f1117] rounded-lg border border-[#23272f]">
              <p className="text-xs text-[#9ca3af] font-medium mb-1">赛事规则</p>
              <p className="text-xs text-[#6b7280] whitespace-pre-wrap line-clamp-5">{tournament.rules}</p>
            </div>
          )}

          <button
            onClick={handleSubmit}
            disabled={submitting}
            className="w-full py-3 bg-[#f59e0b] text-[#0f1117] rounded-lg text-sm font-bold hover:bg-[#d97706] transition-colors disabled:opacity-50"
          >
            {submitting ? '提交中...' : '确认报名'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function TournamentRegisterPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <div className="animate-spin w-8 h-8 border-2 border-[#f59e0b] border-t-transparent rounded-full" />
      </div>
    }>
      <RegisterForm />
    </Suspense>
  );
}
