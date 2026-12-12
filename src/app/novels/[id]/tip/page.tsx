'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { 
  ChevronRightIcon,
  XIcon,
  GiftIcon,
  UserIcon,
  HeartIcon,
  CheckIcon,
  AlertIcon,
} from '@/components/icons';
import AdBanner from '@/components/AdBanner';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

interface User {
  id: number;
  email: string;
  contribution_points?: number;
  email_display?: string;
}

interface Novel {
  id: number;
  title: string;
  author_name: string;
  author_id: number;
}

export default function NovelTipPage() {
  const router = useRouter();
  const params = useParams();
  const novelId = params.id as string;
  const [user, setUser] = useState<User | null>(null);
  const [novel, setNovel] = useState<Novel | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [rewardAmount, setRewardAmount] = useState('10');
  const [rewardMessage, setRewardMessage] = useState('');
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    const initPage = async () => {
      const userStr = localStorage.getItem('user');
      if (!userStr) {
        router.push('/login');
        return;
      }
      const userData = JSON.parse(userStr);
      setUser(userData);

      await fetchNovelDetail();
      await fetchUserData(userData.id);
      setLoading(false);
    };

    initPage();
  }, [router, novelId]);

  const fetchNovelDetail = async () => {
    try {
      const res = await fetch(`/api/novels/${novelId}`);
      const data = await res.json();
      if (data.success) {
        setNovel(data.novel);
      }
    } catch (error) {
      console.error('获取小说详情失败:', error);
    }
  };

  const fetchUserData = async (userId: number) => {
    try {
      const response = await fetch(`/api/users/me`);
      const data = await response.json();
      if (data.success && data.user) {
        setUser(data.user);
        localStorage.setItem('user', JSON.stringify(data.user));
      }
    } catch (error) {
      console.error('获取用户数据失败:', error);
    }
  };

  const showMessage = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 5000);
  };

  const handleReward = async () => {
    if (!user) {
      showMessage('error', '请先登录');
      return;
    }

    const amount = parseInt(rewardAmount);
    if (!amount || amount <= 0) {
      showMessage('error', '请输入有效的打赏金额');
      return;
    }

    if (user.contribution_points && user.contribution_points < amount) {
      showMessage('error', `您的🔥币不足，当前拥有 ${user.contribution_points} 币`);
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/novels/${novelId}/tip`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          amount,
          message: rewardMessage
        })
      });

      const data = await res.json();
      if (data.success) {
        showMessage('success', `打赏成功！感谢您的 ${amount} 🔥币`);
        setRewardAmount('10');
        setRewardMessage('');
        // 刷新用户数据
        await fetchUserData(user.id);
      } else {
        showMessage('error', data.error || '打赏失败');
      }
    } catch (error) {
      console.error('打赏失败:', error);
      showMessage('error', '网络错误，请重试');
    } finally {
      setSubmitting(false);
    }
  };

  const formatEmail = (email: string) => {
    const parts = email.split('@');
    if (parts.length === 2) {
      const name = parts[0];
      const masked = name.length > 3 
        ? name.substring(0, 3) + '***' 
        : name;
      return masked + '@' + parts[1];
    }
    return email;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#181b22] flex items-center justify-center">
        <div className="w-12 h-12 border-2 border-[#2d323c] border-t-gray-900 rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <ResponsiveLayout user={user} title="打赏" showRightPanel={false}>
    <div className="min-h-screen bg-[#181b22]">
      {/* 顶部导航栏 */}
      <header className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-2xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <button 
              onClick={() => router.back()}
              className="flex items-center gap-1 text-[#9ca3af] active:text-[#f9fafb]"
            >
              <ChevronRightIcon size={16} className="rotate-180" />
              <span className="text-sm">返回</span>
            </button>
            
            <h1 className="text-base font-semibold text-[#f9fafb]">打赏作者</h1>
            
            <div className="w-16"></div>
          </div>
        </div>
      </header>

      {/* 消息提示 */}
      {message && (
        <div className={`px-4 py-3 border-b ${
          message.type === 'success' 
            ? 'bg-green-500/10 border-green-500/20 text-green-300' 
            : 'bg-red-500/10 border-red-500/20 text-red-300'
        }`}>
          <div className="max-w-2xl mx-auto flex items-center gap-3">
            {message.type === 'success' ? (
              <CheckIcon size={16} />
            ) : (
              <AlertIcon size={16} />
            )}
            <span className="text-sm">{message.text}</span>
            <button 
              onClick={() => setMessage(null)}
              className="ml-auto text-current"
            >
              <XIcon size={16} />
            </button>
          </div>
        </div>
      )}

      {/* 主内容区域 */}
      <div className="max-w-2xl mx-auto px-4 pt-4 pb-8">
        {/* 小说信息 */}
        {novel && (
          <div className="mb-6 p-4 bg-[#0f1117] rounded-xl">
            <div className="flex items-start gap-3">
              <div className="w-12 h-12 bg-orange-500/15 rounded-lg flex items-center justify-center flex-shrink-0">
                <GiftIcon size={24} className="text-orange-500" />
              </div>
              <div className="flex-1">
                <h2 className="text-base font-semibold text-[#f9fafb] mb-1">{novel.title}</h2>
                <div className="flex items-center gap-2 text-sm text-[#9ca3af]">
                  <UserIcon size={14} />
                  <span>{novel.author_name}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 用户余额 */}
        <div className="mb-6 p-4 bg-[#0f1117] rounded-xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-gray-900 rounded-full flex items-center justify-center">
                <span className="text-lg">🔥</span>
              </div>
              <div>
                <p className="text-xs text-[#6b7280]">我的🔥币</p>
                <p className="text-2xl font-bold text-[#f9fafb]">{user?.contribution_points || 0}</p>
              </div>
            </div>
            <button
              onClick={() => router.push('/tasks')}
              className="px-3 py-1.5 bg-[#181b22] border border-[#2d323c] rounded-lg text-xs font-medium active:bg-[#0f1117]"
            >
              获取🔥币
            </button>
          </div>
        </div>

        {/* 广告位 */}
        <div className="mb-6">
          <AdBanner slotId="novel_tip_top" type="banner" className="rounded-xl overflow-hidden" />
        </div>

        {/* 打赏金额选择 */}
        <div className="mb-6">
          <label className="block text-sm font-medium text-[#f9fafb] mb-3">
            打赏金额
          </label>
          <div className="grid grid-cols-4 gap-2 mb-3">
            {['1', '5', '10', '20', '50', '100', '200', '500'].map((amount) => (
              <button
                key={amount}
                onClick={() => setRewardAmount(amount)}
                className={`py-3 rounded-xl text-sm font-medium transition-all ${
                  rewardAmount === amount
                    ? 'bg-gray-900 text-white'
                    : 'bg-[#0f1117] text-[#e5e7eb] active:bg-[#23272f]'
                }`}
              >
                {amount}
              </button>
            ))}
          </div>
          
          <div className="relative">
            <input
              type="number"
              min="1"
              value={rewardAmount}
              onChange={(e) => setRewardAmount(e.target.value)}
              placeholder="自定义金额"
              className="w-full px-4 py-3 lg-input rounded-xl text-sm focus:outline-none focus:border-[#2d323c]"
            />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-[#6b7280] text-sm">
              🔥币
            </span>
          </div>
        </div>

        {/* 留言 */}
        <div className="mb-6">
          <label className="block text-sm font-medium text-[#f9fafb] mb-3">
            留言（选填）
          </label>
          <textarea
            value={rewardMessage}
            onChange={(e) => setRewardMessage(e.target.value)}
            placeholder="写一句鼓励的话..."
            rows={3}
            maxLength={200}
            className="w-full px-4 py-3 lg-input rounded-xl text-sm focus:outline-none focus:border-[#2d323c] resize-none"
          />
          <p className="text-xs text-[#6b7280] mt-1 text-right">
            {rewardMessage.length}/200
          </p>
        </div>

        {/* 温馨提示 */}
        <div className="mb-6 p-4 bg-yellow-500/10 border border-yellow-500/20 rounded-xl">
          <div className="flex gap-3">
            <AlertIcon size={18} className="text-yellow-400 flex-shrink-0 mt-0.5" />
            <div className="text-sm text-yellow-300">
              <p className="font-semibold mb-1">打赏须知</p>
              <ul className="space-y-1 text-yellow-300">
                <li>• 打赏是对作者的支持和鼓励</li>
                <li>• 打赏后🔥币将直接转给作者，平台不抽成</li>
                <li>• 请理性消费，量力而行</li>
              </ul>
            </div>
          </div>
        </div>

        {/* 打赏按钮 */}
        <div className="mb-6 p-4 bg-gradient-to-r from-orange-50 to-amber-50 border border-orange-500/20 rounded-xl">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <HeartIcon size={20} className="text-orange-500" />
              <span className="text-sm font-medium text-[#f9fafb]">感谢支持</span>
            </div>
            <div className="flex items-baseline gap-0.5">
              <span className="text-3xl font-bold text-[#f9fafb]">{rewardAmount}</span>
              <span className="text-sm text-[#6b7280]">🔥币</span>
            </div>
          </div>
          
          <button
            onClick={handleReward}
            disabled={submitting || !rewardAmount || parseInt(rewardAmount) <= 0}
            className={`w-full py-4 rounded-xl text-lg font-semibold transition-all ${
              submitting || !rewardAmount || parseInt(rewardAmount) <= 0
                ? 'bg-[#23272f] text-[#6b7280] cursor-not-allowed'
                : 'bg-gradient-to-r from-orange-500 to-amber-500 text-white active:from-orange-600 active:to-amber-600'
            }`}
          >
            {submitting ? (
              <div className="flex items-center justify-center gap-2">
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                <span>处理中...</span>
              </div>
            ) : (
              '确认打赏'
            )}
          </button>
        </div>
      </div>
    </div>
    </ResponsiveLayout>
  );
}
