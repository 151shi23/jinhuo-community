'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

// 图标组件
function ChevronLeftIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="m15 18-6-6 6-6"/>
    </svg>
  );
}

function KeyIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="m21 2-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0 3 3L22 7l-3-3m-3.5 3.5L19 4"/>
    </svg>
  );
}

function ImageIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
      <circle cx="8.5" cy="8.5" r="1.5"/>
      <polyline points="21 15 16 10 5 21"/>
    </svg>
  );
}

function LinkIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
    </svg>
  );
}

function FireIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>
    </svg>
  );
}

function PackageIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <line x1="16.5" y1="9.4" x2="7.5" y2="4.21"/>
      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/>
      <polyline points="3.27 6.96 12 12.01 20.73 6.96"/>
      <line x1="12" y1="22.08" x2="12" y2="12"/>
    </svg>
  );
}

function ClockIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <circle cx="12" cy="12" r="10"/>
      <polyline points="12 6 12 12 16 14"/>
    </svg>
  );
}

function CopyIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/>
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
    </svg>
  );
}

function CheckIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <polyline points="20 6 9 17 4 12"/>
    </svg>
  );
}

interface Order {
  id: number;
  productId: number;
  productName: string;
  productType: string;
  productDescription: string;
  price: number;
  feeRate: number;
  feeAmount: number;
  status: string;
  deliveredContent: {
    type: string;
    stockId: number;
    content?: string;
  } | null;
  createdAt: string;
  completedAt: string;
}

export default function MyOrdersPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      setUser(JSON.parse(userStr));
    }
  }, []);

  useEffect(() => {
    if (resolvedParams.id && user?.id) {
      loadOrders();
    }
  }, [resolvedParams.id, user?.id]);

  const loadOrders = async () => {
    setLoading(true);
    try {
      const response = await fetch(`/api/channel-pro/${resolvedParams.id}/shop/my-orders?userId=${user.id}`);
      if (!response.ok) {
        console.error('获取订单失败:', response.status);
        setLoading(false);
        return;
      }
      const data = await response.json();
      if (data.success) {
        setOrders(data.orders);
      }
    } catch (error) {
      console.error('加载订单失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (text: string, orderId: number) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(orderId);
      setTimeout(() => setCopiedId(null), 2000);
    } catch (e) {
      console.error('复制失败:', e);
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'card_key':
        return <KeyIcon size={14} />;
      case 'image':
        return <ImageIcon size={14} />;
      case 'link':
        return <LinkIcon size={14} />;
      default:
        return <PackageIcon size={14} />;
    }
  };

  const getTypeName = (type: string) => {
    switch (type) {
      case 'card_key':
        return '卡密';
      case 'image':
        return '图片';
      case 'link':
        return '链接';
      default:
        return '商品';
    }
  };

  const formatDate = (dateStr: string) => {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#181b22] flex items-center justify-center">
        <div className="text-[#6b7280]">加载中...</div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-[#181b22] flex flex-col items-center justify-center">
        <p className="text-[#6b7280] mb-4">请先登录</p>
        <button
          onClick={() => router.push('/home')}
          className="px-4 py-2 bg-black text-white rounded-lg"
        >
          去登录
        </button>
      </div>
    );
  }

  return (
    <ResponsiveLayout user={user} title="频道商店订单" showRightPanel={false}>
    <div className="min-h-screen bg-[#181b22] pb-20 lg:pb-0">
      {/* 头部 */}
      <div className="sticky top-0 z-20 lg-topbar">
        <div className="flex items-center justify-between px-4 h-12">
          <button
            onClick={() => router.back()}
            className="w-8 h-8 flex items-center justify-center"
          >
            <ChevronLeftIcon size={20} />
          </button>
          <h1 className="font-semibold text-[#f9fafb]">我的购买</h1>
          <div className="w-8" />
        </div>
      </div>

      {/* 订单列表 */}
      <div className="px-4 py-4">
        {orders.length === 0 ? (
          <div className="text-center py-20">
            <div className="w-16 h-16 bg-[#23272f] rounded-full flex items-center justify-center mx-auto mb-4">
              <PackageIcon size={24} />
            </div>
            <p className="text-[#6b7280]">暂无购买记录</p>
          </div>
        ) : (
          <div className="space-y-3">
            {orders.map((order) => (
              <div
                key={order.id}
                className="lg-card rounded-xl p-4"
              >
                {/* 订单头部 */}
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-8 h-8 bg-[#23272f] rounded-lg flex items-center justify-center">
                      {getTypeIcon(order.productType)}
                    </div>
                    <div>
                      <h3 className="font-medium text-[#f9fafb]">{order.productName}</h3>
                      <p className="text-xs text-[#6b7280]">{getTypeName(order.productType)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 text-black font-semibold">
                    <FireIcon size={12} />
                    <span>{order.price}</span>
                  </div>
                </div>

                {/* 商品描述 */}
                {order.productDescription && (
                  <p className="text-sm text-[#9ca3af] mb-3">{order.productDescription}</p>
                )}

                {/* 购买时间 */}
                <div className="flex items-center gap-1 text-xs text-[#6b7280] mb-3">
                  <ClockIcon size={12} />
                  <span>{formatDate(order.createdAt)}</span>
                </div>

                {/* 商品内容 */}
                {order.status === 'completed' && order.deliveredContent?.content && (
                  <div className="lg-soft rounded-lg p-3">
                    <p className="text-xs text-[#6b7280] mb-2">商品内容：</p>
                    
                    {order.deliveredContent?.type === 'card_key' && order.deliveredContent?.content && (
                      <div className="flex items-center justify-between gap-2">
                        <code className="flex-1 text-sm font-mono break-all bg-[#181b22] px-2 py-1 rounded border border-[#2d323c]">
                          {order.deliveredContent.content}
                        </code>
                        <button
                          onClick={() => handleCopy(order.deliveredContent!.content!, order.id)}
                          className="flex-shrink-0 p-2 bg-black text-white rounded-lg"
                        >
                          {copiedId === order.id ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
                        </button>
                      </div>
                    )}

                    {order.deliveredContent?.type === 'image' && order.deliveredContent?.content && (
                      <div className="lg-card rounded-lg overflow-hidden">
                        <img 
                          src={order.deliveredContent.content} 
                          alt="商品图片" 
                          className="max-w-full"
                        />
                      </div>
                    )}

                    {order.deliveredContent?.type === 'link' && order.deliveredContent?.content && (
                      <div className="flex items-center justify-between gap-2">
                        <a 
                          href={order.deliveredContent.content} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="flex-1 text-sm text-blue-400 break-all truncate"
                        >
                          {order.deliveredContent.content}
                        </a>
                        <button
                          onClick={() => handleCopy(order.deliveredContent!.content!, order.id)}
                          className="flex-shrink-0 p-2 bg-black text-white rounded-lg"
                        >
                          {copiedId === order.id ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* 状态标签 */}
                <div className="mt-3 flex items-center justify-between">
                  <span className={`text-xs px-2 py-0.5 rounded ${
                    order.status === 'completed' ? 'bg-green-500/15 text-green-400' :
                    order.status === 'pending' ? 'bg-yellow-500/15 text-yellow-400' :
                    order.status === 'refunded' ? 'bg-red-500/15 text-red-400' :
                    'bg-[#23272f] text-[#9ca3af]'
                  }`}>
                    {order.status === 'completed' ? '已完成' :
                     order.status === 'pending' ? '处理中' :
                     order.status === 'refunded' ? '已退款' : order.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <BottomNavigation />
    </div>
    </ResponsiveLayout>
  );
}
