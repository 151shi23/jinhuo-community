'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import { useIsDesktop } from '@/hooks/use-device';
import BottomNavigation from '@/components/navigation/BottomNavigation';

interface McTask {
  task_id: number;
  mod_id: string;
  task_key: string;
  title: string;
  description: string;
  task_type: string;
  target_type: string;
  target_count: number;
  icon: string;
  reward: { fire_coins: number; points: number; badge: string | null };
  is_repeatable: number;
  progress: {
    current_count: number;
    is_completed: boolean;
    is_claimed: boolean;
    completed_at: string | null;
    claimed_at: string | null;
    percentage: number;
  };
}

interface McStats {
  total: number;
  completed: number;
  claimable: number;
  in_progress: number;
}

export default function McTasksPage() {
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const [token, setToken] = useState('');
  const [user, setUser] = useState<any>(null);
  const [tasks, setTasks] = useState<McTask[]>([]);
  const [stats, setStats] = useState<McStats>({ total: 0, completed: 0, claimable: 0, in_progress: 0 });
  const [isBound, setIsBound] = useState(false);
  const [mcUsername, setMcUsername] = useState('');
  const [mcApiKey, setMcApiKey] = useState('');
  const [bindCode, setBindCode] = useState('');
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'all' | 'claimable' | 'in_progress' | 'completed'>('all');
  const [claimingId, setClaimingId] = useState<number | null>(null);
  const [showModal, setShowModal] = useState<'bind' | 'apikey' | null>(null);
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState('');

  useEffect(() => {
    const t = localStorage.getItem('token');
    const u = localStorage.getItem('user');
    if (t) setToken(t);
    if (u) {
      try { setUser(JSON.parse(u)); } catch {}
    }
    if (!t) setLoading(false);
  }, []);

  const fetchPlayerData = useCallback(async () => {
    if (!token) { setLoading(false); return; }
    try {
      const res = await fetch('/api/mc/player', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setTasks(data.tasks || []);
        setStats(data.stats || { total: 0, completed: 0, claimable: 0, in_progress: 0 });
        setIsBound(data.binding?.bound || false);
        setMcUsername(data.binding?.mc_username || '');
        setMcApiKey(data.binding?.mc_token || '');
      }
    } catch (e) {
      console.error('获取MC任务失败:', e);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { fetchPlayerData(); }, [fetchPlayerData]);

  const generateBindCode = async () => {
    if (!token) return;
    setGenerating(true);
    try {
      const res = await fetch('/api/mc/generate-token', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      });
      const data = await res.json();
      if (data.success) {
        if (data.already_bound) {
          fetchPlayerData();
        } else {
          setBindCode(data.bind_code);
          setShowModal('bind');
        }
      } else {
        alert(data.error || '生成失败');
      }
    } catch {
      alert('生成失败，请重试');
    } finally {
      setGenerating(false);
    }
  };

  const claimReward = async (taskId: number) => {
    setClaimingId(taskId);
    try {
      const res = await fetch('/api/mc/claim', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ task_id: taskId }),
      });
      const data = await res.json();
      if (data.success) {
        alert(data.message || '领取成功');
        fetchPlayerData();
      } else {
        alert(data.error || '领取失败');
      }
    } catch {
      alert('领取失败，请重试');
    } finally {
      setClaimingId(null);
    }
  };

  const copyToClipboard = (text: string, label: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopied(label);
      setTimeout(() => setCopied(''), 2000);
    });
  };

  const filteredTasks = tasks.filter((t) => {
    switch (activeTab) {
      case 'claimable': return t.progress.is_completed && !t.progress.is_claimed;
      case 'in_progress': return !t.progress.is_completed && t.progress.current_count > 0;
      case 'completed': return t.progress.is_claimed;
      default: return true;
    }
  });

  const taskTypeLabels: Record<string, string> = {
    kill: '击杀', craft: '合成', mine: '挖掘',
    explore: '探索', survive: '生存', achievement: '成就', custom: '自定义',
  };

  const taskTypeColors: Record<string, string> = {
    kill: 'bg-red-500/10 text-red-400',
    craft: 'bg-blue-500/10 text-blue-400',
    mine: 'bg-amber-500/10 text-amber-400',
    explore: 'bg-green-500/10 text-green-400',
    survive: 'bg-purple-500/10 text-purple-400',
    achievement: 'bg-yellow-500/10 text-yellow-300',
    custom: 'bg-[#1a1f2b] text-[#9ca3af]',
  };

  if (loading) {
    return (
      <ResponsiveLayout user={user} title="MC 联动任务">
        <div className="min-h-screen bg-[#1a1f2b] flex items-center justify-center">
          <div className="text-[#6b7280] text-sm">加载中...</div>
        </div>
      </ResponsiveLayout>
    );
  }

  if (!token) {
    return (
      <ResponsiveLayout user={user} title="MC 联动任务">
        <div className="min-h-screen bg-[#1a1f2b] pb-20 lg:pb-0">
          <div className="max-w-lg mx-auto px-4 pt-20">
            <div className="lg-card rounded-xl p-8 text-center">
              <h3 className="text-lg font-semibold text-[#f9fafb] mb-2">请先登录</h3>
              <p className="text-[#9ca3af] text-sm mb-5">登录后即可查看 MC 联动任务</p>
              <button
                onClick={() => router.push('/home')}
                className="px-6 py-2.5 bg-orange-500 text-white rounded-lg font-medium hover:bg-orange-600 transition-colors"
              >
                去登录
              </button>
            </div>
          </div>
          {!isDesktop && <BottomNavigation />}
        </div>
      </ResponsiveLayout>
    );
  }

  return (
    <ResponsiveLayout user={user} title="MC 联动任务">
      <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0">
        {/* 顶部 Banner */}
        <div className="bg-gradient-to-r from-emerald-900 to-teal-900 text-white px-4 py-6 lg:px-8 border-b border-[#23272f]">
          <div className="max-w-4xl mx-auto">
            <h1 className="text-xl font-bold">Minecraft 联动任务</h1>
            <p className="text-emerald-100 text-sm mt-1">在游戏中完成任务，回论坛领取奖励</p>
            {isBound && (
              <div className="mt-4 flex items-center gap-3 flex-wrap">
                <div className="lg-soft rounded-lg px-3 py-1.5 text-sm">
                  已绑定: {mcUsername}
                </div>
                <button
                  onClick={() => setShowModal('apikey')}
                  className="lg-soft hover:bg-[#1a1f2b] rounded-lg px-3 py-1.5 text-sm transition-colors"
                >
                  查看 API Key
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="max-w-4xl mx-auto px-4 lg:px-8 mt-5">
          {/* 未绑定流程 */}
          {!isBound && (
            <div className="lg-card rounded-xl p-6">
              <h3 className="text-base font-semibold text-[#f9fafb] mb-3">绑定 Minecraft 账号</h3>
              <p className="text-[#9ca3af] text-sm mb-5">
                绑定后即可在游戏中完成任务，回论坛领取烬火币、贡献点和专属徽章
              </p>

              <div className="space-y-3 mb-5">
                <div className="flex items-start gap-3">
                  <span className="shrink-0 w-6 h-6 bg-emerald-500/15 text-emerald-300 rounded-full text-xs font-bold flex items-center justify-center">1</span>
                  <div>
                    <p className="text-sm font-medium text-[#f9fafb]">生成绑定码</p>
                    <p className="text-xs text-[#9ca3af]">点击下方按钮生成专属绑定码</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <span className="shrink-0 w-6 h-6 bg-emerald-500/15 text-emerald-300 rounded-full text-xs font-bold flex items-center justify-center">2</span>
                  <div>
                    <p className="text-sm font-medium text-[#f9fafb]">在游戏内输入指令</p>
                    <p className="text-xs text-[#9ca3af]">进入服务器后输入 /ember bind 你的绑定码</p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <span className="shrink-0 w-6 h-6 bg-emerald-500/15 text-emerald-300 rounded-full text-xs font-bold flex items-center justify-center">3</span>
                  <div>
                    <p className="text-sm font-medium text-[#f9fafb]">返回论坛领取奖励</p>
                    <p className="text-xs text-[#9ca3af]">完成任务后回到此页面领取烬火币等奖励</p>
                  </div>
                </div>
              </div>

              {bindCode && (
                <div className="mb-4 p-3 bg-amber-500/10 border border-amber-500/25 rounded-lg">
                  <p className="text-sm text-amber-300 font-medium">你已生成绑定码</p>
                  <p className="text-xs text-amber-400 mt-1">请在游戏内输入: /ember bind {bindCode}</p>
                  <button
                    onClick={() => setShowModal('bind')}
                    className="mt-2 text-xs text-emerald-300 underline"
                  >
                    查看绑定码
                  </button>
                </div>
              )}

              <button
                onClick={generateBindCode}
                disabled={generating}
                className="w-full px-4 py-2.5 bg-emerald-600 text-white rounded-lg font-medium hover:bg-emerald-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {generating ? '生成中...' : bindCode ? '重新生成绑定码' : '生成绑定码'}
              </button>
            </div>
          )}

          {/* 已绑定：统计 + 任务 */}
          {isBound && (
            <>
              <div className="grid grid-cols-4 gap-2 mb-5">
                {[
                  { label: '全部', value: stats.total },
                  { label: '进行中', value: stats.in_progress },
                  { label: '可领取', value: stats.claimable },
                  { label: '已完成', value: stats.completed },
                ].map((s) => (
                  <div key={s.label} className="lg-card rounded-lg border border-[rgba(255,255,255,0.07)] p-3 text-center">
                    <div className="text-xl font-bold text-[#f9fafb]">{s.value}</div>
                    <div className="text-xs text-[#9ca3af]">{s.label}</div>
                  </div>
                ))}
              </div>

              <div className="flex gap-2 mb-4 overflow-x-auto pb-1">
                {[
                  { key: 'all' as const, label: '全部' },
                  { key: 'in_progress' as const, label: '进行中' },
                  { key: 'claimable' as const, label: '可领取' },
                  { key: 'completed' as const, label: '已完成' },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    onClick={() => setActiveTab(tab.key)}
                    className={`px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${
                      activeTab === tab.key
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[#181b22] text-[#9ca3af] hover:bg-[#1a1f2b] border'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {filteredTasks.length === 0 ? (
                <div className="lg-card rounded-xl p-8 text-center">
                  <p className="text-[#6b7280] text-sm">
                    {activeTab === 'all' ? '暂无任务，在游戏中完成任务后会自动同步' : '暂无符合条件的任务'}
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredTasks.map((task) => (
                    <div
                      key={task.task_id}
                      className={`lg-card rounded-xl p-4 transition-all hover:shadow-sm ${
                        task.progress.is_completed && !task.progress.is_claimed
                          ? 'border-amber-300'
                          : task.progress.is_claimed
                          ? 'opacity-50'
                          : ''
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-medium text-[#f9fafb] text-sm">{task.title}</h3>
                            <span className={`px-2 py-0.5 rounded text-xs font-medium ${taskTypeColors[task.task_type] || taskTypeColors.custom}`}>
                              {taskTypeLabels[task.task_type] || task.task_type}
                            </span>
                            {task.mod_id && (
                              <span className="px-2 py-0.5 rounded text-xs bg-[#23272f] text-[#9ca3af]">
                                {task.mod_id}
                              </span>
                            )}
                          </div>

                          {task.description && (
                            <p className="text-xs text-[#9ca3af] mt-1 line-clamp-2">{task.description}</p>
                          )}

                          <div className="mt-2">
                            <div className="flex justify-between text-xs text-[#6b7280] mb-1">
                              <span>{task.progress.current_count} / {task.target_count}</span>
                              <span>{task.progress.percentage}%</span>
                            </div>
                            <div className="h-1.5 bg-[#23272f] rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all duration-500 ${
                                  task.progress.is_completed ? 'bg-emerald-500' : 'bg-orange-400'
                                }`}
                                style={{ width: `${task.progress.percentage}%` }}
                              />
                            </div>
                          </div>

                          <div className="flex gap-3 mt-2">
                            {task.reward.fire_coins > 0 && (
                              <span className="text-xs text-amber-400">{task.reward.fire_coins} 烬火币</span>
                            )}
                            {task.reward.points > 0 && (
                              <span className="text-xs text-blue-400">{task.reward.points} 贡献点</span>
                            )}
                            {task.reward.badge && (
                              <span className="text-xs text-purple-400">{task.reward.badge}</span>
                            )}
                          </div>
                        </div>

                        {task.progress.is_completed && !task.progress.is_claimed && (
                          <button
                            onClick={() => claimReward(task.task_id)}
                            disabled={claimingId === task.task_id}
                            className="ml-3 px-3 py-1.5 bg-amber-500 text-white rounded-lg text-sm font-medium hover:bg-amber-600 transition-colors disabled:opacity-50 whitespace-nowrap shrink-0"
                          >
                            {claimingId === task.task_id ? '领取中...' : '领取'}
                          </button>
                        )}
                        {task.progress.is_claimed && (
                          <span className="ml-3 text-xs text-[#6b7280] whitespace-nowrap shrink-0">已领取</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        {/* 绑定码弹窗 */}
        {showModal === 'bind' && bindCode && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="lg-modal max-w-md w-full">
              <h3 className="text-base font-semibold text-[#f9fafb] mb-3">绑定 Minecraft 账号</h3>
              <p className="text-sm text-[#9ca3af] mb-4">
                在游戏内输入以下命令完成绑定：
              </p>
              <div className="bg-gray-900 text-green-400 font-mono p-4 rounded-lg text-center text-sm break-all">
                /ember bind {bindCode}
              </div>
              <p className="text-xs text-[#6b7280] mt-3 text-center">
                绑定码为一次性凭证，使用后自动失效
              </p>
              <button
                onClick={() => copyToClipboard(`/ember bind ${bindCode}`, 'bind')}
                className="w-full mt-4 px-4 py-2.5 bg-emerald-600 text-white rounded-lg font-medium hover:bg-emerald-700 transition-colors"
              >
                {copied === 'bind' ? '已复制' : '复制绑定命令'}
              </button>
              <button
                onClick={() => { setShowModal(null); fetchPlayerData(); }}
                className="w-full mt-2 px-4 py-2 text-emerald-300 hover:text-emerald-200 text-sm font-medium"
              >
                我已完成绑定
              </button>
              <button
                onClick={() => setShowModal(null)}
                className="w-full mt-1 px-4 py-2 text-[#6b7280] hover:text-[#9ca3af] text-sm"
              >
                关闭
              </button>
            </div>
          </div>
        )}

        {/* API Key 弹窗 */}
        {showModal === 'apikey' && mcApiKey && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="lg-modal max-w-md w-full">
              <h3 className="text-base font-semibold text-[#f9fafb] mb-3">API Key</h3>
              <p className="text-sm text-[#9ca3af] mb-4">
                模组调用 API 时需要在请求头中携带此 Key：
              </p>
              <div className="bg-gray-900 text-green-400 font-mono p-4 rounded-lg text-sm break-all">
                {mcApiKey}
              </div>
              <p className="text-xs text-[#6b7280] mt-3">
                请求头格式：X-MC-Token: {mcApiKey.substring(0, 12)}...
              </p>
              <div className="mt-4 p-3 bg-amber-500/10 border border-amber-500/25 rounded-lg">
                <p className="text-xs text-amber-300">
                  请勿将 API Key 分享给他人，泄露可能导致账号被冒用
                </p>
              </div>
              <button
                onClick={() => copyToClipboard(mcApiKey, 'apikey')}
                className="w-full mt-4 px-4 py-2.5 bg-gray-900 text-white rounded-lg font-medium hover:bg-gray-800 transition-colors"
              >
                {copied === 'apikey' ? '已复制' : '复制 API Key'}
              </button>
              <button
                onClick={() => setShowModal(null)}
                className="w-full mt-2 px-4 py-2 text-[#6b7280] hover:text-[#9ca3af] text-sm"
              >
                关闭
              </button>
            </div>
          </div>
        )}

        {!isDesktop && <BottomNavigation />}
      </div>
    </ResponsiveLayout>
  );
}
