'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import {
  ChevronRightIcon,
  QrCodeIcon,
  CameraIcon,
  ArrowRightIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  CoinIcon,
  GiftIcon,
  ShoppingCartIcon,
  ZapIcon,
  ClockIcon,
  RefreshIcon,
  ZapOffIcon,
} from '@/components/icons';

interface Transaction {
  id: number;
  type: string;
  amount: number;
  description: string;
  createdAt: string;
}

interface DesktopFireCoinsProps {
  user: any;
  fireCoins: number;
  contributionPoints: number;
  transactions: Transaction[];
  onNavigate: (path: string) => void;
  formatTime: (d: string) => string;
}

export default function DesktopFireCoins({
  user,
  fireCoins,
  contributionPoints,
  transactions,
  onNavigate,
  formatTime,
}: DesktopFireCoinsProps) {
  const quickActions = [
    { id: 'recharge', label: '充值', desc: '1元=10🔥币', icon: <CoinIcon size={18} className="text-orange-500" />, bg: 'bg-orange-500/10', path: '/fire-coins/recharge' },
    { id: 'receive', label: '收款码', desc: '生成专属收款码', icon: <QrCodeIcon size={18} className="text-green-400" />, bg: 'bg-green-500/10', path: '/fire-coins/receive' },
    { id: 'scan', label: '扫一扫', desc: '扫码支付火币', icon: <CameraIcon size={18} className="text-blue-400" />, bg: 'bg-blue-500/10', path: '/fire-coins/scan' },
    { id: 'redeem', label: '兑换码', desc: '输入兑换码领取', icon: <GiftIcon size={18} className="text-amber-400" />, bg: 'bg-amber-500/10', path: '/redeem' },
  ];

  const getTransactionIcon = (type: string) => {
    const map: Record<string, { icon: React.ReactNode; color: string }> = {
      earn: { icon: <ZapIcon size={14} />, color: 'text-green-400 bg-green-500/10' },
      spend: { icon: <ShoppingCartIcon size={14} />, color: 'text-red-400 bg-red-500/10' },
      transfer: { icon: <ArrowRightIcon size={14} />, color: 'text-blue-400 bg-blue-500/10' },
      reward: { icon: <CoinIcon size={14} />, color: 'text-orange-400 bg-orange-500/10' },
    };
    return map[type] || { icon: <CoinIcon size={14} />, color: 'text-[#9ca3af] bg-[#0f1117]' };
  };

  return (
    <div className="max-w-3xl mx-auto">
      {/* 余额卡片 */}
      <div className="bg-gradient-to-br from-orange-500 to-red-500 rounded-2xl p-8 text-white shadow-lg shadow-orange-200 mb-6 text-center">
        <div className="text-xs text-white/70 uppercase tracking-wider mb-3">当前余额</div>
        <div className="text-5xl font-bold mb-1">
          {fireCoins.toLocaleString()}
        </div>
        <div className="text-sm text-white/70 mb-4">🔥币</div>
        <button
          onClick={() => onNavigate('/fire-coins/recharge')}
          className="px-8 py-2.5 bg-[#181b22] text-orange-500 text-sm font-semibold rounded-xl shadow hover:shadow-md transition-shadow"
        >
          充值🔥币
        </button>
        <div className="mt-4 pt-4 border-t border-white/20 inline-flex items-center gap-2 px-3 py-1.5 bg-[#181b22]/10 rounded-full text-xs text-white/70">
          <RefreshIcon size={12} />
          贡献点 {contributionPoints.toLocaleString()}
        </div>
      </div>

      {/* 双向兑换区域 */}
      <div className="lg-card rounded-2xl p-6 mb-6">
        <h3 className="text-sm font-semibold text-[#f9fafb] mb-4">贡献点 ↔ 🔥币 双向兑换</h3>
        <div className="grid grid-cols-2 gap-4">
          {/* 贡献点 -> 🔥币 */}
          <div className="p-4 bg-purple-500/10 rounded-xl border border-purple-500/20">
            <div className="flex items-center gap-2 mb-3">
              <ArrowDownIcon size={16} className="text-purple-400" />
              <span className="text-sm font-medium text-purple-300">贡献点 → 🔥币</span>
            </div>
            <div className="text-xs text-purple-400 mb-3">10 贡献点 = 1 🔥币</div>
            <div className="text-xs text-purple-500 mb-3">免费兑换，无损耗</div>
            <button
              onClick={() => onNavigate('/fire-coins')}
              className="w-full py-2 bg-purple-500 text-white text-xs font-medium rounded-lg hover:bg-purple-600 transition-colors"
            >
              前往兑换
            </button>
          </div>

          {/* 🔥币 -> 贡献点 */}
          <div className="p-4 bg-blue-500/10 rounded-xl border border-blue-500/20">
            <div className="flex items-center gap-2 mb-3">
              <ArrowUpIcon size={16} className="text-blue-400" />
              <span className="text-sm font-medium text-blue-300">🔥币 → 贡献点</span>
            </div>
            <div className="text-xs text-blue-400 mb-3">1 🔥币 = 8 贡献点</div>
            <div className="flex items-center gap-1 text-xs text-amber-400 mb-3">
              <ZapOffIcon size={12} />
              <span>有20%损耗</span>
            </div>
            <button
              onClick={() => onNavigate('/fire-coins')}
              className="w-full py-2 bg-blue-500 text-white text-xs font-medium rounded-lg hover:bg-blue-600 transition-colors"
            >
              前往兑换
            </button>
          </div>
        </div>
      </div>

      {/* 快捷操作 */}
      <div className="grid grid-cols-4 gap-3 mb-6">
        {quickActions.map((action) => (
          <button
            key={action.id}
            onClick={() => onNavigate(action.path)}
            className="lg-card lg-hover rounded-xl p-4 text-left"
          >
            <div className={`w-10 h-10 rounded-xl ${action.bg} flex items-center justify-center mb-3`}>
              {action.icon}
            </div>
            <p className="text-sm font-medium text-[#f9fafb]">{action.label}</p>
            <p className="text-xs text-[#6b7280] mt-0.5">{action.desc}</p>
          </button>
        ))}
      </div>

      {/* 交易记录 */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-xs font-semibold text-[#6b7280] uppercase tracking-wider">交易记录</h3>
        </div>
        <div className="lg-card rounded-2xl overflow-hidden">
          {transactions.length === 0 ? (
            <div className="py-12 text-center">
              <ClockIcon size={24} className="mx-auto text-gray-200 mb-2" />
              <p className="text-sm text-[#6b7280]">暂无交易记录</p>
            </div>
          ) : (
            <div className="divide-y divide-[#23272f] max-h-96 overflow-y-auto">
              {transactions.map((tx) => {
                const iconConfig = getTransactionIcon(tx.type);
                return (
                  <div key={tx.id} className="px-5 py-3.5 flex items-center gap-4">
                    <div className={`w-8 h-8 rounded-lg ${iconConfig.color} flex items-center justify-center flex-shrink-0`}>
                      {iconConfig.icon}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-[#f9fafb]">{tx.description}</p>
                      <p className="text-xs text-[#6b7280] mt-0.5">{formatTime(tx.createdAt)}</p>
                    </div>
                    <span className={`text-sm font-semibold ${tx.amount > 0 ? 'text-green-400' : 'text-red-500'}`}>
                      {tx.amount > 0 ? '+' : ''}{tx.amount}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
