'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeftIcon, MailIcon, GiftIcon, CheckIcon, FileTextIcon, MegaphoneIcon, UsersIcon } from '@/components/icons';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

interface Mail {
  id: number;
  title: string;
  content: string;
  mail_type: string;
  fire_coins_reward: number;
  contribution_points_reward: number;
  claim_condition: string;
  condition_target_type: string;
  condition_target_id: number;
  referenced_post_ids: string;
  referenced_announcement_ids: string;
  referenced_user_ids: string;
  sent_at: string;
  is_read: boolean;
  is_claimed: boolean;
  read_at: string | null;
  claimed_at: string | null;
}

export default function MailInboxPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [mails, setMails] = useState<Mail[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [selectedMail, setSelectedMail] = useState<Mail | null>(null);
  const [claiming, setClaiming] = useState<number | null>(null);
  const [message, setMessage] = useState('');

  useEffect(() => {
    loadMails();
  }, []);

  const loadMails = async () => {
    try {
      setLoading(true);
      const userStr = localStorage.getItem('user');
      if (!userStr) {
        router.push('/login');
        return;
      }
      const user = JSON.parse(userStr);

      const res = await fetch('/api/mail', {
        headers: { 'Authorization': `Bearer ${user.id}` },
      });
      const data = await res.json();
      if (data.success) {
        setMails(data.mails || []);
        setUnreadCount(data.unreadCount || 0);
      }
    } catch (err) {
      console.error('加载邮件失败:', err);
    } finally {
      setLoading(false);
    }
  };

  const markAsRead = async (mailId: number) => {
    try {
      const userStr = localStorage.getItem('user');
      if (!userStr) return;
      const user = JSON.parse(userStr);
      await fetch('/api/mail', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${user.id}`,
        },
        body: JSON.stringify({ mailId, action: 'read' }),
      });
    } catch (err) {
      console.error('标记已读失败:', err);
    }
  };

  const openMail = async (mail: Mail) => {
    setSelectedMail(mail);
    if (!mail.is_read) {
      await markAsRead(mail.id);
      setMails(mails.map(m => m.id === mail.id ? { ...m, is_read: true } : m));
      setUnreadCount(Math.max(0, unreadCount - 1));
    }
  };

  const claimReward = async (mailId: number) => {
    setClaiming(mailId);
    setMessage('');
    try {
      const userStr = localStorage.getItem('user');
      if (!userStr) return;
      const user = JSON.parse(userStr);
      const res = await fetch('/api/mail', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${user.id}`,
        },
        body: JSON.stringify({ mailId, action: 'claim' }),
      });
      const data = await res.json();
      if (data.success) {
        setMessage(data.message);
        setMails(mails.map(m => m.id === mailId ? { ...m, is_claimed: true } : m));
        if (selectedMail?.id === mailId) {
          setSelectedMail({ ...selectedMail, is_claimed: true });
        }
      } else {
        setMessage(data.error || '领取失败');
      }
    } catch (err) {
      setMessage('领取失败，请重试');
    } finally {
      setClaiming(null);
    }
  };

  const getMailTypeLabel = (type: string) => {
    const labels: Record<string, string> = {
      normal: '普通邮件',
      reward: '奖励邮件',
      notice: '通知邮件',
      event: '活动邮件',
    };
    return labels[type] || type;
  };

  const getMailTypeColor = (type: string) => {
    const colors: Record<string, string> = {
      normal: 'bg-[#23272f] text-[#9ca3af]',
      reward: 'bg-amber-500/20 text-amber-400',
      notice: 'bg-blue-500/20 text-blue-400',
      event: 'bg-green-500/20 text-green-400',
    };
    return colors[type] || colors.normal;
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return '刚刚';
    if (minutes < 60) return `${minutes}分钟前`;
    if (hours < 24) return `${hours}小时前`;
    if (days < 7) return `${days}天前`;
    return date.toLocaleDateString('zh-CN');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#f59e0b]" />
      </div>
    );
  }

  return (
    <ResponsiveLayout title="站内信">
    <div className="min-h-screen bg-[#0f1117]">
      {/* 顶部导航 */}
      <div className="sticky top-0 z-10 lg-topbar">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center gap-3">
          <button
            onClick={() => router.back()}
            className="p-2 text-[#9ca3af] hover:text-white transition-colors"
          >
            <ChevronLeftIcon className="w-5 h-5" />
          </button>
          <h1 className="text-lg font-bold text-white flex items-center gap-2">
            <MailIcon className="w-5 h-5 text-[#f59e0b]" />
            我的邮件
            {unreadCount > 0 && (
              <span className="bg-red-500 text-white text-xs px-2 py-0.5 rounded-full">
                {unreadCount}
              </span>
            )}
          </h1>
        </div>
      </div>

      {message && (
        <div className="max-w-4xl mx-auto px-4 pt-4">
          <div className={`rounded-xl p-4 text-sm ${
            message.includes('成功') 
              ? 'bg-green-500/10 border border-green-500/20 text-green-400' 
              : 'bg-red-500/10 border border-red-500/20 text-red-400'
          }`}>
            {message}
          </div>
        </div>
      )}

      <div className="max-w-4xl mx-auto px-4 py-6">
        {mails.length === 0 ? (
          <div className="text-center py-16">
            <MailIcon className="w-16 h-16 text-[#23272f] mx-auto mb-4" />
            <p className="text-[#6b7280]">暂无邮件</p>
          </div>
        ) : (
          <div className="space-y-3">
            {mails.map(mail => (
              <div
                key={mail.id}
                onClick={() => openMail(mail)}
                className={`lg-card rounded-xl p-4 cursor-pointer transition-all hover:bg-[#1a1f2b] ${
                  !mail.is_read ? 'border-l-4 border-[#f59e0b]' : 'border border-[#23272f]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className={`px-2 py-0.5 rounded-full text-xs ${getMailTypeColor(mail.mail_type)}`}>
                        {getMailTypeLabel(mail.mail_type)}
                      </span>
                      {!mail.is_read && (
                        <span className="w-2 h-2 bg-[#f59e0b] rounded-full" />
                      )}
                    </div>
                    <h3 className={`font-medium truncate ${!mail.is_read ? 'text-white' : 'text-[#e5e7eb]'}`}>
                      {mail.title}
                    </h3>
                    <p className="text-sm text-[#6b7280] mt-1 line-clamp-2">
                      {mail.content}
                    </p>
                    <div className="flex items-center gap-3 mt-2">
                      <span className="text-xs text-[#6b7280]">{formatDate(mail.sent_at)}</span>
                      {(mail.fire_coins_reward > 0 || mail.contribution_points_reward > 0) && (
                        <span className="text-xs text-amber-400 flex items-center gap-1">
                          <GiftIcon className="w-3 h-3" />
                          {mail.fire_coins_reward > 0 && `${mail.fire_coins_reward}火币`}
                          {mail.fire_coins_reward > 0 && mail.contribution_points_reward > 0 && ' + '}
                          {mail.contribution_points_reward > 0 && `${mail.contribution_points_reward}贡献点`}
                        </span>
                      )}
                      {mail.is_claimed && (
                        <span className="text-xs text-green-400 flex items-center gap-1">
                          <CheckIcon className="w-3 h-3" />
                          已领取
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 邮件详情弹窗 */}
      {selectedMail && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-end sm:items-center justify-center">
          <div className="lg-modal w-full sm:max-w-lg sm:rounded-xl rounded-t-xl max-h-[85vh] overflow-y-auto">
            <div className="sticky top-0 lg-topbar p-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className={`px-2 py-0.5 rounded-full text-xs ${getMailTypeColor(selectedMail.mail_type)}`}>
                  {getMailTypeLabel(selectedMail.mail_type)}
                </span>
              </div>
              <button
                onClick={() => {
                  setSelectedMail(null);
                  setMessage('');
                }}
                className="p-2 text-[#9ca3af] hover:text-white transition-colors"
              >
                ×
              </button>
            </div>

            <div className="p-5 space-y-4">
              <h2 className="text-xl font-bold text-white">{selectedMail.title}</h2>
              <p className="text-sm text-[#6b7280]">{formatDate(selectedMail.sent_at)}</p>

              <div className="text-[#e5e7eb] whitespace-pre-wrap leading-relaxed">
                {selectedMail.content}
              </div>

              {/* 引用内容 */}
              {selectedMail.referenced_post_ids && (
                <div className="border-t border-[#23272f] pt-4">
                  <h3 className="text-sm font-medium text-[#9ca3af] mb-2 flex items-center gap-2">
                    <FileTextIcon className="w-4 h-4" />
                    引用帖子
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {selectedMail.referenced_post_ids.split(',').filter(Boolean).map(postId => (
                      <button
                        key={postId}
                        onClick={() => router.push(`/posts/${postId}`)}
                        className="px-3 py-1 bg-[#23272f] rounded-full text-sm text-[#f59e0b] hover:bg-[#2d323c] transition-colors"
                      >
                        帖子 #{postId}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {selectedMail.referenced_announcement_ids && (
                <div className="border-t border-[#23272f] pt-4">
                  <h3 className="text-sm font-medium text-[#9ca3af] mb-2 flex items-center gap-2">
                    <MegaphoneIcon className="w-4 h-4" />
                    引用公告
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {selectedMail.referenced_announcement_ids.split(',').filter(Boolean).map(announcementId => (
                      <button
                        key={announcementId}
                        onClick={() => router.push(`/announcements/${announcementId}`)}
                        className="px-3 py-1 bg-[#23272f] rounded-full text-sm text-[#f59e0b] hover:bg-[#2d323c] transition-colors"
                      >
                        公告 #{announcementId}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {selectedMail.referenced_user_ids && (
                <div className="border-t border-[#23272f] pt-4">
                  <h3 className="text-sm font-medium text-[#9ca3af] mb-2 flex items-center gap-2">
                    <UsersIcon className="w-4 h-4" />
                    提及用户
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {selectedMail.referenced_user_ids.split(',').filter(Boolean).map(userId => (
                      <button
                        key={userId}
                        onClick={() => router.push(`/users/${userId}`)}
                        className="px-3 py-1 bg-[#23272f] rounded-full text-sm text-[#f59e0b] hover:bg-[#2d323c] transition-colors"
                      >
                        用户 #{userId}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* 奖励领取 */}
              {(selectedMail.fire_coins_reward > 0 || selectedMail.contribution_points_reward > 0) && (
                <div className="border-t border-[#23272f] pt-4">
                  <div className="lg-soft rounded-xl p-4">
                    <h3 className="text-sm font-medium text-[#9ca3af] mb-3 flex items-center gap-2">
                      <GiftIcon className="w-4 h-4 text-[#f59e0b]" />
                      奖励内容
                    </h3>
                    <div className="flex items-center gap-4 mb-4">
                      {selectedMail.fire_coins_reward > 0 && (
                        <div className="text-center">
                          <div className="text-2xl font-bold text-[#f59e0b]">{selectedMail.fire_coins_reward}</div>
                          <div className="text-xs text-[#6b7280]">火币</div>
                        </div>
                      )}
                      {selectedMail.contribution_points_reward > 0 && (
                        <div className="text-center">
                          <div className="text-2xl font-bold text-green-400">{selectedMail.contribution_points_reward}</div>
                          <div className="text-xs text-[#6b7280]">贡献点</div>
                        </div>
                      )}
                    </div>

                    {selectedMail.claim_condition !== 'none' && (
                      <p className="text-xs text-[#6b7280] mb-3">
                        领取条件: {
                          selectedMail.claim_condition === 'viewed' ? '查看邮件后可领取' :
                          selectedMail.claim_condition === 'viewed_announcement' ? '查看指定公告后可领取' :
                          selectedMail.claim_condition === 'viewed_post' ? '查看指定帖子后可领取' :
                          '条件未满足'
                        }
                      </p>
                    )}

                    {selectedMail.is_claimed ? (
                      <div className="flex items-center justify-center gap-2 py-3 bg-green-500/10 rounded-lg text-green-400">
                        <CheckIcon className="w-5 h-5" />
                        <span>已领取</span>
                      </div>
                    ) : (
                      <button
                        onClick={() => claimReward(selectedMail.id)}
                        disabled={claiming === selectedMail.id}
                        className="w-full bg-[#f59e0b] hover:bg-[#d97706] text-[#0f1117] font-semibold py-3 rounded-lg transition-colors disabled:opacity-50"
                      >
                        {claiming === selectedMail.id ? '领取中...' : '领取奖励'}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
    </ResponsiveLayout>
  );
}
