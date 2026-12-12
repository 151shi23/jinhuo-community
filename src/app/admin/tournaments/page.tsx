'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';
import {
  FORMAT_LIST, FORMAT_NAMES, STATUS_NAMES, autoSelectFormat,
  GAME_BO_CONSTRAINTS,
  type TournamentFormat,
} from '@/lib/tournament/engine';
import GameRulesConfig from '@/components/tournament/GameRulesConfig';
import BracketBuilder from '@/components/tournament/BracketBuilder';
import TournamentPoster from '@/components/tournament/TournamentPoster';
import KDACard, { type KDAStats } from '@/components/tournament/KDACard';

// Types
interface Tournament {
  id: number; title: string; description: string; game_id: number;
  game_name: string; game_icon: string; format: string; status: string;
  max_participants: number; min_participants: number; start_time: string;
  end_time: string; registration_deadline: string; rules: string;
  prize_pool: string; cover_image: string; is_featured: boolean;
  betting_enabled: boolean; auto_format: boolean; group_size: number;
  best_of: number; third_place_match: boolean; participant_count: number;
  match_count: number; created_at: string;
  tournament_type: string; team_size_min: number; team_size_max: number;
  team_source: string; registration_url: string; roster_locked: boolean;
  game_rules: string; bracket_mode: string; spectator_mode: string;
  spectator_delay_seconds: number; account_region: string;
  mvp_vote_hours: number; custom_badges: string;
}
interface Game { id: number; name: string; display_name: string; icon: string; description: string; is_active: boolean; }
interface Participant {
  id: number; user_id: number; nickname: string; email: string; avatar_url: string;
  seed: number; group_label: string; status: string; wins: number; losses: number;
  draws: number; points: number; team_name: string; team_logo: string;
  team_id: number; is_captain: boolean; game_account_id: string;
}
interface Match {
  id: number; round: number; match_number: number; stage: string;
  group_label: string; participant1_id: number; participant2_id: number;
  winner_id: number; score1: number; score2: number; status: string;
  scheduled_at: string; best_of: number; is_third_place: boolean;
  bracket_position: number; p1_nickname: string; p1_avatar: string;
  p2_nickname: string; p2_avatar: string;
}

const WIZARD_STEPS = [
  { key: 'basic', label: '基本信息', icon: 'M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z' },
  { key: 'type', label: '赛事类型', icon: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z' },
  { key: 'format', label: '赛制配置', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2' },
  { key: 'rules', label: '游戏规则', icon: 'M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253' },
  { key: 'teams', label: '队伍管理', icon: 'M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z' },
  { key: 'extras', label: '附加设置', icon: 'M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z' },
];

export default function AdminTournamentsPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<'list' | 'wizard' | 'manage'>('list');
  const [selectedTournament, setSelectedTournament] = useState<Tournament | null>(null);
  const [wizardStep, setWizardStep] = useState(0);
  const [editingId, setEditingId] = useState<number | null>(null);

  // Form state
  const [form, setForm] = useState({
    title: '', description: '', game_id: 0,
    tournament_type: 'solo' as 'solo' | 'team',
    team_size_min: 1, team_size_max: 1,
    max_participants: 16, min_participants: 2,
    format: 'single_elimination' as TournamentFormat,
    auto_format: true, group_size: 4, best_of: 1,
    third_place_match: true, bracket_mode: 'auto' as 'auto' | 'manual',
    start_time: '', end_time: '', registration_deadline: '',
    rules: '', prize_pool: '', cover_image: '',
    is_featured: false, betting_enabled: false,
    team_source: 'preset' as 'preset' | 'registration' | 'mixed',
    game_rules: '',
    spectator_mode: 'none' as 'none' | 'delayed' | 'full',
    spectator_delay_seconds: 0,
    account_region: '',
    mvp_vote_hours: 24,
    custom_badges: '',
  });

  const getToken = () => { const u = localStorage.getItem('user'); return u ? JSON.parse(u).token || '' : ''; };
  const authHeaders = () => ({ 'Content-Type': 'application/json', 'Authorization': `Bearer ${getToken()}` });

  const loadTournaments = useCallback(async () => {
    try { const r = await fetch('/api/admin/tournaments', { headers: authHeaders() }); const d = await r.json(); if (d.success) setTournaments(d.tournaments || []); } catch (e) { console.error(e); }
  }, []);
  const loadGames = useCallback(async () => {
    try {
      // 使用公共 API（不需要认证，更可靠）
      const r = await fetch('/api/tournaments/games');
      if (r.ok) {
        const d = await r.json();
        if (d.success && d.games && d.games.length > 0) {
          setGames(d.games);
          return;
        }
      }
      // 回退到管理员 API
      const r2 = await fetch('/api/admin/tournaments/games', { headers: authHeaders() });
      if (r2.ok) {
        const d = await r2.json();
        if (d.success && d.games) setGames(d.games);
      }
    } catch (e) { console.error('加载游戏列表失败:', e); }
  }, []);

  useEffect(() => {
    const u = localStorage.getItem('user');
    if (!u) { router.push('/login'); return; }
    const ud = JSON.parse(u);
    if (!ADMIN_EMAILS.includes(ud.email)) { router.push('/store'); return; }
    setUser(ud); loadTournaments(); loadGames();
  }, [router, loadTournaments, loadGames]);
  useEffect(() => { setLoading(false); }, []);

  // Game constraints
  const selectedGame = games.find(g => g.id === form.game_id);
  const gameName = selectedGame?.name || '';
  const boConstraint = GAME_BO_CONSTRAINTS[gameName];

  // Auto-adjust max participants based on type
  useEffect(() => {
    if (form.tournament_type === 'solo') {
      setForm(f => ({ ...f, max_participants: Math.min(f.max_participants, 16), team_size_min: 1, team_size_max: 1 }));
    } else {
      setForm(f => ({ ...f, max_participants: Math.min(f.max_participants, 5) }));
    }
  }, [form.tournament_type]);

  // Auto-adjust BO based on game
  useEffect(() => {
    if (boConstraint && !boConstraint.options.includes(form.best_of)) {
      setForm(f => ({ ...f, best_of: boConstraint.options[0] }));
    }
  }, [form.game_id, boConstraint]);

  const resetForm = () => {
    setForm({
      title: '', description: '', game_id: 0,
      tournament_type: 'solo', team_size_min: 1, team_size_max: 1,
      max_participants: 16, min_participants: 2,
      format: 'single_elimination', auto_format: true, group_size: 4,
      best_of: 1, third_place_match: true, bracket_mode: 'auto',
      start_time: '', end_time: '', registration_deadline: '',
      rules: '', prize_pool: '', cover_image: '',
      is_featured: false, betting_enabled: false,
      team_source: 'preset', game_rules: '',
      spectator_mode: 'none', spectator_delay_seconds: 0,
      account_region: '', mvp_vote_hours: 24, custom_badges: '',
    });
    setWizardStep(0);
    setEditingId(null);
  };

  const handleSubmit = async () => {
    if (!form.title) { alert('请填写赛事标题'); return; }
    if (!form.game_id) { alert('请选择游戏'); return; }
    try {
      const url = editingId ? `/api/admin/tournaments/${editingId}` : '/api/admin/tournaments';
      const method = editingId ? 'PUT' : 'POST';
      const r = await fetch(url, { method, headers: authHeaders(), body: JSON.stringify(form) });
      const d = await r.json();
      if (d.success) {
        alert(editingId ? '赛事更新成功' : '赛事创建成功');
        setView('list'); loadTournaments(); resetForm();
      } else alert(d.error || '操作失败');
    } catch { alert('操作失败'); }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('确定删除该赛事？所有相关数据将被清除。')) return;
    try { const r = await fetch(`/api/admin/tournaments/${id}`, { method: 'DELETE', headers: authHeaders() }); const d = await r.json(); if (d.success) { loadTournaments(); alert('删除成功'); } } catch { alert('删除失败'); }
  };

  const handleStatusChange = async (id: number, status: string) => {
    try { await fetch(`/api/admin/tournaments/${id}`, { method: 'PUT', headers: authHeaders(), body: JSON.stringify({ status }) }); loadTournaments(); } catch { alert('状态更新失败'); }
  };

  const openEdit = (t: Tournament) => {
    setForm({
      title: t.title, description: t.description || '', game_id: t.game_id,
      tournament_type: (t.tournament_type as 'solo' | 'team') || 'solo',
      team_size_min: t.team_size_min || 1, team_size_max: t.team_size_max || 1,
      max_participants: t.max_participants || 16, min_participants: t.min_participants || 2,
      format: (t.format as TournamentFormat) || 'single_elimination',
      auto_format: t.auto_format, group_size: t.group_size || 4,
      best_of: t.best_of || 1, third_place_match: t.third_place_match,
      bracket_mode: (t.bracket_mode as 'auto' | 'manual') || 'auto',
      start_time: t.start_time ? t.start_time.slice(0, 16) : '',
      end_time: t.end_time ? t.end_time.slice(0, 16) : '',
      registration_deadline: t.registration_deadline ? t.registration_deadline.slice(0, 16) : '',
      rules: t.rules || '', prize_pool: t.prize_pool || '', cover_image: t.cover_image || '',
      is_featured: t.is_featured, betting_enabled: t.betting_enabled,
      team_source: (t.team_source as 'preset' | 'registration' | 'mixed') || 'preset',
      game_rules: t.game_rules || '',
      spectator_mode: (t.spectator_mode as 'none' | 'delayed' | 'full') || 'none',
      spectator_delay_seconds: t.spectator_delay_seconds || 0,
      account_region: t.account_region || '',
      mvp_vote_hours: t.mvp_vote_hours || 24,
      custom_badges: t.custom_badges || '',
    });
    setEditingId(t.id);
    setWizardStep(0);
    setView('wizard');
  };

  if (loading) return <div className="min-h-screen bg-[#0f1117] flex items-center justify-center text-[#9ca3af]">加载中...</div>;

  return (
    <div className="min-h-screen bg-[#0f1117] text-[#e5e7eb]">
      {/* Header */}
      <div className="border-b border-[#23272f] px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => router.push('/admin/forum')} className="text-[#9ca3af] hover:text-white transition-colors">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
            </button>
            <h1 className="text-xl font-bold text-[#f9fafb]">赛事管理</h1>
            <span className="text-xs bg-[#23272f] text-[#9ca3af] px-2 py-0.5 rounded-full">{tournaments.length} 个赛事</span>
          </div>
          <div className="flex gap-2">
            <button onClick={() => { setView('list'); setSelectedTournament(null); }} className={`px-4 py-2 rounded-lg text-sm transition-colors ${view === 'list' ? 'bg-[#f59e0b] text-[#0f1117] font-medium' : 'bg-[#181b22] text-[#9ca3af] hover:text-white'}`}>赛事列表</button>
            <button onClick={() => { resetForm(); setView('wizard'); }} className={`px-4 py-2 rounded-lg text-sm transition-colors ${view === 'wizard' && !editingId ? 'bg-[#f59e0b] text-[#0f1117] font-medium' : 'bg-[#181b22] text-[#9ca3af] hover:text-white'}`}>创建赛事</button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto p-6">
        {view === 'list' && (
          <TournamentList
            tournaments={tournaments}
            onEdit={openEdit}
            onManage={(t) => { setSelectedTournament(t); setView('manage'); }}
            onDelete={handleDelete}
            onStatusChange={handleStatusChange}
          />
        )}
        {view === 'wizard' && (
          <WizardView
            step={wizardStep}
            setStep={setWizardStep}
            form={form}
            setForm={setForm}
            games={games}
            loadGames={loadGames}
            gameName={gameName}
            boConstraint={boConstraint}
            editingId={editingId}
            onSubmit={handleSubmit}
            onCancel={() => { setView('list'); resetForm(); }}
          />
        )}
        {view === 'manage' && selectedTournament && (
          <ManageView
            tournament={selectedTournament}
            authHeaders={authHeaders}
            onBack={() => { setView('list'); setSelectedTournament(null); loadTournaments(); }}
          />
        )}
      </div>
    </div>
  );
}

// ============================================================
// 赛事列表
// ============================================================
function TournamentList({ tournaments, onEdit, onManage, onDelete, onStatusChange }: {
  tournaments: Tournament[]; onEdit: (t: Tournament) => void; onManage: (t: Tournament) => void;
  onDelete: (id: number) => void; onStatusChange: (id: number, s: string) => void;
}) {
  const sc: Record<string, string> = { draft: 'bg-[#23272f] text-[#9ca3af]', registration: 'bg-emerald-500/20 text-emerald-400', upcoming: 'bg-blue-500/20 text-blue-400', ongoing: 'bg-amber-500/20 text-amber-400', completed: 'bg-[#23272f] text-[#6b7280]', cancelled: 'bg-red-500/20 text-red-400' };
  if (!tournaments.length) return (
    <div className="text-center py-20">
      <svg className="w-16 h-16 mx-auto text-[#2d323c] mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" /></svg>
      <p className="text-[#6b7280] text-sm">还没有创建任何赛事</p>
    </div>
  );
  return (
    <div className="space-y-3">
      {tournaments.map(t => (
        <div key={t.id} className="lg-card rounded-xl p-4 hover:border-[#2d323c] transition-colors">
          <div className="flex items-start justify-between">
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-lg">{t.game_icon}</span>
                <h3 className="font-bold text-[#f9fafb] truncate">{t.title}</h3>
                <span className={`text-xs px-2 py-0.5 rounded-full ${sc[t.status] || ''}`}>{STATUS_NAMES[t.status] || t.status}</span>
                {t.tournament_type === 'team' && <span className="text-xs bg-blue-500/20 text-blue-400 px-2 py-0.5 rounded-full">团队赛</span>}
                {t.roster_locked && <span className="text-xs bg-red-500/20 text-red-400 px-2 py-0.5 rounded-full">已锁定</span>}
                {t.is_featured && <span className="text-xs bg-amber-500/20 text-amber-400 px-2 py-0.5 rounded-full">精选</span>}
              </div>
              <div className="flex items-center gap-4 text-xs text-[#6b7280]">
                <span>{t.game_name}</span>
                <span>{FORMAT_NAMES[t.format] || t.format}</span>
                <span>{t.participant_count} 选手</span>
                <span>{t.match_count} 场比赛</span>
                <span>BO{t.best_of}</span>
                {t.prize_pool && <span className="text-amber-400">{t.prize_pool}</span>}
              </div>
            </div>
            <div className="flex items-center gap-2 ml-4">
              <select value={t.status} onChange={e => onStatusChange(t.id, e.target.value)} className="lg-input text-[#e5e7eb] text-xs rounded-lg px-2 py-1.5">
                {Object.entries(STATUS_NAMES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <button onClick={() => onEdit(t)} className="px-3 py-1.5 bg-[#23272f] text-[#9ca3af] text-xs rounded-lg hover:text-white transition-colors">编辑</button>
              <button onClick={() => onManage(t)} className="px-3 py-1.5 bg-[#f59e0b] text-[#0f1117] text-xs font-medium rounded-lg hover:bg-[#d97706] transition-colors">管理</button>
              <button onClick={() => onDelete(t.id)} className="px-3 py-1.5 bg-red-500/20 text-red-400 text-xs rounded-lg hover:bg-red-500/30 transition-colors">删除</button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

// ============================================================
// 分步向导
// ============================================================
function WizardView({ step, setStep, form, setForm, games, loadGames, gameName, boConstraint, editingId, onSubmit, onCancel }: {
  step: number; setStep: (s: number) => void; form: any; setForm: (f: any) => void;
  games: Game[]; loadGames: () => void; gameName: string; boConstraint: any; editingId: number | null;
  onSubmit: () => void; onCancel: () => void;
}) {
  const canNext = () => {
    if (step === 0) return !!form.title && !!form.game_id;
    if (step === 1) return form.tournament_type === 'solo' || (form.team_size_min >= 2 && form.team_size_max >= form.team_size_min);
    return true;
  };

  return (
    <div className="max-w-5xl mx-auto">
      {/* 步骤指示器 */}
      <div className="flex items-center justify-between mb-8">
        {WIZARD_STEPS.map((s, i) => (
          <div key={s.key} className="flex items-center">
            <button
              onClick={() => i <= step && setStep(i)}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors ${
                i === step ? 'bg-[#f59e0b] text-[#0f1117] font-medium' :
                i < step ? 'bg-[#23272f] text-[#f59e0b] cursor-pointer hover:bg-[#2d323c]' :
                'bg-[#181b22] text-[#6b7280] cursor-default'
              }`}
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={s.icon} /></svg>
              <span className="hidden sm:inline">{s.label}</span>
              <span className="sm:hidden">{i + 1}</span>
            </button>
            {i < WIZARD_STEPS.length - 1 && (
              <div className={`w-8 h-px mx-1 ${i < step ? 'bg-[#f59e0b]' : 'bg-[#23272f]'}`} />
            )}
          </div>
        ))}
      </div>

      {/* 步骤内容 */}
      <div className="lg-card rounded-xl p-6">
        {step === 0 && <StepBasic form={form} setForm={setForm} games={games} loadGames={loadGames} />}
        {step === 1 && <StepType form={form} setForm={setForm} />}
        {step === 2 && <StepFormat form={form} setForm={setForm} gameName={gameName} boConstraint={boConstraint} />}
        {step === 3 && <StepRules form={form} setForm={setForm} gameName={gameName} />}
        {step === 4 && <StepTeams form={form} setForm={setForm} />}
        {step === 5 && <StepExtras form={form} setForm={setForm} />}
      </div>

      {/* 底部按钮 */}
      <div className="flex justify-between mt-6">
        <button onClick={onCancel} className="px-4 py-2 bg-[#23272f] text-[#9ca3af] rounded-lg text-sm hover:text-white transition-colors">取消</button>
        <div className="flex gap-3">
          {step > 0 && (
            <button onClick={() => setStep(step - 1)} className="px-4 py-2 bg-[#23272f] text-[#9ca3af] rounded-lg text-sm hover:text-white transition-colors">上一步</button>
          )}
          {step < WIZARD_STEPS.length - 1 ? (
            <button onClick={() => canNext() && setStep(step + 1)} disabled={!canNext()} className="px-6 py-2 bg-[#f59e0b] text-[#0f1117] font-medium rounded-lg text-sm hover:bg-[#d97706] transition-colors disabled:opacity-50 disabled:cursor-not-allowed">下一步</button>
          ) : (
            <button onClick={onSubmit} className="px-6 py-2 bg-[#f59e0b] text-[#0f1117] font-medium rounded-lg text-sm hover:bg-[#d97706] transition-colors">{editingId ? '更新赛事' : '创建赛事'}</button>
          )}
        </div>
      </div>
    </div>
  );
}

// Step 1: 基本信息
function StepBasic({ form, setForm, games, loadGames }: { form: any; setForm: (f: any) => void; games: Game[]; loadGames: () => void }) {
  return (
    <div className="space-y-5">
      <h2 className="text-lg font-bold text-[#f9fafb]">基本信息</h2>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs text-[#9ca3af] mb-1.5">赛事标题 *</label>
          <input type="text" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} className="w-full lg-input rounded-lg px-3 py-2 text-sm" placeholder="例如：烬火杯王者荣耀争霸赛" />
        </div>
        <div>
          <label className="block text-xs text-[#9ca3af] mb-1.5">游戏 *</label>
          <select value={form.game_id} onChange={e => setForm({ ...form, game_id: parseInt(e.target.value) })} className="w-full lg-input rounded-lg px-3 py-2 text-sm">
            <option value={0}>选择游戏</option>
            {games.filter(g => g.is_active !== false).map(g => <option key={g.id} value={g.id}>{g.icon} {g.display_name}</option>)}
          </select>
          {games.length === 0 && (
            <div className="mt-1.5 p-2 bg-red-500/10 border border-red-500/20 rounded-lg">
              <p className="text-xs text-red-400">游戏数据为空</p>
              <button onClick={() => loadGames()} className="text-xs text-[#f59e0b] hover:underline mt-1">点击重新加载</button>
            </div>
          )}
        </div>
      </div>
      <div>
        <label className="block text-xs text-[#9ca3af] mb-1.5">赛事描述</label>
        <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} rows={3} className="w-full lg-input rounded-lg px-3 py-2 text-sm resize-none" placeholder="赛事简介..." />
      </div>
      <div className="grid grid-cols-3 gap-4">
        <div>
          <label className="block text-xs text-[#9ca3af] mb-1.5">报名截止</label>
          <input type="datetime-local" value={form.registration_deadline} onChange={e => setForm({ ...form, registration_deadline: e.target.value })} className="w-full lg-input rounded-lg px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-xs text-[#9ca3af] mb-1.5">开始时间</label>
          <input type="datetime-local" value={form.start_time} onChange={e => setForm({ ...form, start_time: e.target.value })} className="w-full lg-input rounded-lg px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-xs text-[#9ca3af] mb-1.5">结束时间</label>
          <input type="datetime-local" value={form.end_time} onChange={e => setForm({ ...form, end_time: e.target.value })} className="w-full lg-input rounded-lg px-3 py-2 text-sm" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs text-[#9ca3af] mb-1.5">奖池</label>
          <input type="text" value={form.prize_pool} onChange={e => setForm({ ...form, prize_pool: e.target.value })} className="w-full lg-input rounded-lg px-3 py-2 text-sm" placeholder="例如：10000积分" />
        </div>
        <div>
          <label className="block text-xs text-[#9ca3af] mb-1.5">封面图URL</label>
          <input type="text" value={form.cover_image} onChange={e => setForm({ ...form, cover_image: e.target.value })} className="w-full lg-input rounded-lg px-3 py-2 text-sm" placeholder="https://..." />
        </div>
      </div>
    </div>
  );
}

// Step 2: 赛事类型
function StepType({ form, setForm }: { form: any; setForm: (f: any) => void }) {
  return (
    <div className="space-y-5">
      <h2 className="text-lg font-bold text-[#f9fafb]">赛事类型</h2>
      <div className="grid grid-cols-2 gap-4">
        <button onClick={() => setForm({ ...form, tournament_type: 'solo', max_participants: Math.min(form.max_participants, 16) })}
          className={`p-4 rounded-xl border text-left transition-colors ${form.tournament_type === 'solo' ? 'bg-amber-500/10 border-[#f59e0b] text-[#f59e0b]' : 'bg-[#0f1117] border-[#2d323c] text-[#9ca3af] hover:border-[#f59e0b]'}`}>
          <div className="text-base font-bold mb-1">单人赛</div>
          <div className="text-xs opacity-70">每队固定1人，上限16队</div>
        </button>
        <button onClick={() => setForm({ ...form, tournament_type: 'team', max_participants: Math.min(form.max_participants, 5), team_size_min: Math.max(form.team_size_min, 2) })}
          className={`p-4 rounded-xl border text-left transition-colors ${form.tournament_type === 'team' ? 'bg-amber-500/10 border-[#f59e0b] text-[#f59e0b]' : 'bg-[#0f1117] border-[#2d323c] text-[#9ca3af] hover:border-[#f59e0b]'}`}>
          <div className="text-base font-bold mb-1">团队赛</div>
          <div className="text-xs opacity-70">每队2-10人，上限5队</div>
        </button>
      </div>

      {form.tournament_type === 'team' && (
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-[#9ca3af] mb-1.5">每队最少人数</label>
            <input type="number" value={form.team_size_min} onChange={e => setForm({ ...form, team_size_min: Math.max(2, parseInt(e.target.value) || 2) })} min={2} max={10} className="w-full lg-input rounded-lg px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs text-[#9ca3af] mb-1.5">每队最多人数</label>
            <input type="number" value={form.team_size_max} onChange={e => setForm({ ...form, team_size_max: Math.max(form.team_size_min, parseInt(e.target.value) || form.team_size_min) })} min={form.team_size_min} max={10} className="w-full lg-input rounded-lg px-3 py-2 text-sm" />
          </div>
        </div>
      )}

      <div>
        <label className="block text-xs text-[#9ca3af] mb-1.5">最大参赛{form.tournament_type === 'team' ? '队伍' : '选手'}数</label>
        <input type="number" value={form.max_participants}
          onChange={e => {
            const v = parseInt(e.target.value) || 2;
            const max = form.tournament_type === 'solo' ? 16 : 5;
            setForm({ ...form, max_participants: Math.min(v, max) });
          }}
          min={2} max={form.tournament_type === 'solo' ? 16 : 5}
          className="w-32 lg-input rounded-lg px-3 py-2 text-sm" />
        <span className="text-xs text-[#6b7280] ml-2">上限 {form.tournament_type === 'solo' ? 16 : 5}</span>
      </div>
    </div>
  );
}

// Step 3: 赛制配置
function StepFormat({ form, setForm, gameName, boConstraint }: { form: any; setForm: (f: any) => void; gameName: string; boConstraint: any }) {
  const rec = autoSelectFormat(form.max_participants);
  return (
    <div className="space-y-5">
      <h2 className="text-lg font-bold text-[#f9fafb]">赛制配置</h2>

      <div className="flex items-center gap-4 mb-4">
        <label className="flex items-center gap-2 text-sm text-[#9ca3af] cursor-pointer">
          <input type="checkbox" checked={form.auto_format} onChange={e => setForm({ ...form, auto_format: e.target.checked, format: e.target.checked ? rec : form.format })} className="accent-[#f59e0b]" />
          自动选择赛制
        </label>
        {form.auto_format && <span className="text-xs text-amber-400">推荐: {FORMAT_NAMES[rec]}</span>}
      </div>

      <div className="grid grid-cols-2 gap-3">
        {FORMAT_LIST.map(f => (
          <button key={f.key} onClick={() => !form.auto_format && setForm({ ...form, format: f.key })}
            disabled={form.auto_format}
            className={`p-3 rounded-lg border text-left transition-colors ${
              form.format === f.key ? 'bg-amber-500/10 border-[#f59e0b] text-[#f59e0b]' :
              'bg-[#0f1117] border-[#2d323c] text-[#9ca3af] hover:border-[#f59e0b]'
            } ${form.auto_format ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}>
            <div className="text-sm font-medium">{f.name}</div>
            <div className="text-[10px] mt-0.5 opacity-70">{f.description}</div>
            <div className="text-[10px] mt-1 text-[#6b7280]">适用: {f.recommendedRange}</div>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div>
          <label className="block text-xs text-[#9ca3af] mb-1.5">BO (局数)</label>
          <select value={form.best_of} onChange={e => setForm({ ...form, best_of: parseInt(e.target.value) })} className="w-full lg-input rounded-lg px-3 py-2 text-sm">
            {(boConstraint ? boConstraint.options : [1, 3, 5, 7]).map((n: number) => (
              <option key={n} value={n}>BO{n}</option>
            ))}
          </select>
          {boConstraint && <p className="text-[10px] text-[#6b7280] mt-1">{boConstraint.label}</p>}
        </div>
        <div>
          <label className="block text-xs text-[#9ca3af] mb-1.5">排赛模式</label>
          <select value={form.bracket_mode} onChange={e => setForm({ ...form, bracket_mode: e.target.value })} className="w-full lg-input rounded-lg px-3 py-2 text-sm">
            <option value="auto">自动生成</option>
            <option value="manual">手动排赛（可视化）</option>
          </select>
        </div>
        <div className="flex items-end">
          <label className="flex items-center gap-2 text-sm text-[#9ca3af] cursor-pointer">
            <input type="checkbox" checked={form.third_place_match} onChange={e => setForm({ ...form, third_place_match: e.target.checked })} className="accent-[#f59e0b]" />
            季军赛
          </label>
        </div>
      </div>

      {form.format === 'group_knockout' && (
        <div>
          <label className="block text-xs text-[#9ca3af] mb-1.5">小组人数</label>
          <input type="number" value={form.group_size} onChange={e => setForm({ ...form, group_size: parseInt(e.target.value) || 4 })} min={2} max={8} className="w-24 lg-input rounded-lg px-3 py-2 text-sm" />
        </div>
      )}
    </div>
  );
}

// Step 4: 游戏规则
function StepRules({ form, setForm, gameName }: { form: any; setForm: (f: any) => void; gameName: string }) {
  return (
    <div className="space-y-5">
      <h2 className="text-lg font-bold text-[#f9fafb]">游戏规则</h2>

      <GameRulesConfig gameName={gameName} rules={form.game_rules} onChange={(r) => setForm({ ...form, game_rules: r })} />

      <div className="border-t border-[#23272f] pt-4">
        <h3 className="text-sm font-medium text-[#f9fafb] mb-3">通用配置</h3>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-[#9ca3af] mb-1.5">观战模式</label>
            <select value={form.spectator_mode} onChange={e => setForm({ ...form, spectator_mode: e.target.value })} className="w-full lg-input rounded-lg px-3 py-2 text-sm">
              <option value="none">不开放观战</option>
              <option value="delayed">延迟观战</option>
              <option value="full">全局观战/上帝视角</option>
            </select>
          </div>
          {form.spectator_mode === 'delayed' && (
            <div>
              <label className="block text-xs text-[#9ca3af] mb-1.5">延迟秒数</label>
              <input type="number" value={form.spectator_delay_seconds} onChange={e => setForm({ ...form, spectator_delay_seconds: parseInt(e.target.value) || 0 })} min={0} max={300} className="w-full lg-input rounded-lg px-3 py-2 text-sm" />
            </div>
          )}
        </div>
        <div className="mt-3">
          <label className="block text-xs text-[#9ca3af] mb-1.5">参赛账号/服务器锁定</label>
          <input type="text" value={form.account_region} onChange={e => setForm({ ...form, account_region: e.target.value })} placeholder="如：王者荣耀微信区 / 三角洲行动国服" className="w-full lg-input rounded-lg px-3 py-2 text-sm" />
        </div>
      </div>

      <div>
        <label className="block text-xs text-[#9ca3af] mb-1.5">赛事规则（自由编辑，游戏规则会自动合并）</label>
        <textarea value={form.rules} onChange={e => setForm({ ...form, rules: e.target.value })} rows={4} className="w-full lg-input rounded-lg px-3 py-2 text-sm resize-none" placeholder="补充赛事规则..." />
      </div>
    </div>
  );
}

// Step 5: 队伍管理
function StepTeams({ form, setForm }: { form: any; setForm: (f: any) => void }) {
  return (
    <div className="space-y-5">
      <h2 className="text-lg font-bold text-[#f9fafb]">队伍来源管理</h2>

      <div className="grid grid-cols-3 gap-3">
        {[
          { key: 'preset', name: '纯预设', desc: '后台手动录入个人/战队信息' },
          { key: 'registration', name: '纯报名', desc: '生成唯一URL，外部表单报名' },
          { key: 'mixed', name: '混合模式', desc: '预设+报名动态累计' },
        ].map(opt => (
          <button key={opt.key} onClick={() => setForm({ ...form, team_source: opt.key })}
            className={`p-3 rounded-lg border text-left transition-colors ${
              form.team_source === opt.key ? 'bg-amber-500/10 border-[#f59e0b] text-[#f59e0b]' :
              'bg-[#0f1117] border-[#2d323c] text-[#9ca3af] hover:border-[#f59e0b]'
            }`}>
            <div className="text-sm font-medium">{opt.name}</div>
            <div className="text-[10px] mt-0.5 opacity-70">{opt.desc}</div>
          </button>
        ))}
      </div>

      {(form.team_source === 'registration' || form.team_source === 'mixed') && (
        <div className="lg-soft rounded-lg p-4">
          <h4 className="text-sm font-medium text-[#f9fafb] mb-2">报名链接配置</h4>
          <p className="text-xs text-[#6b7280] mb-3">创建赛事后系统将自动生成唯一报名URL。报名表单会实时校验人数，满员后链接自动关闭。</p>
          <div className="flex items-center gap-2">
            <div className="flex-1 bg-[#181b22] rounded-lg px-3 py-2 text-xs text-[#9ca3af] border border-[#23272f]">
              {form.registration_url || '创建后自动生成'}
            </div>
          </div>
        </div>
      )}

      <div className="lg-soft rounded-lg p-4">
        <h4 className="text-sm font-medium text-[#f9fafb] mb-2">名单确认与锁定</h4>
        <p className="text-xs text-[#6b7280]">名单经管理员点击"确认"后即刻永久锁定。锁定期间队长、队员、Logo均不可变更。整届赛事人员固定，若赛前人员缺阵，该队本场比赛自动判负/弃权。</p>
      </div>
    </div>
  );
}

// Step 6: 附加设置
function StepExtras({ form, setForm }: { form: any; setForm: (f: any) => void }) {
  return (
    <div className="space-y-5">
      <h2 className="text-lg font-bold text-[#f9fafb]">附加设置</h2>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs text-[#9ca3af] mb-1.5">MVP投票时长窗口（小时）</label>
          <input type="number" value={form.mvp_vote_hours} onChange={e => setForm({ ...form, mvp_vote_hours: parseInt(e.target.value) || 24 })} min={1} max={168} className="w-full lg-input rounded-lg px-3 py-2 text-sm" />
        </div>
        <div>
          <label className="block text-xs text-[#9ca3af] mb-1.5">成员可用时间段收集</label>
          <input type="text" value="" placeholder="如：工作日 19:00-23:00" className="w-full lg-input rounded-lg px-3 py-2 text-sm" />
        </div>
      </div>

      <div>
        <label className="block text-xs text-[#9ca3af] mb-1.5">自定义徽章（冠/亚/季军，JSON格式）</label>
        <textarea value={form.custom_badges} onChange={e => setForm({ ...form, custom_badges: e.target.value })} rows={3} className="w-full lg-input rounded-lg px-3 py-2 text-sm resize-none font-mono text-xs" placeholder='{"champion":"🏆","runner_up":"🥈","third":"🥉"}' />
      </div>

      <div className="flex items-center gap-6">
        <label className="flex items-center gap-2 text-sm text-[#9ca3af] cursor-pointer">
          <input type="checkbox" checked={form.is_featured} onChange={e => setForm({ ...form, is_featured: e.target.checked })} className="accent-[#f59e0b]" />
          精选赛事
        </label>
        <label className="flex items-center gap-2 text-sm text-[#9ca3af] cursor-pointer">
          <input type="checkbox" checked={form.betting_enabled} onChange={e => setForm({ ...form, betting_enabled: e.target.checked })} className="accent-[#f59e0b]" />
          启用押注
        </label>
      </div>
    </div>
  );
}

// ============================================================
// 管理视图
// ============================================================
function ManageView({ tournament, authHeaders, onBack }: {
  tournament: Tournament; authHeaders: () => Record<string, string>; onBack: () => void;
}) {
  const [tab, setTab] = useState<'info' | 'participants' | 'matches' | 'bracket' | 'betting' | 'news' | 'poster' | 'kda'>('info');
  const tabs = [
    { key: 'info', label: '基本信息' },
    { key: 'participants', label: '选手管理' },
    { key: 'matches', label: '赛程管理' },
    { key: 'bracket', label: '可视化排赛' },
    { key: 'betting', label: '押注配置' },
    { key: 'news', label: '赛事动态' },
    { key: 'poster', label: '宣传海报' },
    { key: 'kda', label: 'KDA战绩' },
  ];

  return (
    <div>
      <div className="flex items-center gap-3 mb-4">
        <button onClick={onBack} className="text-[#9ca3af] hover:text-white transition-colors">
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" /></svg>
        </button>
        <h2 className="text-lg font-bold text-[#f9fafb]">{tournament.title}</h2>
        <span className="text-xs bg-[#23272f] text-[#9ca3af] px-2 py-0.5 rounded-full">{tournament.game_icon} {tournament.game_name}</span>
        {tournament.roster_locked && <span className="text-xs bg-red-500/20 text-red-400 px-2 py-0.5 rounded-full">名单已锁定</span>}
      </div>

      <div className="flex gap-1 mb-6 bg-[#181b22] rounded-lg p-1 border border-[#23272f] overflow-x-auto">
        {tabs.map(t => (
          <button key={t.key} onClick={() => setTab(t.key as any)}
            className={`px-3 py-2 rounded-md text-sm transition-colors whitespace-nowrap ${tab === t.key ? 'bg-[#f59e0b] text-[#0f1117] font-medium' : 'text-[#9ca3af] hover:text-white'}`}>
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'info' && <ManageInfo tournament={tournament} />}
      {tab === 'participants' && <ManageParticipants tournamentId={tournament.id} authHeaders={authHeaders} rosterLocked={tournament.roster_locked} tournamentType={tournament.tournament_type} />}
      {tab === 'matches' && <ManageMatches tournament={tournament} authHeaders={authHeaders} />}
      {tab === 'bracket' && <ManageBracket tournament={tournament} authHeaders={authHeaders} />}
      {tab === 'betting' && <ManageBetting tournamentId={tournament.id} authHeaders={authHeaders} />}
      {tab === 'news' && <ManageNews tournamentId={tournament.id} authHeaders={authHeaders} />}
      {tab === 'poster' && <ManagePoster tournament={tournament} authHeaders={authHeaders} />}
      {tab === 'kda' && <ManageKDA tournamentId={tournament.id} tournamentTitle={tournament.title} authHeaders={authHeaders} />}
    </div>
  );
}

function ManageInfo({ tournament }: { tournament: Tournament }) {
  const [copied, setCopied] = useState(false);
  const regUrl = tournament.registration_url
    ? `${typeof window !== 'undefined' ? window.location.origin : ''}/tournaments/register?t=${tournament.registration_url}`
    : '';

  const copyRegUrl = () => {
    if (regUrl) {
      navigator.clipboard.writeText(regUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="lg-card rounded-xl p-6">
      <h3 className="text-sm font-medium text-[#f9fafb] mb-4">赛事信息</h3>
      <div className="grid grid-cols-2 gap-4 text-sm">
        <div><span className="text-[#6b7280]">类型：</span>{tournament.tournament_type === 'team' ? '团队赛' : '单人赛'}</div>
        <div><span className="text-[#6b7280]">赛制：</span>{FORMAT_NAMES[tournament.format]}</div>
        <div><span className="text-[#6b7280]">状态：</span>{STATUS_NAMES[tournament.status]}</div>
        <div><span className="text-[#6b7280]">选手：</span>{tournament.participant_count} / {tournament.max_participants || '不限'}</div>
        <div><span className="text-[#6b7280]">BO：</span>BO{tournament.best_of}</div>
        <div><span className="text-[#6b7280]">排赛：</span>{tournament.bracket_mode === 'manual' ? '手动排赛' : '自动生成'}</div>
        <div><span className="text-[#6b7280]">押注：</span>{tournament.betting_enabled ? '已启用' : '未启用'}</div>
        <div><span className="text-[#6b7280]">观战：</span>{tournament.spectator_mode === 'none' ? '不开放' : tournament.spectator_mode === 'delayed' ? `延迟${tournament.spectator_delay_seconds}秒` : '全局观战'}</div>
        {tournament.account_region && <div><span className="text-[#6b7280]">服务器：</span>{tournament.account_region}</div>}
        {tournament.prize_pool && <div><span className="text-[#6b7280]">奖池：</span><span className="text-amber-400">{tournament.prize_pool}</span></div>}
        {tournament.start_time && <div><span className="text-[#6b7280]">开始：</span>{new Date(tournament.start_time).toLocaleString('zh-CN')}</div>}
        <div><span className="text-[#6b7280]">队伍来源：</span>{tournament.team_source === 'preset' ? '纯预设' : tournament.team_source === 'registration' ? '纯报名' : '混合模式'}</div>
        <div><span className="text-[#6b7280]">名单锁定：</span>{tournament.roster_locked ? <span className="text-red-400">已锁定</span> : <span className="text-green-400">未锁定</span>}</div>
      </div>

      {/* 报名链接 */}
      {(tournament.team_source === 'registration' || tournament.team_source === 'mixed') && regUrl && (
        <div className="mt-4 pt-4 border-t border-[#23272f]">
          <h4 className="text-xs text-[#6b7280] mb-2">报名链接（可分享给用户）</h4>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={regUrl}
              className="flex-1 lg-input rounded-lg px-3 py-2 text-xs text-[#e5e7eb] font-mono"
            />
            <button
              onClick={copyRegUrl}
              className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors ${copied ? 'bg-green-500/20 text-green-400' : 'bg-[#f59e0b] text-[#0f1117] hover:bg-[#d97706]'}`}
            >
              {copied ? '已复制' : '复制'}
            </button>
          </div>
        </div>
      )}

      {tournament.rules && <div className="mt-4 pt-4 border-t border-[#23272f]"><h4 className="text-xs text-[#6b7280] mb-2">赛事规则</h4><p className="text-sm text-[#9ca3af] whitespace-pre-wrap">{tournament.rules}</p></div>}
    </div>
  );
}

function ManageParticipants({ tournamentId, authHeaders, rosterLocked, tournamentType }: {
  tournamentId: number; authHeaders: () => Record<string, string>; rosterLocked: boolean; tournamentType: string;
}) {
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [searchUser, setSearchUser] = useState('');
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [newTeamName, setNewTeamName] = useState('');
  const [newGameId, setNewGameId] = useState('');

  const load = useCallback(async () => {
    try { const r = await fetch(`/api/admin/tournaments/${tournamentId}/participants`, { headers: authHeaders() }); const d = await r.json(); if (d.success) setParticipants(d.participants || []); } catch (e) { console.error(e); } finally { setLoading(false); }
  }, [tournamentId]);
  useEffect(() => { load(); }, [load]);

  const search = async () => {
    if (!searchUser.trim()) return;
    try { const r = await fetch(`/api/search/users?q=${encodeURIComponent(searchUser)}`, { headers: authHeaders() }); const d = await r.json(); setSearchResults(d.users || []); } catch { console.error('搜索失败'); }
  };

  const add = async (uid: number) => {
    if (rosterLocked) { alert('名单已锁定，无法添加'); return; }
    try {
      const r = await fetch(`/api/admin/tournaments/${tournamentId}/participants`, {
        method: 'POST', headers: authHeaders(),
        body: JSON.stringify({ user_id: uid, team_name: newTeamName || undefined, game_account_id: newGameId || undefined })
      });
      const d = await r.json();
      if (d.success) { load(); setSearchResults([]); setSearchUser(''); } else alert(d.error);
    } catch { alert('添加失败'); }
  };

  const remove = async (uid: number) => {
    if (rosterLocked) { alert('名单已锁定，无法移除'); return; }
    if (!confirm('确定移除？')) return;
    try { await fetch(`/api/admin/tournaments/${tournamentId}/participants`, { method: 'DELETE', headers: authHeaders(), body: JSON.stringify({ user_id: uid }) }); load(); } catch { alert('移除失败'); }
  };

  const lockRoster = async () => {
    if (!confirm('确认锁定名单？锁定后将无法修改。')) return;
    try {
      await fetch(`/api/admin/tournaments/${tournamentId}`, {
        method: 'PUT', headers: authHeaders(),
        body: JSON.stringify({ roster_locked: true })
      });
      alert('名单已锁定');
    } catch { alert('锁定失败'); }
  };

  return (
    <div className="space-y-4">
      <div className="lg-card rounded-xl p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-medium text-[#f9fafb]">添加选手</h3>
          {!rosterLocked && (
            <button onClick={lockRoster} className="px-3 py-1.5 bg-red-500/20 text-red-400 text-xs rounded-lg hover:bg-red-500/30">
              确认并锁定名单
            </button>
          )}
          {rosterLocked && <span className="text-xs text-red-400 bg-red-500/20 px-2 py-1 rounded-full">名单已锁定</span>}
        </div>
        {!rosterLocked && (
          <>
            <div className="flex gap-2 mb-2">
              <input type="text" value={searchUser} onChange={e => setSearchUser(e.target.value)} onKeyDown={e => e.key === 'Enter' && search()} className="flex-1 lg-input rounded-lg px-3 py-2 text-sm" placeholder="搜索用户昵称或邮箱..." />
              <button onClick={search} className="px-4 py-2 bg-[#f59e0b] text-[#0f1117] text-sm font-medium rounded-lg hover:bg-[#d97706]">搜索</button>
            </div>
            {tournamentType === 'team' && (
              <div className="flex gap-2 mb-2">
                <input type="text" value={newTeamName} onChange={e => setNewTeamName(e.target.value)} className="flex-1 lg-input rounded-lg px-3 py-2 text-sm" placeholder="战队名称（团队赛）" />
                <input type="text" value={newGameId} onChange={e => setNewGameId(e.target.value)} className="flex-1 lg-input rounded-lg px-3 py-2 text-sm" placeholder="游戏ID" />
              </div>
            )}
            {searchResults.length > 0 && (
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {searchResults.map((u: any) => (
                  <div key={u.id} className="flex items-center justify-between bg-[#0f1117] rounded-lg px-3 py-2">
                    <div className="flex items-center gap-2">
                      {u.avatar_url && <img src={u.avatar_url} alt="" className="w-6 h-6 rounded-full" />}
                      <span className="text-sm text-[#e5e7eb]">{u.nickname}</span>
                      <span className="text-xs text-[#6b7280]">{u.email}</span>
                    </div>
                    <button onClick={() => add(u.id)} className="text-xs text-[#f59e0b] hover:text-[#d97706]">添加</button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>

      <div className="lg-card rounded-xl p-4">
        <h3 className="text-sm font-medium text-[#f9fafb] mb-3">已添加选手 ({participants.length})</h3>
        {loading ? <p className="text-sm text-[#6b7280]">加载中...</p> : participants.length === 0 ? (
          <p className="text-sm text-[#6b7280]">还没有添加任何选手</p>
        ) : (
          <div className="space-y-2">
            {participants.map(p => (
              <div key={p.id} className="flex items-center justify-between bg-[#0f1117] rounded-lg px-3 py-2">
                <div className="flex items-center gap-3">
                  {p.avatar_url && <img src={p.avatar_url} alt="" className="w-8 h-8 rounded-full" />}
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm text-[#e5e7eb]">{p.nickname}</span>
                      {p.is_captain && <span className="text-[10px] bg-amber-500/20 text-amber-400 px-1.5 py-0.5 rounded">队长</span>}
                      {p.team_name && <span className="text-[10px] bg-blue-500/20 text-blue-400 px-1.5 py-0.5 rounded">{p.team_name}</span>}
                      <span className={`text-[10px] px-1.5 py-0.5 rounded ${
                        p.status === 'confirmed' ? 'bg-green-500/20 text-green-400' :
                        p.status === 'eliminated' ? 'bg-red-500/20 text-red-400' :
                        p.status === 'pending' ? 'bg-yellow-500/20 text-yellow-400' :
                        p.status === 'active' ? 'bg-blue-500/20 text-blue-400' :
                        'bg-[#23272f] text-[#9ca3af]'
                      }`}>
                        {p.status === 'confirmed' ? '已确认' : p.status === 'eliminated' ? '已淘汰' : p.status === 'pending' ? '待确认' : p.status === 'active' ? '参赛中' : p.status === 'withdrawn' ? '已退赛' : p.status}
                      </span>
                    </div>
                    <div className="text-xs text-[#6b7280]">
                      {p.game_account_id && <span>游戏ID: {p.game_account_id} | </span>}
                      {p.wins}胜 {p.losses}负 {p.draws}平 | {p.points}分
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {!rosterLocked && (
                    <select
                      value={p.status}
                      onChange={async (e) => {
                        try {
                          await fetch(`/api/admin/tournaments/${tournamentId}/participants`, {
                            method: 'POST', headers: authHeaders(),
                            body: JSON.stringify({ user_id: p.user_id, status: e.target.value, action: 'update_status' })
                          });
                          load();
                        } catch { alert('更新失败'); }
                      }}
                      className="lg-input rounded px-2 py-1 text-xs"
                    >
                      <option value="pending">待确认</option>
                      <option value="confirmed">已确认</option>
                      <option value="active">参赛中</option>
                      <option value="eliminated">已淘汰</option>
                      <option value="withdrawn">已退赛</option>
                    </select>
                  )}
                  {!rosterLocked && (
                    <button onClick={() => remove(p.user_id)} className="text-xs text-red-400 hover:text-red-300">移除</button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function ManageMatches({ tournament, authHeaders }: { tournament: Tournament; authHeaders: () => Record<string, string> }) {
  const [matches, setMatches] = useState<Match[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try { const r = await fetch(`/api/admin/tournaments/${tournament.id}/matches`, { headers: authHeaders() }); const d = await r.json(); if (d.success) setMatches(d.matches || []); } catch (e) { console.error(e); } finally { setLoading(false); }
  }, [tournament.id]);
  useEffect(() => { load(); }, [load]);

  const generateBracket = async () => {
    try {
      const r = await fetch(`/api/admin/tournaments/${tournament.id}/matches`, {
        method: 'POST', headers: authHeaders(),
        body: JSON.stringify({ action: 'generate' })
      });
      const d = await r.json();
      if (d.success) { load(); alert('赛程已生成'); } else alert(d.error);
    } catch { alert('生成失败'); }
  };

  const updateScore = async (matchId: number, score1: number, score2: number) => {
    try {
      await fetch(`/api/admin/tournaments/${tournament.id}/matches`, {
        method: 'PUT', headers: authHeaders(),
        body: JSON.stringify({ match_id: matchId, score1, score2, status: 'completed' })
      });
      load();
    } catch { alert('更新失败'); }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-[#f9fafb]">赛程管理</h3>
        <button onClick={generateBracket} className="px-4 py-2 bg-[#f59e0b] text-[#0f1117] text-sm font-medium rounded-lg hover:bg-[#d97706]">自动生成赛程</button>
      </div>

      {loading ? <p className="text-sm text-[#6b7280]">加载中...</p> : matches.length === 0 ? (
        <div className="lg-card rounded-xl p-8 text-center">
          <p className="text-sm text-[#6b7280]">还没有生成赛程</p>
          <p className="text-xs text-[#6b7280] mt-1">请先添加选手，然后点击"自动生成赛程"</p>
        </div>
      ) : (
        <div className="space-y-2">
          {matches.map(m => (
            <div key={m.id} className="lg-card rounded-lg p-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#6b7280]">R{m.round}</span>
                  <span className="text-xs bg-[#23272f] text-[#9ca3af] px-1.5 py-0.5 rounded">{m.stage}</span>
                  {m.group_label && <span className="text-xs text-[#6b7280]">{m.group_label}</span>}
                </div>
                <span className={`text-xs px-2 py-0.5 rounded-full ${m.status === 'completed' ? 'bg-emerald-500/20 text-emerald-400' : m.status === 'ongoing' ? 'bg-amber-500/20 text-amber-400' : 'bg-[#23272f] text-[#6b7280]'}`}>
                  {m.status === 'completed' ? '已结束' : m.status === 'ongoing' ? '进行中' : '待开始'}
                </span>
              </div>
              <div className="flex items-center justify-between mt-2">
                <div className="flex items-center gap-2">
                  <span className={`text-sm ${m.winner_id === m.participant1_id ? 'text-[#f59e0b] font-medium' : 'text-[#e5e7eb]'}`}>{m.p1_nickname || '待定'}</span>
                  <span className="text-xs text-[#6b7280]">VS</span>
                  <span className={`text-sm ${m.winner_id === m.participant2_id ? 'text-[#f59e0b] font-medium' : 'text-[#e5e7eb]'}`}>{m.p2_nickname || '待定'}</span>
                </div>
                {m.status !== 'completed' && (
                  <div className="flex items-center gap-1">
                    <input type="number" value={m.score1} onChange={e => updateScore(m.id, parseInt(e.target.value) || 0, m.score2)} className="w-12 lg-input rounded px-2 py-1 text-xs text-[#e5e7eb] text-center focus:border-[#f59e0b] outline-none" min={0} />
                    <span className="text-xs text-[#6b7280]">:</span>
                    <input type="number" value={m.score2} onChange={e => updateScore(m.id, m.score1, parseInt(e.target.value) || 0)} className="w-12 lg-input rounded px-2 py-1 text-xs text-[#e5e7eb] text-center focus:border-[#f59e0b] outline-none" min={0} />
                  </div>
                )}
                {m.status === 'completed' && (
                  <span className="text-sm text-[#f59e0b] font-medium">{m.score1} : {m.score2}</span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ManageBracket({ tournament, authHeaders }: { tournament: Tournament; authHeaders: () => Record<string, string> }) {
  const [participants, setParticipants] = useState<any[]>([]);
  const [nodes, setNodes] = useState<any[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const r = await fetch(`/api/admin/tournaments/${tournament.id}/participants`, { headers: authHeaders() });
        const d = await r.json();
        if (d.success) setParticipants((d.participants || []).map((p: any) => ({ id: p.user_id, name: p.team_name || p.nickname, logo: p.team_logo || p.avatar_url || '' })));
      } catch (e) { console.error(e); }
    })();
  }, [tournament.id]);

  return (
    <div>
      <h3 className="text-sm font-medium text-[#f9fafb] mb-3">可视化排赛工作台</h3>
      <BracketBuilder
        teams={participants}
        nodes={nodes}
        onChange={setNodes}
        onSave={() => alert('排赛已保存')}
      />
    </div>
  );
}

function ManageBetting({ tournamentId, authHeaders }: { tournamentId: number; authHeaders: () => Record<string, string> }) {
  const [config, setConfig] = useState<any>(null);
  const [form, setForm] = useState({ enabled: false, min_amount: 10, max_amount: 10000, lock_minutes: 5, odds_mode: 'dynamic', currency_name: '积分' });

  useEffect(() => {
    (async () => {
      try { const r = await fetch(`/api/admin/tournaments/${tournamentId}/betting`, { headers: authHeaders() }); const d = await r.json(); if (d.success && d.config) { setConfig(d.config); setForm(d.config); } } catch (e) { console.error(e); }
    })();
  }, [tournamentId]);

  const save = async () => {
    try { const r = await fetch(`/api/admin/tournaments/${tournamentId}/betting`, { method: 'PUT', headers: authHeaders(), body: JSON.stringify(form) }); const d = await r.json(); if (d.success) alert('保存成功'); } catch { alert('保存失败'); }
  };

  return (
    <div className="lg-card rounded-xl p-6">
      <h3 className="text-sm font-medium text-[#f9fafb] mb-4">押注配置</h3>
      <div className="space-y-4">
        <label className="flex items-center gap-2 text-sm text-[#9ca3af] cursor-pointer">
          <input type="checkbox" checked={form.enabled} onChange={e => setForm({ ...form, enabled: e.target.checked })} className="accent-[#f59e0b]" />
          启用押注
        </label>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-xs text-[#9ca3af] mb-1.5">最小押注额</label>
            <input type="number" value={form.min_amount} onChange={e => setForm({ ...form, min_amount: parseInt(e.target.value) || 1 })} className="w-full lg-input rounded-lg px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs text-[#9ca3af] mb-1.5">最大押注额</label>
            <input type="number" value={form.max_amount} onChange={e => setForm({ ...form, max_amount: parseInt(e.target.value) || 100 })} className="w-full lg-input rounded-lg px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs text-[#9ca3af] mb-1.5">赛前锁定时间（分钟）</label>
            <input type="number" value={form.lock_minutes} onChange={e => setForm({ ...form, lock_minutes: parseInt(e.target.value) || 0 })} className="w-full lg-input rounded-lg px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs text-[#9ca3af] mb-1.5">赔率模式</label>
            <select value={form.odds_mode} onChange={e => setForm({ ...form, odds_mode: e.target.value })} className="w-full lg-input rounded-lg px-3 py-2 text-sm">
              <option value="dynamic">动态赔率</option>
              <option value="fixed">固定赔率</option>
            </select>
          </div>
        </div>
        <div>
          <label className="block text-xs text-[#9ca3af] mb-1.5">货币名称</label>
          <input type="text" value={form.currency_name} onChange={e => setForm({ ...form, currency_name: e.target.value })} className="w-full lg-input rounded-lg px-3 py-2 text-sm" />
        </div>
        <button onClick={save} className="px-4 py-2 bg-[#f59e0b] text-[#0f1117] text-sm font-medium rounded-lg hover:bg-[#d97706]">保存配置</button>
      </div>
    </div>
  );
}

function ManageNews({ tournamentId, authHeaders }: { tournamentId: number; authHeaders: () => Record<string, string> }) {
  const [news, setNews] = useState<any[]>([]);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [type, setType] = useState('announcement');

  const load = useCallback(async () => {
    try { const r = await fetch(`/api/admin/tournaments/${tournamentId}/news`, { headers: authHeaders() }); const d = await r.json(); if (d.success) setNews(d.news || []); } catch (e) { console.error(e); }
  }, [tournamentId]);
  useEffect(() => { load(); }, [load]);

  const add = async () => {
    if (!title.trim()) return;
    try { await fetch(`/api/admin/tournaments/${tournamentId}/news`, { method: 'POST', headers: authHeaders(), body: JSON.stringify({ title, content, type }) }); setTitle(''); setContent(''); load(); } catch { alert('发布失败'); }
  };

  return (
    <div className="space-y-4">
      <div className="lg-card rounded-xl p-4">
        <h3 className="text-sm font-medium text-[#f9fafb] mb-3">发布动态</h3>
        <div className="space-y-2">
          <input type="text" value={title} onChange={e => setTitle(e.target.value)} className="w-full lg-input rounded-lg px-3 py-2 text-sm" placeholder="标题" />
          <textarea value={content} onChange={e => setContent(e.target.value)} rows={3} className="w-full lg-input rounded-lg px-3 py-2 text-sm resize-none" placeholder="内容" />
          <div className="flex gap-2">
            <select value={type} onChange={e => setType(e.target.value)} className="lg-input rounded-lg px-3 py-2 text-sm">
              <option value="announcement">公告</option>
              <option value="preview">预告</option>
              <option value="result">赛果</option>
            </select>
            <button onClick={add} className="px-4 py-2 bg-[#f59e0b] text-[#0f1117] text-sm font-medium rounded-lg hover:bg-[#d97706]">发布</button>
          </div>
        </div>
      </div>
      <div className="space-y-2">
        {news.map(n => (
          <div key={n.id} className="lg-card rounded-lg p-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-[#f9fafb]">{n.title}</span>
              <span className="text-xs text-[#6b7280]">{new Date(n.created_at).toLocaleString('zh-CN')}</span>
            </div>
            {n.content && <p className="text-xs text-[#9ca3af] mt-1">{n.content}</p>}
          </div>
        ))}
      </div>
    </div>
  );
}

function ManagePoster({ tournament, authHeaders }: { tournament: Tournament; authHeaders: () => Record<string, string> }) {
  const [participants, setParticipants] = useState<any[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const r = await fetch(`/api/admin/tournaments/${tournament.id}/participants`, { headers: authHeaders() });
        const d = await r.json();
        if (d.success) setParticipants((d.participants || []).map((p: any) => ({
          name: p.team_name || p.nickname,
          logo: p.team_logo || p.avatar_url || '',
          isTeam: tournament.tournament_type === 'team',
        })));
      } catch (e) { console.error(e); }
    })();
  }, [tournament.id]);

  return (
    <div className="max-w-lg mx-auto">
      <h3 className="text-sm font-medium text-[#f9fafb] mb-4">宣传海报</h3>
      <TournamentPoster
        title={tournament.title}
        description={tournament.description || ''}
        rulesSummary={tournament.rules || ''}
        gameName={tournament.game_name}
        gameIcon={tournament.game_icon}
        teams={participants}
        prizePool={tournament.prize_pool || ''}
        startTime={tournament.start_time || ''}
        type={tournament.roster_locked ? 'confirmed' : 'registration'}
      />
    </div>
  );
}

function ManageKDA({ tournamentId, tournamentTitle, authHeaders }: { tournamentId: number; tournamentTitle: string; authHeaders: () => Record<string, string> }) {
  const [participants, setParticipants] = useState<any[]>([]);
  const [selectedUser, setSelectedUser] = useState<number | null>(null);

  useEffect(() => {
    (async () => {
      try {
        const r = await fetch(`/api/admin/tournaments/${tournamentId}/participants`, { headers: authHeaders() });
        const d = await r.json();
        if (d.success) setParticipants(d.participants || []);
      } catch (e) { console.error(e); }
    })();
  }, [tournamentId]);

  const selected = participants.find(p => p.user_id === selectedUser);
  const totalMatches = selected ? (selected.wins + selected.losses + (selected.draws || 0)) : 0;
  const kdaStats: KDAStats | null = selected ? {
    playerName: selected.nickname,
    avatarUrl: selected.avatar_url,
    teamName: selected.team_name,
    totalMatches,
    wins: selected.wins,
    losses: selected.losses,
    avgKills: totalMatches > 0 ? (selected.total_kills || 0) / totalMatches : 0,
    avgDeaths: totalMatches > 0 ? (selected.total_deaths || 0) / totalMatches : 0,
    avgAssists: totalMatches > 0 ? (selected.total_assists || 0) / totalMatches : 0,
    kda: (selected.total_deaths || 0) > 0 ? ((selected.total_kills || 0) + (selected.total_assists || 0)) / (selected.total_deaths || 1) : (selected.total_kills || 0),
    highestKills: selected.highest_kills || 0,
    highestKillStreak: selected.highest_kill_streak || 0,
    mvpCount: selected.mvp_count || 0,
    winRate: totalMatches > 0 ? (selected.wins / totalMatches) * 100 : 0,
  } : null;

  return (
    <div className="space-y-4">
      <h3 className="text-sm font-medium text-[#f9fafb]">KDA战绩卡片</h3>
      <div className="flex gap-2 flex-wrap">
        {participants.map(p => (
          <button key={p.id} onClick={() => setSelectedUser(p.user_id)}
            className={`px-3 py-1.5 rounded-lg text-xs transition-colors ${selectedUser === p.user_id ? 'bg-[#f59e0b] text-[#0f1117] font-medium' : 'bg-[#23272f] text-[#9ca3af] hover:text-white'}`}>
            {p.team_name ? `${p.team_name} - ${p.nickname}` : p.nickname}
          </button>
        ))}
      </div>
      {kdaStats && <KDACard stats={kdaStats} tournamentTitle={tournamentTitle} />}
      {!selectedUser && participants.length > 0 && (
        <p className="text-sm text-[#6b7280]">选择一位选手查看KDA战绩卡片</p>
      )}
      {participants.length === 0 && (
        <p className="text-sm text-[#6b7280]">还没有添加任何选手</p>
      )}
    </div>
  );
}
