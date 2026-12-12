'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import { ChevronLeftIcon, CheckIcon, CloseIcon, CoinIcon } from '@/components/icons';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import { useIsDesktop } from '@/hooks/use-device';

function ResultContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isDesktop = useIsDesktop();
  const orderNo = searchParams.get('orderNo');
  const [user, setUser] = useState<any>(null);
  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [pollCount, setPollCount] = useState(0);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/login');
      return;
    }
    setUser(JSON.parse(userStr));
  }, [router]);

  useEffect(() => {
    if (!orderNo) {
      setLoading(false);
      return;
    }
    pollOrderStatus();
  }, [orderNo]);

  const pollOrderStatus = async () => {
    try {
      const response = await fetch(`/api/pay/create?orderNo=${orderNo}`);
      const data = await response.json();
      if (data.success) {
        setOrder(data.order);
        // 如果还在支付中，继续轮询（最多30次）
        if (data.order.status === 'pending' && pollCount < 30) {
          setTimeout(() => {
            setPollCount(prev => prev + 1);
            pollOrderStatus();
          }, 3000);
        }
      }
    } catch (error) {
      console.error('查询订单失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const isPaid = order?.status === 'paid';
  const isPending = order?.status === 'pending';

  const resultUI = (
    <div className="max-w-lg mx-auto px-4 py-12">
      <div className="lg-soft rounded-2xl p-8 text-center">
        {loading ? (
          <div className="w-16 h-16 mx-auto mb-4 border-3 border-white/10 border-t-orange-500 rounded-full animate-spin" />
        ) : isPaid ? (
          <>
            <div className="w-16 h-16 mx-auto mb-4 bg-green-500/20 rounded-full flex items-center justify-center">
              <CheckIcon size={32} className="text-green-400" />
            </div>
            <h2 className="text-xl font-bold text-white mb-2">充值成功</h2>
            <p className="text-sm text-white/60 mb-4">
              已成功充值 <span className="text-orange-400 font-bold">{order.fireCoins}</span> 🔥币
            </p>
            <div className="lg-soft rounded-xl p-4 text-left text-xs text-white/50 space-y-2 mb-6">
              <div className="flex justify-between">
                <span>订单号</span>
                <span className="text-white/70">{order.orderNo}</span>
              </div>
              <div className="flex justify-between">
                <span>支付金额</span>
                <span className="text-white/70">{order.amount} 元</span>
              </div>
              <div className="flex justify-between">
                <span>获得🔥币</span>
                <span className="text-orange-400 font-medium">{order.fireCoins}</span>
              </div>
              {order.paidAt && (
                <div className="flex justify-between">
                  <span>支付时间</span>
                  <span className="text-white/70">{new Date(order.paidAt).toLocaleString('zh-CN')}</span>
                </div>
              )}
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => router.push('/fire-coins')}
                className="flex-1 py-2.5 bg-[#181b22]/10 text-white text-sm font-medium rounded-xl hover:bg-[#181b22]/20 transition-colors"
              >
                返回火币
              </button>
              <button
                onClick={() => router.push('/fire-coins/recharge')}
                className="flex-1 py-2.5 bg-gradient-to-r from-orange-500 to-red-500 text-white text-sm font-medium rounded-xl"
              >
                继续充值
              </button>
            </div>
          </>
        ) : isPending ? (
          <>
            <div className="w-16 h-16 mx-auto mb-4 bg-orange-500/20 rounded-full flex items-center justify-center">
              <CoinIcon size={28} className="text-orange-400 animate-pulse" />
            </div>
            <h2 className="text-xl font-bold text-white mb-2">等待支付</h2>
            <p className="text-sm text-white/60 mb-4">
              请在支付页面完成支付，系统将自动确认...
            </p>
            <p className="text-xs text-white/40 mb-6">已查询 {pollCount + 1} 次，每3秒自动刷新</p>
            <div className="flex gap-3">
              <button
                onClick={() => router.push('/fire-coins')}
                className="flex-1 py-2.5 bg-[#181b22]/10 text-white text-sm font-medium rounded-xl hover:bg-[#181b22]/20 transition-colors"
              >
                返回火币
              </button>
              <button
                onClick={() => { setPollCount(0); pollOrderStatus(); }}
                className="flex-1 py-2.5 bg-orange-500 text-white text-sm font-medium rounded-xl"
              >
                刷新状态
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="w-16 h-16 mx-auto mb-4 bg-red-500/20 rounded-full flex items-center justify-center">
              <CloseIcon size={28} className="text-red-400" />
            </div>
            <h2 className="text-xl font-bold text-white mb-2">
              {order ? '支付未完成' : '订单不存在'}
            </h2>
            <p className="text-sm text-white/60 mb-6">请返回重新发起充值</p>
            <button
              onClick={() => router.push('/fire-coins/recharge')}
              className="w-full py-2.5 bg-gradient-to-r from-orange-500 to-red-500 text-white text-sm font-medium rounded-xl"
            >
              重新充值
            </button>
          </>
        )}
      </div>
    </div>
  );

  return (
    <ResponsiveLayout user={user} title="充值结果" showRightPanel={false}>
      {isDesktop ? (
        <div className="min-h-screen bg-black">{resultUI}</div>
      ) : (
        <div className="min-h-screen bg-black text-white pb-20 lg:pb-0">
          <header className="sticky top-0 z-50 lg-topbar">
            <div className="max-w-2xl mx-auto px-4 h-12 flex items-center justify-between">
              <button onClick={() => router.push('/fire-coins')} className="text-white/60 hover:text-white">
                <ChevronLeftIcon size={20} />
              </button>
              <h1 className="text-base font-semibold">充值结果</h1>
              <div className="w-5" />
            </div>
          </header>
          {resultUI}
          <BottomNavigation />
        </div>
      )}
    </ResponsiveLayout>
  );
}

export default function RechargeResultPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-white/20 border-t-orange-500 rounded-full animate-spin" />
      </div>
    }>
      <ResultContent />
    </Suspense>
  );
}
