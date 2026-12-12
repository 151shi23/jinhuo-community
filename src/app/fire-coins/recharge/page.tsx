'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Suspense } from 'react';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import {
  ChevronLeftIcon,
  CheckIcon,
} from '@/components/icons';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import { useIsDesktop } from '@/hooks/use-device';

// 1元 = 10🔥币
const YUAN_TO_FIRECOINS = 10;

// 充值档位
const RECHARGE_TIERS = [
  { id: 'tier1', yuan: 1, label: '1元', popular: false },
  { id: 'tier2', yuan: 6, label: '6元', popular: false },
  { id: 'tier3', yuan: 30, label: '30元', popular: true },
  { id: 'tier4', yuan: 68, label: '68元', popular: false },
  { id: 'tier5', yuan: 128, label: '128元', popular: false },
  { id: 'tier6', yuan: 328, label: '328元', popular: false },
  { id: 'tier7', yuan: 648, label: '648元', popular: false },
];

// 支付方式 - 微信和支付宝
const PAY_METHODS = [
  { 
    id: 'alipay', 
    label: '支付宝', 
    desc: '推荐',
    color: 'blue',
    icon: (
      <svg viewBox="0 0 24 24" className="w-6 h-6" fill="currentColor">
        <path d="M8.56 2.9A7 7 0 0 1 12 2.02c1.5 0 2.9.47 4.05 1.26l.82.51-.27 1.03c-.34 1.3-1.35 2.37-2.67 2.79-.24.08-.5.1-.77.07-.26-.03-.52-.13-.76-.28a2.1 2.1 0 0 0-.82-.33c-.45-.08-.92-.02-1.34.17-.42.19-.78.5-1.02.9l-2.28 3.78a4.5 4.5 0 0 0-.76-.07 4.4 4.4 0 0 0-3.17 1.5c-.9.9-1.47 2.09-1.57 3.38l-.14 1.88-1.67.27a.6.6 0 0 1-.69-.6l.01-.12c.01-.17.07-.33.16-.46l1.51-2.17a1.5 1.5 0 0 0-.38-2.1L1.35 9.27a.6.6 0 0 1-.27-.57c.01-.13.05-.26.13-.36l2.5-3.45a7.1 7.1 0 0 1 1.6-1.54c.85-.63 1.84-1.04 2.88-1.2l.37-.06z"/>
      </svg>
    ),
  },
  { 
    id: 'wxpay', 
    label: '微信支付', 
    desc: '便捷',
    color: 'green',
    icon: (
      <svg viewBox="0 0 24 24" className="w-6 h-6" fill="currentColor">
        <path d="M8.56 2a9 9 0 0 0-7.87 13.6l2.13 1.97a.7.7 0 0 1 .36.64l-.25 2.27a.5.5 0 0 0 .73.54l1.96-1.4a9 9 0 0 0 13.34-6.6 9 9 0 0 0-9.4-11.98zm4.74 6.53c-.45.54-1.08.87-1.7.87-.62 0-1.25-.33-1.7-.87-.47-.56-.75-1.33-.75-2.07 0-.74.28-1.51.75-2.07.45-.54 1.08-.87 1.7-.87.62 0 1.25.33 1.7.87.47.56.75 1.33.75 2.07 0 .74-.28 1.51-.75 2.07z"/>
      </svg>
    ),
  },
];

function RechargeContent() {
  const router = useRouter();
  const isDesktop = useIsDesktop();
  const [user, setUser] = useState<any>(null);
  const [selectedTier, setSelectedTier] = useState<string>('tier3');
  const [customAmount, setCustomAmount] = useState('');
  const [isCustom, setIsCustom] = useState(false);
  const [payMethod, setPayMethod] = useState<string>('alipay');
  const [fireCoins, setFireCoins] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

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
      }
    } catch (error) {
      console.error('加载火币信息失败:', error);
    } finally {
      setLoading(false);
    }
  };

  // 当前选择的金额
  const currentYuan = isCustom 
    ? (parseFloat(customAmount) || 0) 
    : (RECHARGE_TIERS.find(t => t.id === selectedTier)?.yuan || 0);
  const currentFireCoins = Math.floor(currentYuan * YUAN_TO_FIRECOINS);

  const handleTierSelect = (tierId: string) => {
    setSelectedTier(tierId);
    setIsCustom(false);
    setCustomAmount('');
  };

  const handleCustomFocus = () => {
    setIsCustom(true);
    setSelectedTier('');
  };

  const handleCustomAmountChange = (value: string) => {
    // 只允许数字和小数点
    const cleaned = value.replace(/[^\d.]/g, '');
    // 限制小数点后2位
    const parts = cleaned.split('.');
    if (parts.length > 2) return;
    if (parts[1] && parts[1].length > 2) return;
    setCustomAmount(cleaned);
  };

  const handleRecharge = async () => {
    if (!user) {
      alert('请先登录');
      return;
    }

    if (currentYuan < 1) {
      alert('最低充值1元');
      return;
    }

    if (currentYuan > 5000) {
      alert('单次充值不超过5000元');
      return;
    }

    setSubmitting(true);
    try {
      const response = await fetch('/api/pay/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          amount: currentYuan.toFixed(2),
          payType: payMethod,
        }),
      });

      const data = await response.json();

      if (data.success) {
        // 构建表单并提交到易付通
        const form = document.createElement('form');
        form.method = 'POST';
        form.action = data.payUrl;

        for (const [key, value] of Object.entries(data.payParams)) {
          const input = document.createElement('input');
          input.type = 'hidden';
          input.name = key;
          input.value = value as string;
          form.appendChild(input);
        }

        document.body.appendChild(form);
        form.submit();
      } else {
        alert(data.error || '创建订单失败');
      }
    } catch (error) {
      console.error('充值失败:', error);
      alert('充值失败，请重试');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#23272f] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#2d323c] border-t-orange-500 rounded-full animate-spin" />
      </div>
    );
  }

  const rechargeUI = (
    <div className="max-w-lg mx-auto px-4 py-6 space-y-5">
      {/* 余额卡片 */}
      <div className="bg-gradient-to-br from-orange-500 to-red-500 rounded-2xl p-6 text-white shadow-lg shadow-orange-200">
        <div className="text-xs text-white/70 uppercase tracking-wider mb-2">当前余额</div>
        <div className="flex items-baseline gap-2">
          <div className="text-4xl font-bold">{fireCoins.toLocaleString()}</div>
          <div className="text-sm text-white/70">🔥币</div>
        </div>
        <div className="mt-4 pt-4 border-t border-white/20 flex items-center justify-between">
          <span className="text-xs text-white/60">1元 = {YUAN_TO_FIRECOINS}🔥币</span>
          <span className="text-xs text-white/60">即时到账</span>
        </div>
      </div>

      {/* 充值档位 */}
      <div className="lg-card rounded-2xl p-4">
        <h2 className="text-sm font-semibold text-[#f9fafb] mb-3">选择充值金额</h2>
        <div className="grid grid-cols-3 gap-2.5">
          {RECHARGE_TIERS.map((tier) => (
            <button
              key={tier.id}
              onClick={() => handleTierSelect(tier.id)}
              className={`relative rounded-xl p-3 text-center border-2 transition-all ${
                selectedTier === tier.id
                  ? 'border-orange-500 bg-orange-500/10'
                  : 'border-[#23272f] bg-[#0f1117] hover:border-[#2d323c]'
              }`}
            >
              {tier.popular && (
                <div className="absolute -top-2 left-1/2 -translate-x-1/2 px-2 py-0.5 bg-orange-500 text-white text-[10px] font-medium rounded-full">
                  热门
                </div>
              )}
              <div className={`text-base font-bold ${selectedTier === tier.id ? 'text-orange-400' : 'text-[#f9fafb]'}`}>
                {tier.label}
              </div>
              <div className={`text-xs mt-1 ${selectedTier === tier.id ? 'text-orange-500' : 'text-[#6b7280]'}`}>
                {tier.yuan * YUAN_TO_FIRECOINS}🔥币
              </div>
              {selectedTier === tier.id && (
                <div className="absolute top-1.5 right-1.5">
                  <CheckIcon size={14} className="text-orange-500" />
                </div>
              )}
            </button>
          ))}
        </div>

        {/* 自定义金额 */}
        <div className="mt-3">
          <div
            className={`relative rounded-xl border-2 transition-all ${
              isCustom ? 'border-orange-500 bg-orange-500/10' : 'border-[#23272f] bg-[#0f1117]'
            }`}
          >
            <div className="flex items-center px-3 py-2.5">
              <span className={`text-xs ${isCustom ? 'text-orange-500' : 'text-[#6b7280]'} mr-2`}>自定义</span>
              <input
                type="text"
                inputMode="decimal"
                value={customAmount}
                onChange={(e) => handleCustomAmountChange(e.target.value)}
                onFocus={handleCustomFocus}
                placeholder="输入金额"
                className={`flex-1 bg-transparent text-sm font-bold outline-none ${
                  isCustom ? 'text-orange-400 placeholder-orange-300' : 'text-[#f9fafb] placeholder-[#6b7280]'
                }`}
              />
              <span className={`text-xs ${isCustom ? 'text-orange-500' : 'text-[#6b7280]'}`}>元</span>
            </div>
          </div>
        </div>
      </div>

      {/* 支付方式 */}
      <div className="lg-card rounded-2xl p-4">
        <h2 className="text-sm font-semibold text-[#f9fafb] mb-3">选择支付方式</h2>
        <div className="space-y-2">
          {PAY_METHODS.map((method) => {
            const isSelected = payMethod === method.id;
            return (
              <button
                key={method.id}
                onClick={() => setPayMethod(method.id)}
                className={`w-full flex items-center gap-3 rounded-xl p-3.5 border-2 transition-all ${
                  isSelected
                    ? method.color === 'blue' ? 'border-blue-500 bg-blue-500/10' : 'border-green-500 bg-green-500/10'
                    : 'border-[#23272f] hover:border-[#2d323c]'
                }`}
              >
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                  method.color === 'blue' ? 'bg-blue-500/15 text-blue-500' : 'bg-green-500/15 text-green-500'
                }`}>
                  {method.icon}
                </div>
                <div className="flex-1 text-left">
                  <div className="text-sm font-medium text-[#f9fafb]">{method.label}</div>
                  <div className="text-xs text-[#6b7280]">{method.desc}</div>
                </div>
                <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                  isSelected ? (method.color === 'blue' ? 'border-blue-500' : 'border-green-500') : 'border-[#2d323c]'
                }`}>
                  {isSelected && (
                    <div className={`w-2.5 h-2.5 rounded-full ${method.color === 'blue' ? 'bg-blue-500' : 'bg-green-500'}`} />
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 充值预览 */}
      {currentYuan > 0 && (
        <div className="lg-card rounded-2xl p-4">
          <div className="flex items-center justify-between">
            <span className="text-sm text-[#9ca3af]">支付金额</span>
            <span className="text-sm font-medium text-[#f9fafb]">{currentYuan.toFixed(2)} 元</span>
          </div>
          <div className="flex items-center justify-between mt-2">
            <span className="text-sm text-[#9ca3af]">获得🔥币</span>
            <span className="text-sm font-bold text-orange-500">{currentFireCoins} 🔥币</span>
          </div>
        </div>
      )}

      {/* 充值按钮 */}
      <button
        onClick={handleRecharge}
        disabled={submitting || currentYuan < 1}
        className="w-full py-3.5 bg-gradient-to-r from-orange-500 to-red-500 text-white text-base font-semibold rounded-xl shadow-lg shadow-orange-200 disabled:opacity-50 disabled:shadow-none transition-all active:scale-[0.98]"
      >
        {submitting ? '正在跳转支付...' : `立即充值 ${currentYuan > 0 ? currentYuan.toFixed(2) : '0.00'} 元`}
      </button>

      {/* 提示 */}
      <div className="text-xs text-[#6b7280] space-y-1 px-1">
        <p>- 支持支付宝、微信支付</p>
        <p>- 🔥币为虚拟货币，充值后不可退款</p>
        <p>- 如有疑问请联系客服</p>
      </div>
    </div>
  );

  return (
    <ResponsiveLayout user={user} title="充值🔥币" showRightPanel={false}>
      {isDesktop ? (
        <div className="max-w-lg mx-auto">
          {rechargeUI}
        </div>
      ) : (
        <div className="min-h-screen bg-[#23272f] pb-20 lg:pb-0">
          {/* 顶部导航栏 */}
          <header className="sticky top-0 z-40 lg-topbar">
            <div className="max-w-2xl mx-auto px-4 h-12 flex items-center justify-between">
              <button onClick={() => router.back()} className="text-[#9ca3af] hover:text-[#f9fafb]">
                <ChevronLeftIcon size={20} />
              </button>
              <h1 className="text-base font-semibold text-[#f9fafb]">充值🔥币</h1>
              <div className="w-5" />
            </div>
          </header>
          {rechargeUI}
          <BottomNavigation />
        </div>
      )}
    </ResponsiveLayout>
  );
}

export default function RechargePage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[#23272f] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#2d323c] border-t-orange-500 rounded-full animate-spin" />
      </div>
    }>
      <RechargeContent />
    </Suspense>
  );
}
