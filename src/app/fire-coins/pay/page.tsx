'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import { ChevronLeftIcon } from '@/components/icons';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

function PayContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const toUserId = searchParams.get('to');
  
  const [user, setUser] = useState<any>(null);
  const [receiver, setReceiver] = useState<any>(null);
  const [fireCoins, setFireCoins] = useState<number>(0);
  const [amount, setAmount] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/login');
      return;
    }
    const userData = JSON.parse(userStr);
    setUser(userData);
    
    if (toUserId) {
      loadReceiverInfo(parseInt(toUserId), userData.id);
    } else {
      setLoading(false);
    }
  }, [router, toUserId]);

  const loadReceiverInfo = async (receiverId: number, currentUserId: number) => {
    try {
      // 并行加载收款人信息和当前用户的火币余额
      const [receiverResponse, coinsResponse] = await Promise.all([
        fetch(`/api/user/info?id=${receiverId}`),
        fetch('/api/user/fire-coins', {
          headers: { 'Authorization': `Bearer ${currentUserId}` },
        }),
      ]);
      
      const receiverData = await receiverResponse.json();
      const coinsData = await coinsResponse.json();
      
      if (receiverData.success) {
        setReceiver(receiverData.user);
      } else {
        alert('用户不存在');
        router.back();
        return;
      }
      
      if (coinsData.success) {
        setFireCoins(coinsData.fireCoins || 0);
      }
    } catch (error) {
      console.error('加载信息失败:', error);
      alert('加载失败，请重试');
    } finally {
      setLoading(false);
    }
  };

  const handlePay = async () => {
    if (!user || !receiver) {
      alert('信息加载中，请稍后再试');
      return;
    }

    const payAmount = parseFloat(amount);

    if (!payAmount || payAmount <= 0 || isNaN(payAmount)) {
      alert('请输入有效的支付金额');
      return;
    }

    const fee = Math.ceil(payAmount);
    const totalDeduct = payAmount + fee;

    if (totalDeduct > fireCoins) {
      alert(`🔥币余额不足，支付${payAmount}🔥币需要扣除${totalDeduct}🔥币（含手续费${fee}🔥币）`);
      return;
    }

    if (receiver.id === user.id) {
      alert('不能给自己支付');
      return;
    }

    setPaying(true);
    try {
      const response = await fetch('/api/user/fire-coins/transfer', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${user.id}`,
        },
        body: JSON.stringify({ 
          toUserId: receiver.id, 
          amount: payAmount, 
          message: message || '扫码支付' 
        }),
      });
      const data = await response.json();
      if (data.success) {
        alert(`支付成功！\n支付金额：${payAmount}🔥币\n手续费：${fee}🔥币\n总计扣除：${data.totalDeduct}🔥币`);
        router.push('/fire-coins');
      } else {
        alert(data.error || '支付失败');
      }
    } catch (error) {
      alert('支付失败，请重试');
    } finally {
      setPaying(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#2d323c] border-t-gray-900 rounded-full animate-spin" />
      </div>
    );
  }

  if (!toUserId || !receiver) {
    return (
      <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0">
        <header className="sticky top-0 z-40 lg-topbar">
          <div className="max-w-2xl mx-auto px-4 h-12 flex items-center justify-between">
            <button onClick={() => router.back()} className="text-[#9ca3af] hover:text-[#f9fafb]">
              <ChevronLeftIcon size={20} />
            </button>
            <h1 className="text-base font-semibold text-[#f9fafb]">扫码支付</h1>
            <div className="w-5" />
          </div>
        </header>
        <div className="max-w-2xl mx-auto px-4 py-8 text-center">
          <p className="text-[#9ca3af]">无效的收款码</p>
        </div>
        <BottomNavigation />
      </div>
    );
  }

  const fee = amount ? Math.ceil(parseFloat(amount) || 0) : 0;
  const totalDeduct = amount ? (parseFloat(amount) || 0) + fee : 0;

  return (
    <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0">
      {/* 顶部导航栏 */}
      <header className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-2xl mx-auto px-4 h-12 flex items-center justify-between">
          <button onClick={() => router.back()} className="text-[#9ca3af] hover:text-[#f9fafb]">
            <ChevronLeftIcon size={20} />
          </button>
          <h1 className="text-base font-semibold text-[#f9fafb]">扫码支付</h1>
          <div className="w-5" />
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 py-6">
        {/* 收款人信息 */}
        <div className="lg-card rounded-2xl p-4 mb-4">
          <div className="text-xs text-[#9ca3af] mb-2">收款人</div>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-[#2d323c] flex items-center justify-center overflow-hidden">
              {receiver.avatar ? (
                <img src={receiver.avatar} alt="头像" className="w-full h-full object-cover" />
              ) : (
                <span className="text-lg font-semibold text-[#9ca3af]">
                  {receiver.nickname?.charAt(0) || 'U'}
                </span>
              )}
            </div>
            <div>
              <div className="font-semibold text-[#f9fafb]">{receiver.nickname || `用户${receiver.id}`}</div>
              <div className="text-xs text-[#9ca3af]">ID: {receiver.id}</div>
            </div>
          </div>
        </div>

        {/* 支付金额 */}
        <div className="lg-card rounded-2xl p-4 mb-4">
          <div className="text-xs text-[#9ca3af] mb-3">支付金额</div>
          <div className="relative">
            <span className="absolute left-0 top-1/2 -translate-y-1/2 text-2xl font-semibold text-[#f9fafb]">¥</span>
            <input
              type="number"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="w-full pl-8 pr-12 py-3 text-3xl font-semibold text-[#f9fafb] bg-transparent border-0 focus:outline-none"
              step="0.01"
              min="0"
            />
            <span className="absolute right-0 top-1/2 -translate-y-1/2 text-sm text-[#6b7280]">FC</span>
          </div>
          <div className="mt-3 pt-3 border-t border-[#23272f] flex justify-between text-xs">
            <span className="text-[#9ca3af]">可用余额</span>
            <span className="text-[#f9fafb] font-medium">{fireCoins.toLocaleString()} FC</span>
          </div>
        </div>

        {/* 手续费说明 */}
        {amount && parseFloat(amount) > 0 && (
          <div className="lg-card rounded-2xl p-4 mb-4">
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-[#9ca3af]">支付金额</span>
                <span className="text-[#f9fafb]">{amount} FC</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#9ca3af]">手续费</span>
                <span className="text-[#f9fafb]">{fee} FC</span>
              </div>
              <div className="flex justify-between pt-2 border-t border-[#23272f]">
                <span className="text-[#f9fafb] font-medium">总计扣除</span>
                <span className="text-[#f9fafb] font-semibold">{totalDeduct.toFixed(2)} FC</span>
              </div>
            </div>
          </div>
        )}

        {/* 留言 */}
        <div className="lg-card rounded-2xl p-4 mb-4">
          <div className="text-xs text-[#9ca3af] mb-2">留言（可选）</div>
          <input
            type="text"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="给收款人留言..."
            className="w-full px-3 py-2 lg-input rounded-xl text-sm focus:outline-none focus:ring-1 focus:ring-gray-300"
            maxLength={50}
          />
        </div>

        {/* 支付按钮 */}
        <button
          onClick={handlePay}
          disabled={paying || !amount || parseFloat(amount) <= 0}
          className="w-full py-4 bg-gray-900 text-white font-semibold rounded-2xl disabled:bg-gray-300 disabled:cursor-not-allowed hover:bg-gray-800 transition-colors"
        >
          {paying ? '支付中...' : '确认支付'}
        </button>

        {/* 提示 */}
        <p className="text-center text-xs text-[#6b7280] mt-4">
          支付成功后，火币将实时到账对方账户
        </p>
      </div>

      <BottomNavigation />
    </div>
  );
}

export default function PayPage() {
  return (
    <ResponsiveLayout title="火币支付" showRightPanel={false}>
    <Suspense fallback={
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#2d323c] border-t-gray-900 rounded-full animate-spin" />
      </div>
    }>
      <PayContent />
    </Suspense>
    </ResponsiveLayout>
  );
}
