'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  ChevronLeftIcon,
  GiftIcon,
  CheckIcon,
  HelpCircleIcon,
} from '@/components/icons';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

export default function RedeemCodePage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<{
    type: 'success' | 'error';
    message: string;
    reward?: any;
  } | null>(null);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      setUser(JSON.parse(userStr));
    } else {
      router.push('/login');
    }
  }, [router]);

  const handleRedeem = async () => {
    if (!user || !code.trim()) return;

    setLoading(true);
    setResult(null);

    try {
      const response = await fetch('/api/redeem', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          code: code.trim().toUpperCase(),
        }),
      });

      const data = await response.json();

      if (data.success) {
        setResult({
          type: 'success',
          message: data.message,
          reward: data.reward,
        });
        setCode('');

        // 刷新用户信息
        if (data.reward?.type === 'coins') {
          setUser({ ...user, fire_coins: (user.fire_coins || 0) + data.reward.amount });
          localStorage.setItem('user', JSON.stringify({
            ...user,
            fire_coins: (user.fire_coins || 0) + data.reward.amount,
          }));
        }
      } else {
        setResult({
          type: 'error',
          message: data.error || '兑换失败',
        });
      }
    } catch (error) {
      setResult({
        type: 'error',
        message: '兑换失败，请重试',
      });
    } finally {
      setLoading(false);
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      handleRedeem();
    }
  };

  if (!user) {
    return null;
  }

  return (
    <ResponsiveLayout user={user} title="兑换码" showRightPanel={false}>
    <div className="min-h-screen bg-[#0f1117]">
      {/* 顶部导航栏 */}
      <header className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-md mx-auto px-4 h-12 flex items-center justify-between">
          <button onClick={() => router.back()} className="text-[#9ca3af] hover:text-[#f9fafb]">
            <ChevronLeftIcon size={20} />
          </button>
          <h1 className="text-base font-semibold text-[#f9fafb]">兑换码</h1>
          <div className="w-5" />
        </div>
      </header>

      <div className="max-w-md mx-auto px-4 py-6">
        {/* 主要内容 */}
        <div className="lg-card rounded-2xl p-6 mb-4">
          {/* 图标 */}
          <div className="w-16 h-16 bg-gradient-to-br from-orange-100 to-red-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <GiftIcon size={32} className="text-orange-400" />
          </div>

          {/* 标题 */}
          <h2 className="text-xl font-bold text-[#f9fafb] text-center mb-2">
            兑换专属好礼
          </h2>
          <p className="text-sm text-[#9ca3af] text-center mb-6">
            输入兑换码，领取火币、主题或贡献点
          </p>

          {/* 输入框 */}
          <div className="mb-4">
            <input
              type="text"
              value={code}
              onChange={(e) => {
                setCode(e.target.value.toUpperCase());
                setResult(null);
              }}
              onKeyPress={handleKeyPress}
              placeholder="请输入兑换码"
              maxLength={20}
              className="w-full px-4 py-3 text-center text-lg tracking-wider border-2 border-[#2d323c] rounded-xl focus:outline-none focus:border-orange-500 focus:ring-4 focus:ring-orange-100 transition-all uppercase font-medium"
              disabled={loading}
            />
          </div>

          {/* 结果提示 */}
          {result && (
            <div
              className={`mb-4 p-3 rounded-xl flex items-start gap-3 ${
                result.type === 'success'
                  ? 'bg-green-500/10 text-green-300 border border-green-500/20'
                  : 'bg-red-500/10 text-red-300 border border-red-500/20'
              }`}
            >
              {result.type === 'success' ? (
                <CheckIcon size={18} className="flex-shrink-0 mt-0.5" />
              ) : (
                <HelpCircleIcon size={18} className="flex-shrink-0 mt-0.5" />
              )}
              <div className="flex-1">
                <p className="font-medium text-sm">{result.message}</p>
                {result.reward && (
                  <div className="mt-2 text-xs bg-[#181b22] rounded-lg p-2">
                    {result.reward.type === 'coins' && (
                      <div className="flex items-center gap-1">
                        <span className="text-orange-500">🔥</span>
                        <span className="font-bold">+{result.reward.amount}</span>
                      </div>
                    )}
                    {result.reward.type === 'theme' && (
                      <div className="flex items-center gap-1">
                        <span className="text-purple-500">🎨</span>
                        <span className="font-bold">+1 主题</span>
                      </div>
                    )}
                    {result.reward.type === 'contribution_points' && (
                      <div className="flex items-center gap-1">
                        <span className="text-blue-500">⭐</span>
                        <span className="font-bold">+{result.reward.amount} 贡献点</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 兑换按钮 */}
          <button
            onClick={handleRedeem}
            disabled={loading || !code.trim()}
            className="w-full py-3 bg-gradient-to-r from-orange-500 to-red-500 text-white rounded-xl text-sm font-medium hover:from-orange-600 hover:to-red-600 transition-all shadow-lg shadow-orange-500/20 disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed"
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                兑换中...
              </span>
            ) : (
              '立即兑换'
            )}
          </button>
        </div>

        {/* 使用说明 */}
        <div className="lg-card rounded-2xl p-4">
          <h3 className="text-sm font-semibold text-[#f9fafb] mb-3">使用说明</h3>
          <div className="space-y-2 text-xs text-[#9ca3af]">
            <p>• 兑换码不区分大小写，建议全部输入大写</p>
            <p>• 每个兑换码只能使用一次，请妥善保管</p>
            <p>• 兑换码可能有有效期，请及时使用</p>
            <p>• 兑换成功后，奖励将直接发放到您的账户</p>
          </div>
        </div>

        {/* 当前火币显示 */}
        {user.fire_coins !== undefined && (
          <div className="mt-4 bg-gradient-to-r from-orange-50 to-red-50 rounded-2xl p-4 border border-orange-500/20">
            <div className="flex items-center justify-between">
              <span className="text-sm text-[#e5e7eb]">当前火币</span>
              <span className="text-xl font-bold text-orange-400 flex items-center gap-1">
                🔥 {user.fire_coins}
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
    </ResponsiveLayout>
  );
}
