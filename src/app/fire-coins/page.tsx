'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import { 
  ChevronLeftIcon, 
  ArrowDownIcon,
  ArrowUpIcon,
  RefreshIcon,
  CloseIcon,
  QrCodeIcon,
  CameraIcon,
  CoinIcon,
  GiftIcon,
} from '@/components/icons';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import DesktopFireCoins from '@/components/desktop/DesktopFireCoins';
import { useIsDesktop } from '@/hooks/use-device';

interface FireCoinHistory {
  id: number;
  points: number;
  type: 'earn' | 'spend' | 'reward';
  reason: string;
  createdAt: string;
}

export default function FireCoinsPage() {
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const [user, setUser] = useState<any>(null);
  const [fireCoins, setFireCoins] = useState<number>(0);
  const [contributionPoints, setContributionPoints] = useState<number>(0);
  const [history, setHistory] = useState<FireCoinHistory[]>([]);
  const [loading, setLoading] = useState(true);
  const [showExchangeModal, setShowExchangeModal] = useState(false);
  const [exchangeDirection, setExchangeDirection] = useState<'toFirecoins' | 'toPoints'>('toFirecoins');
  const [exchangeAmount, setExchangeAmount] = useState('');
  const [exchanging, setExchanging] = useState(false);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/login');
      return;
    }
    const userData = JSON.parse(userStr);
    setUser(userData);
    loadFireCoins(userData.id);
  }, [router]);

  const loadFireCoins = async (userId: number) => {
    try {
      const response = await fetch('/api/user/fire-coins', {
        headers: { 'Authorization': `Bearer ${userId}` },
      });
      const data = await response.json();
      if (data.success) {
        setFireCoins(data.fireCoins || 0);
        setContributionPoints(data.contributionPoints || 0);
        setHistory(data.history || []);
      }
    } catch (error) {
      console.error('加载🔥币信息失败:', error);
    } finally {
      setLoading(false);
    }
  };

  // 贡献点 -> 🔥币
  const handleExchangeToFirecoins = async () => {
    if (!user) {
      alert('用户信息加载中，请稍后再试');
      return;
    }

    const amount = parseInt(exchangeAmount);

    if (!amount || amount <= 0 || isNaN(amount)) {
      alert('请输入有效的兑换数量');
      return;
    }

    const pointsNeeded = amount * 10; // 10贡献点 = 1🔥币

    if (pointsNeeded > contributionPoints) {
      alert(`贡献点不足，兑换${amount}🔥币需要${pointsNeeded}贡献点，当前仅有${contributionPoints}贡献点`);
      return;
    }

    setExchanging(true);
    try {
      const response = await fetch('/api/user/fire-coins/exchange', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${user.id}`,
        },
        body: JSON.stringify({ amount }),
      });
      const data = await response.json();
      if (data.success) {
        alert(`兑换成功！\n兑换${amount}🔥币，消耗${pointsNeeded}贡献点`);
        setShowExchangeModal(false);
        setExchangeAmount('');
        setExchangeDirection('toFirecoins');
        const userStr = localStorage.getItem('user');
        if (userStr) {
          const userData = JSON.parse(userStr);
          userData.contributionPoints = data.contributionPoints;
          localStorage.setItem('user', JSON.stringify(userData));
        }
        loadFireCoins(user.id);
      } else {
        alert(data.error || '兑换失败');
      }
    } catch (error) {
      alert('兑换失败，请重试');
    } finally {
      setExchanging(false);
    }
  };

  // 🔥币 -> 贡献点
  const handleExchangeToPoints = async () => {
    if (!user) {
      alert('用户信息加载中，请稍后再试');
      return;
    }

    const amount = parseInt(exchangeAmount);

    if (!amount || amount <= 0 || isNaN(amount)) {
      alert('请输入有效的兑换数量');
      return;
    }

    if (amount > fireCoins) {
      alert(`🔥币不足，需要${amount}🔥币，当前仅有${fireCoins}🔥币`);
      return;
    }

    setExchanging(true);
    try {
      const response = await fetch('/api/user/fire-coins/exchange-to-points', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${user.id}`,
        },
        body: JSON.stringify({ amount }),
      });
      const data = await response.json();
      if (data.success) {
        alert(`兑换成功！\n兑换${data.pointsGained}贡献点，消耗${amount}🔥币`);
        setShowExchangeModal(false);
        setExchangeAmount('');
        setExchangeDirection('toFirecoins');
        const userStr = localStorage.getItem('user');
        if (userStr) {
          const userData = JSON.parse(userStr);
          userData.fireCoins = data.fireCoins;
          localStorage.setItem('user', JSON.stringify(userData));
        }
        loadFireCoins(user.id);
      } else {
        alert(data.error || '兑换失败');
      }
    } catch (error) {
      alert('兑换失败，请重试');
    } finally {
      setExchanging(false);
    }
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return '刚刚';
    if (minutes < 60) return `${minutes}分钟前`;
    if (hours < 24) return `${hours}小时前`;
    if (days < 30) return `${days}天前`;

    return date.toLocaleDateString('zh-CN');
  };

  // 计算兑换预览
  const exchangePreview = () => {
    const amount = parseInt(exchangeAmount) || 0;
    if (exchangeDirection === 'toFirecoins') {
      return { cost: amount * 10, gain: amount, unit: '贡献点', gainUnit: '🔥币' };
    } else {
      return { cost: amount, gain: Math.floor(amount * 8), unit: '🔥币', gainUnit: '贡献点' };
    }
  };

  const preview = exchangePreview();

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#2d323c] border-t-gray-900 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <ResponsiveLayout user={user} title="火币" showRightPanel={false}>
    {isDesktop ? (
      <DesktopFireCoins
        user={user}
        fireCoins={fireCoins}
        contributionPoints={contributionPoints}
        transactions={history.map(h => ({
          id: h.id,
          type: h.type,
          amount: h.points,
          description: h.reason,
          createdAt: h.createdAt,
        }))}
        onNavigate={(path) => router.push(path)}
        formatTime={formatTime}
      />
    ) : (
    <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0">
      {/* 顶部导航栏 */}
      <header className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-2xl mx-auto px-4 h-12 flex items-center justify-between">
          <button onClick={() => router.back()} className="text-[#9ca3af] hover:text-[#f9fafb]">
            <ChevronLeftIcon size={20} />
          </button>
          <h1 className="text-base font-semibold text-[#f9fafb]">火币管理</h1>
          <div className="w-5" />
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 py-6 space-y-4">
        {/* 余额卡片 */}
        <div className="bg-gradient-to-br from-orange-500 to-red-500 rounded-2xl p-6 text-white shadow-lg shadow-orange-200">
          <div className="text-center">
            <div className="text-xs text-white/70 uppercase tracking-wider mb-2">当前余额</div>
            <div className="text-4xl font-bold mb-1">
              {fireCoins.toLocaleString()}
            </div>
            <div className="text-sm text-white/70">🔥币</div>
          </div>
          <div className="mt-4 pt-4 border-t border-white/20 flex justify-center">
            <button
              onClick={() => router.push('/fire-coins/recharge')}
              className="px-8 py-2 bg-[#181b22] text-orange-500 text-sm font-semibold rounded-xl shadow hover:shadow-md transition-shadow"
            >
              充值🔥币
            </button>
          </div>
          <div className="mt-3 flex justify-center">
            <span className="text-xs text-white/50">贡献点 {contributionPoints.toLocaleString()}</span>
          </div>
        </div>

        {/* 操作按钮 */}
        <div className="grid grid-cols-3 gap-2">
          <button
            onClick={() => router.push('/fire-coins/recharge')}
            className="lg-card lg-hover rounded-2xl p-4 text-center"
          >
            <div className="w-10 h-10 rounded-xl bg-orange-500/10 flex items-center justify-center mb-3 mx-auto">
              <CoinIcon size={18} className="text-orange-500" />
            </div>
            <span className="text-sm font-medium text-[#f9fafb]">充值</span>
            <p className="text-xs text-[#9ca3af] mt-1">支付宝/微信</p>
          </button>

          <button
            onClick={() => router.push('/fire-coins/receive')}
            className="lg-card lg-hover rounded-2xl p-4 text-center"
          >
            <div className="w-10 h-10 rounded-xl bg-green-500/10 flex items-center justify-center mb-3 mx-auto">
              <QrCodeIcon size={18} className="text-green-400" />
            </div>
            <span className="text-sm font-medium text-[#f9fafb]">收款码</span>
            <p className="text-xs text-[#9ca3af] mt-1">生成收款码</p>
          </button>

          <button
            onClick={() => router.push('/fire-coins/scan')}
            className="lg-card lg-hover rounded-2xl p-4 text-center"
          >
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center mb-3 mx-auto">
              <CameraIcon size={18} className="text-blue-400" />
            </div>
            <span className="text-sm font-medium text-[#f9fafb]">扫一扫</span>
            <p className="text-xs text-[#9ca3af] mt-1">扫码支付</p>
          </button>
        </div>

        {/* 兑换 */}
        <div className="lg-card rounded-2xl overflow-hidden">
          <div className="px-4 py-3 border-b border-[#23272f]">
            <h2 className="text-sm font-semibold text-[#f9fafb]">贡献点 ↔ 🔥币 双向兑换</h2>
          </div>
          
          {/* 兑换方向切换 */}
          <div className="flex border-b border-[#23272f]">
            <button
              onClick={() => { setExchangeDirection('toFirecoins'); setExchangeAmount(''); }}
              className={`flex-1 py-3 text-sm font-medium transition-colors ${
                exchangeDirection === 'toFirecoins' 
                  ? 'text-orange-400 border-b-2 border-orange-500' 
                  : 'text-[#9ca3af] hover:text-[#e5e7eb]'
              }`}
            >
              <div className="flex items-center justify-center gap-1.5">
                <ArrowDownIcon size={14} />
                <span>贡献点 → 🔥币</span>
              </div>
            </button>
            <button
              onClick={() => { setExchangeDirection('toPoints'); setExchangeAmount(''); }}
              className={`flex-1 py-3 text-sm font-medium transition-colors ${
                exchangeDirection === 'toPoints' 
                  ? 'text-blue-400 border-b-2 border-blue-500' 
                  : 'text-[#9ca3af] hover:text-[#e5e7eb]'
              }`}
            >
              <div className="flex items-center justify-center gap-1.5">
                <ArrowUpIcon size={14} />
                <span>🔥币 → 贡献点</span>
              </div>
            </button>
          </div>

          {/* 兑换内容 */}
          <div className="p-4 space-y-4">
            {/* 规则说明 */}
            <div className="p-3 bg-[#0f1117] rounded-xl text-xs">
              {exchangeDirection === 'toFirecoins' ? (
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[#9ca3af]">兑换比例</span>
                    <span className="font-medium text-[#f9fafb]">10 贡献点 = 1 🔥币</span>
                  </div>
                  <div className="text-[#6b7280]">免费兑换，无损耗</div>
                </div>
              ) : (
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-[#9ca3af]">兑换比例</span>
                    <span className="font-medium text-[#f9fafb]">1 🔥币 = 8 贡献点</span>
                  </div>
                  <div className="text-amber-400">⚠️ 有20%损耗，请谨慎操作</div>
                </div>
              )}
            </div>

            {/* 输入 */}
            <div>
              <label className="block text-xs font-medium text-[#e5e7eb] mb-1.5">
                {exchangeDirection === 'toFirecoins' ? '当前贡献点' : '当前🔥币'}
              </label>
              <div className="px-3 py-2.5 bg-[#0f1117] border border-[#23272f] rounded-xl text-sm text-[#e5e7eb]">
                {exchangeDirection === 'toFirecoins' 
                  ? `${contributionPoints.toLocaleString()} 贡献点`
                  : `${fireCoins.toLocaleString()} 🔥币`
                }
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#e5e7eb] mb-1.5">
                {exchangeDirection === 'toFirecoins' ? '兑换数量（🔥币）' : '兑换数量（🔥币）'}
              </label>
              <div className="relative">
                <input
                  type="number"
                  value={exchangeAmount}
                  onChange={(e) => setExchangeAmount(e.target.value)}
                  placeholder="请输入兑换数量"
                  className="w-full px-3 py-2.5 lg-input rounded-xl text-sm focus:outline-none focus:border-[#2d323c] pr-10"
                />
                <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#6b7280]">🔥币</span>
              </div>
              {exchangeAmount && !isNaN(parseInt(exchangeAmount)) && parseInt(exchangeAmount) > 0 && (
                <div className="mt-2 p-3 bg-[#0f1117] rounded-xl text-xs text-[#9ca3af]">
                  <div className="flex items-center justify-between">
                    <span>消耗</span>
                    <span className="font-medium text-[#f9fafb]">{preview.cost.toLocaleString()} {preview.unit}</span>
                  </div>
                  <div className="flex items-center justify-between mt-1">
                    <span>获得</span>
                    <span className="font-bold text-green-400">+{preview.gain.toLocaleString()} {preview.gainUnit}</span>
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={exchangeDirection === 'toFirecoins' ? handleExchangeToFirecoins : handleExchangeToPoints}
              disabled={exchanging || !exchangeAmount || parseInt(exchangeAmount) <= 0}
              className="w-full py-3 bg-gradient-to-r from-orange-500 to-red-500 text-white text-sm font-semibold rounded-xl disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {exchanging ? '兑换中...' : '确认兑换'}
            </button>
          </div>
        </div>

        {/* 快捷兑换码 */}
        <button
          onClick={() => router.push('/redeem')}
          className="w-full lg-card rounded-2xl p-4 hover:border-[#2d323c] transition-colors text-left"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center">
              <GiftIcon size={18} className="text-amber-400" />
            </div>
            <div className="flex-1">
              <span className="text-sm font-medium text-[#f9fafb]">兑换码</span>
              <p className="text-xs text-[#9ca3af] mt-0.5">输入兑换码领取🔥币或贡献点</p>
            </div>
          </div>
        </button>

        {/* 交易记录 */}
        <div className="lg-card rounded-2xl">
          <div className="px-4 py-3 border-b border-[#23272f]">
            <h2 className="text-sm font-semibold text-[#f9fafb]">交易记录</h2>
          </div>

          {history.length === 0 ? (
            <div className="p-8 text-center">
              <div className="w-12 h-12 mx-auto mb-3 bg-[#23272f] rounded-xl flex items-center justify-center">
                <ArrowDownIcon size={20} className="text-[#6b7280]" />
              </div>
              <p className="text-sm text-[#9ca3af]">暂无交易记录</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100 max-h-96 overflow-y-auto">
              {history.map((item) => (
                <div key={item.id} className="px-4 py-3 flex items-center justify-between">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className={`text-xs ${item.points > 0 ? 'text-green-400' : 'text-red-500'}`}>
                        {item.type === 'earn' ? '收入' : item.type === 'spend' ? '支出' : '奖励'}
                      </span>
                      <span className="text-xs text-[#6b7280]">{formatTime(item.createdAt)}</span>
                    </div>
                    <p className="text-sm text-[#e5e7eb] truncate">{item.reason}</p>
                  </div>
                  <div className={`text-sm font-semibold ml-4 ${item.points > 0 ? 'text-green-400' : 'text-red-500'}`}>
                    {item.points > 0 ? '+' : ''}{item.points}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 获取方式说明 */}
        <div className="lg-card rounded-2xl p-4">
          <h3 className="text-sm font-semibold text-[#f9fafb] mb-3">🔥币获取与兑换</h3>
          <div className="space-y-3">
            <div className="p-3 bg-orange-500/10 rounded-xl">
              <div className="text-xs font-medium text-orange-300 mb-1">充值（推荐）</div>
              <div className="text-xs text-orange-400">1元 = 10🔥币，即时到账，支持支付宝/微信</div>
            </div>
            <div className="p-3 bg-purple-500/10 rounded-xl">
              <div className="text-xs font-medium text-purple-300 mb-1">贡献点 → 🔥币</div>
              <div className="text-xs text-purple-400">10贡献点 = 1🔥币，无损耗</div>
            </div>
            <div className="p-3 bg-blue-500/10 rounded-xl">
              <div className="text-xs font-medium text-blue-300 mb-1">🔥币 → 贡献点</div>
              <div className="text-xs text-blue-400">1🔥币 = 8贡献点（有20%损耗）</div>
            </div>
            <div className="p-3 bg-amber-500/10 rounded-xl">
              <div className="text-xs font-medium text-amber-300 mb-1">兑换码</div>
              <div className="text-xs text-amber-400">输入兑换码领取🔥币或贡献点</div>
            </div>
          </div>
        </div>
      </div>

      <BottomNavigation />
    </div>
    )}
    </ResponsiveLayout>
  );
}
