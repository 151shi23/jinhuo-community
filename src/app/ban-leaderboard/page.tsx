'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import {
  ChevronLeftIcon,
  BanIcon,
  ClockIcon,
  AlertTriangleIcon,
  XIcon,
  ChevronRightIcon,
  ShieldIcon,
  AlertIcon,
  CheckIcon,
} from '@/components/icons';

interface User {
  id: number;
  email: string;
}

interface BannedUser {
  user_id: number;
  email: string;
  comment_banned_until: string;
  remaining_minutes: number;
  total_penalties: number;
  violation: {
    id: number;
    news_id: number;
    news_title: string;
    comment_content: string;
    violation_reason: string;
    violation_time: string;
  };
  has_penalized: boolean;
}

export default function BanLeaderboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [bannedUsers, setBannedUsers] = useState<BannedUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [penaltyDialog, setPenaltyDialog] = useState<{
    open: boolean;
    userId: number;
    commentId: number;
    email: string;
  }>({ open: false, userId: 0, commentId: 0, email: '' });
  const [penaltyReason, setPenaltyReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error' | ''; text: string }>({
    type: '',
    text: '',
  });

  useEffect(() => {
    const initPage = async () => {
      const userStr = localStorage.getItem('user');
      const guestMode = localStorage.getItem('guest_mode');
      if (!userStr && guestMode !== 'true') {
        router.push('/login');
        return;
      }
      if (userStr) {
        const userData = JSON.parse(userStr);
        setUser(userData);
      }
      await fetchBannedUsers();
      setLoading(false);
    };
    initPage();
  }, [router]);

  const fetchBannedUsers = async () => {
    try {
      const response = await fetch('/api/banned-users', {
        headers: {
          Authorization: `Bearer ${user?.id}`,
        },
      });
      const data = await response.json();
      if (response.ok) {
        setBannedUsers(data.banned_users || []);
      } else {
        setMessage({ type: 'error', text: data.error || '获取禁言榜失败' });
      }
    } catch (error) {
      console.error('获取禁言榜失败:', error);
      setMessage({ type: 'error', text: '获取禁言榜失败' });
    }
  };

  const openPenaltyDialog = (userId: number, commentId: number, email: string) => {
    setPenaltyDialog({ open: true, userId, commentId, email });
    setPenaltyReason('');
  };

  const closePenaltyDialog = () => {
    setPenaltyDialog({ open: false, userId: 0, commentId: 0, email: '' });
    setPenaltyReason('');
  };

  const handleAddPenalty = async () => {
    if (!penaltyReason.trim()) {
      setMessage({ type: 'error', text: '请输入处罚理由' });
      return;
    }
    if (!user) {
      setMessage({ type: 'error', text: '请先登录' });
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/comments/add-penalty', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user.id}`,
        },
        body: JSON.stringify({
          to_user_id: penaltyDialog.userId,
          comment_id: penaltyDialog.commentId,
          reason: penaltyReason,
        }),
      });

      const data = await response.json();
      if (response.ok) {
        setMessage({
          type: 'success',
          text: `${data.message}，增加 ${data.additional_minutes} 分钟`,
        });
        closePenaltyDialog();
        await fetchBannedUsers();
      } else {
        setMessage({ type: 'error', text: data.error || '添加处罚失败' });
      }
    } catch (error) {
      console.error('添加处罚失败:', error);
      setMessage({ type: 'error', text: '添加处罚失败' });
    } finally {
      setSubmitting(false);
    }
  };

  const formatTime = (minutes: number): string => {
    if (minutes >= 1440) {
      const days = Math.floor(minutes / 1440);
      const hours = Math.floor((minutes % 1440) / 60);
      return `${days}天${hours > 0 ? `${hours}小时` : ''}`;
    } else if (minutes >= 60) {
      const hours = Math.floor(minutes / 60);
      const mins = minutes % 60;
      return `${hours}小时${mins > 0 ? `${mins}分钟` : ''}`;
    }
    return `${minutes}分钟`;
  };

  const getSeverityLevel = (minutes: number): 'low' | 'medium' | 'high' => {
    if (minutes >= 1440) return 'high';
    if (minutes >= 360) return 'medium';
    return 'low';
  };

  if (loading) {
    return (
      <ResponsiveLayout user={user} title="禁言榜" showRightPanel={false}>
        <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
          <div className="w-8 h-8 border-2 border-[#2d323c] border-t-gray-900 rounded-full animate-spin" />
        </div>
      </ResponsiveLayout>
    );
  }

  const totalPenalties = bannedUsers.reduce((sum, u) => sum + u.total_penalties, 0);

  return (
    <ResponsiveLayout user={user} title="禁言榜" showRightPanel={false}>
      <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0">
        {/* Header */}
        <header className="sticky top-0 z-40 lg-topbar">
          <div className="max-w-2xl mx-auto px-4 h-12 flex items-center justify-between">
            <button onClick={() => router.back()} className="text-[#9ca3af] hover:text-[#f9fafb] transition-colors">
              <ChevronLeftIcon size={20} />
            </button>
            <h1 className="text-base font-semibold text-[#f9fafb]">禁言榜</h1>
            <div className="w-5" />
          </div>
        </header>

        <div className="max-w-2xl mx-auto px-4 py-4 space-y-4">
          {/* Message Toast */}
          {message.text && (
            <div
              className={`flex items-center gap-2 p-3 rounded-lg text-sm ${
                message.type === 'success'
                  ? 'bg-gray-900 text-white'
                  : 'bg-red-600 text-white'
              }`}
            >
              {message.type === 'success' ? <CheckIcon size={16} /> : <AlertIcon size={16} />}
              <span className="flex-1">{message.text}</span>
              <button onClick={() => setMessage({ type: '', text: '' })}>
                <XIcon size={14} />
              </button>
            </div>
          )}

          {/* Stats Summary */}
          <div className="lg-card rounded-xl p-4">
            <div className="grid grid-cols-3 gap-4">
              <div className="text-center">
                <p className="text-2xl font-bold text-[#f9fafb]">{bannedUsers.length}</p>
                <p className="text-xs text-[#6b7280] mt-0.5">当前禁言</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold text-[#f9fafb]">{totalPenalties}</p>
                <p className="text-xs text-[#6b7280] mt-0.5">累计处罚</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold text-[#f9fafb]">
                  {bannedUsers.filter((u) => u.remaining_minutes >= 1440).length}
                </p>
                <p className="text-xs text-[#6b7280] mt-0.5">重度禁言</p>
              </div>
            </div>
          </div>

          {/* Ban List */}
          {bannedUsers.length === 0 ? (
            <div className="lg-card rounded-xl p-10 text-center">
              <div className="w-12 h-12 mx-auto mb-3 bg-[#0f1117] rounded-xl flex items-center justify-center">
                <ShieldIcon size={24} className="text-[#6b7280]" />
              </div>
              <p className="text-sm text-[#9ca3af]">社区秩序良好</p>
              <p className="text-xs text-[#6b7280] mt-1">暂无被禁言的用户</p>
            </div>
          ) : (
            <div className="space-y-3">
              {bannedUsers.map((bannedUser) => {
                const severity = getSeverityLevel(bannedUser.remaining_minutes);
                return (
                  <div
                    key={bannedUser.user_id}
                    className="lg-card rounded-xl overflow-hidden"
                  >
                    {/* User Header */}
                    <div className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 flex-1 min-w-0">
                          <div
                            className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                              severity === 'high'
                                ? 'bg-gray-900'
                                : severity === 'medium'
                                ? 'bg-gray-700'
                                : 'bg-gray-400'
                            }`}
                          >
                            <BanIcon size={18} className="text-white" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-sm font-semibold text-[#f9fafb] truncate">
                                {bannedUser.email}
                              </span>
                              <span
                                className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${
                                  severity === 'high'
                                    ? 'bg-gray-900 text-white'
                                    : severity === 'medium'
                                    ? 'bg-[#2d323c] text-[#e5e7eb]'
                                    : 'bg-[#23272f] text-[#9ca3af]'
                                }`}
                              >
                                {severity === 'high' ? '重度' : severity === 'medium' ? '中度' : '轻度'}
                              </span>
                            </div>
                            <div className="flex items-center gap-3 text-xs text-[#6b7280]">
                              <span className="flex items-center gap-1">
                                <ClockIcon size={12} />
                                剩余 <span className="font-medium text-[#e5e7eb]">{formatTime(bannedUser.remaining_minutes)}</span>
                              </span>
                              <span>处罚 {bannedUser.total_penalties} 次</span>
                            </div>
                          </div>
                        </div>
                        {!bannedUser.has_penalized ? (
                          <button
                            onClick={() =>
                              openPenaltyDialog(
                                bannedUser.user_id,
                                bannedUser.violation.id,
                                bannedUser.email
                              )
                            }
                            className="px-3 py-1.5 text-xs font-medium text-white bg-gray-900 hover:bg-gray-800 rounded-lg transition-colors shrink-0"
                          >
                            加处罚
                          </button>
                        ) : (
                          <span className="px-3 py-1.5 text-xs font-medium text-[#6b7280] bg-[#0f1117] rounded-lg shrink-0">
                            已处罚
                          </span>
                        )}
                      </div>

                      {/* Remaining Time Progress */}
                      <div className="mt-3">
                        <div className="h-1 bg-[#23272f] rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all ${
                              severity === 'high'
                                ? 'bg-gray-900'
                                : severity === 'medium'
                                ? 'bg-gray-600'
                                : 'bg-gray-400'
                            }`}
                            style={{
                              width: `${Math.min(100, (bannedUser.remaining_minutes / 2880) * 100)}%`,
                            }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Violation Detail */}
                    <div className="px-4 pb-4">
                      <div className="lg-soft rounded-lg p-3">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-xs font-medium text-[#9ca3af]">违规内容</span>
                          <button
                            onClick={() => router.push(`/news/${bannedUser.violation.news_id}`)}
                            className="text-xs text-[#6b7280] hover:text-[#9ca3af] flex items-center gap-0.5 transition-colors"
                          >
                            查看原文
                            <ChevronRightIcon size={12} />
                          </button>
                        </div>
                        <p className="text-sm text-[#e5e7eb] line-clamp-2 mb-2">
                          {bannedUser.violation.comment_content}
                        </p>
                        <div className="flex items-center gap-2 text-xs">
                          <span className="flex items-center gap-1 text-red-400">
                            <AlertTriangleIcon size={12} />
                            {bannedUser.violation.violation_reason}
                          </span>
                          <span className="text-[#6b7280]">|</span>
                          <span className="text-[#6b7280]">
                            {new Date(bannedUser.violation.violation_time).toLocaleDateString('zh-CN')}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Penalty Dialog */}
        {penaltyDialog.open && (
          <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
            <div
              className="absolute inset-0 bg-black/40"
              onClick={closePenaltyDialog}
            />
            <div className="relative bg-[#181b22] rounded-t-xl sm:rounded-xl w-full sm:max-w-md p-5 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-semibold text-[#f9fafb]">增加处罚</h3>
                <button
                  onClick={closePenaltyDialog}
                  className="p-1 text-[#6b7280] hover:text-[#9ca3af] transition-colors"
                >
                  <XIcon size={18} />
                </button>
              </div>

              <div className="mb-4 p-3 bg-[#0f1117] rounded-lg">
                <p className="text-xs text-[#9ca3af] mb-1">处罚对象</p>
                <p className="text-sm font-medium text-[#f9fafb]">{penaltyDialog.email}</p>
              </div>

              <div className="mb-4">
                <label className="block text-sm font-medium text-[#e5e7eb] mb-2">处罚理由</label>
                <textarea
                  value={penaltyReason}
                  onChange={(e) => setPenaltyReason(e.target.value)}
                  placeholder="请说明为何需要增加处罚..."
                  className="w-full px-3 py-2.5 text-sm border border-[#2d323c] rounded-lg focus:outline-none focus:ring-2 focus:ring-gray-900 focus:border-transparent resize-none"
                  rows={4}
                />
              </div>

              <div className="flex gap-3">
                <button
                  onClick={closePenaltyDialog}
                  disabled={submitting}
                  className="flex-1 px-4 py-2.5 text-sm font-medium text-[#e5e7eb] bg-[#0f1117] hover:bg-[#23272f] rounded-lg transition-colors disabled:opacity-50"
                >
                  取消
                </button>
                <button
                  onClick={handleAddPenalty}
                  disabled={submitting}
                  className="flex-1 px-4 py-2.5 text-sm font-medium text-white bg-gray-900 hover:bg-gray-800 rounded-lg transition-colors disabled:opacity-50"
                >
                  {submitting ? '提交中...' : '提交处罚'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </ResponsiveLayout>
  );
}
