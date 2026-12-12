'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

// 图标组件
function ChevronLeftIcon({ size = 20, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <path d="m15 18-6-6 6-6"/>
    </svg>
  );
}

function ShoppingBagIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/>
      <line x1="3" y1="6" x2="21" y2="6"/>
      <path d="M16 10a4 4 0 0 1-8 0"/>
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

function KeyIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="m21 2-2 2m-7.61 7.61a5.5 5.5 0 1 1-7.778 7.778 5.5 5.5 0 0 1 7.777-7.777zm0 0L15.5 7.5m0 0 3 3L22 7l-3-3m-3.5 3.5L19 4"/>
    </svg>
  );
}

function ImageIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
      <circle cx="8.5" cy="8.5" r="1.5"/>
      <polyline points="21 15 16 10 5 21"/>
    </svg>
  );
}

function LinkIcon({ size = 14 }: { size?: number }) {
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

function CheckCircleIcon({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
      <polyline points="22 4 12 14.01 9 11.01"/>
    </svg>
  );
}

interface Product {
  id: number;
  name: string;
  description: string;
  type: string;
  price: number;
  stock: number;
  cover_image: string | null;
  sales_count: number;
}

export default function ChannelShopPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [channelName, setChannelName] = useState('');
  const [loading, setLoading] = useState(true);
  const [purchasing, setPurchasing] = useState<number | null>(null);

  // 购买成功弹窗
  const [purchaseResult, setPurchaseResult] = useState<{
    show: boolean;
    productName: string;
    items: any[];
  } | null>(null);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      setUser(JSON.parse(userStr));
    }
  }, []);

  useEffect(() => {
    if (resolvedParams.id) {
      loadProducts();
    }
  }, [resolvedParams.id, user?.id]);

  const loadProducts = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (user?.id) {
        params.append('userId', user.id);
      }

      const response = await fetch(`/api/channel-pro/${resolvedParams.id}/shop/products?${params}`);
      if (!response.ok) {
        console.error('获取商品失败:', response.status);
        setLoading(false);
        return;
      }
      const data = await response.json();

      if (data.success) {
        setProducts(data.products);
        setChannelName(data.channel?.name || '');
      }
    } catch (error) {
      console.error('加载商品失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleBuy = async (product: Product) => {
    if (!user) {
      alert('请先登录');
      router.push('/login');
      return;
    }

    if (product.stock <= 0) {
      alert('商品已售罄');
      return;
    }

    if (!confirm(`确定购买「${product.name}」吗？需要 ${product.price} 🔥币`)) {
      return;
    }

    setPurchasing(product.id);

    try {
      const response = await fetch(`/api/channel-pro/${resolvedParams.id}/shop/buy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          productId: product.id,
          quantity: 1
        })
      });

      const data = await response.json();

      if (data.success) {
        setPurchaseResult({
          show: true,
          productName: data.purchase.productName,
          items: data.purchase.items
        });
        loadProducts();
      } else {
        alert(data.error || '购买失败');
      }
    } catch (error) {
      console.error('购买失败:', error);
      alert('购买失败');
    } finally {
      setPurchasing(null);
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

  if (loading) {
    return (
      <div className="min-h-screen bg-[#181b22] flex items-center justify-center">
        <div className="text-[#6b7280]">加载中...</div>
      </div>
    );
  }

  return (
    <ResponsiveLayout user={user} title="频道商店" showRightPanel={false}>
    <div className="min-h-screen bg-[#181b22] pb-20 lg:pb-0">
      {/* 头部 */}
      <div className="sticky top-0 z-20 lg-topbar">
        <div className="flex items-center justify-between px-4 h-12">
          <button
            onClick={() => router.back()}
            className="w-8 h-8 flex items-center justify-center"
          >
            <ChevronLeftIcon size={20} className="text-[#f9fafb]" />
          </button>
          <h1 className="font-semibold text-[#f9fafb]">商店</h1>
          <button
            onClick={() => router.push(`/channel-pro/${resolvedParams.id}/shop/orders`)}
            className="text-sm text-[#9ca3af]"
          >
            我的购买
          </button>
        </div>
        {channelName && (
          <div className="px-4 pb-3">
            <p className="text-sm text-[#6b7280]">{channelName}</p>
          </div>
        )}
      </div>

      {/* 商品列表 */}
      <div className="px-4 py-4">
        {products.length === 0 ? (
          <div className="text-center py-20">
            <div className="w-16 h-16 bg-[#23272f] rounded-full flex items-center justify-center mx-auto mb-4">
              <ShoppingBagIcon size={24} />
            </div>
            <p className="text-[#6b7280]">暂无商品</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            {products.map((product) => (
              <div
                key={product.id}
                className="lg-card rounded-xl overflow-hidden"
              >
                {/* 商品图片 */}
                <div className="aspect-square bg-[#23272f] relative">
                  {product.cover_image ? (
                    <img
                      src={product.cover_image}
                      alt={product.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <PackageIcon size={32} />
                    </div>
                  )}
                  {/* 类型标签 */}
                  <div className="absolute top-2 left-2 px-2 py-0.5 bg-black/80 text-white text-xs rounded flex items-center gap-1">
                    {getTypeIcon(product.type)}
                    {getTypeName(product.type)}
                  </div>
                  {/* 库存标签 */}
                  {product.stock <= 0 && (
                    <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
                      <span className="text-white font-medium">已售罄</span>
                    </div>
                  )}
                </div>

                {/* 商品信息 */}
                <div className="p-3">
                  <h3 className="font-medium text-[#f9fafb] text-sm truncate">{product.name}</h3>
                  <p className="text-xs text-[#6b7280] mt-1 line-clamp-2">{product.description}</p>
                  
                  <div className="flex items-center justify-between mt-3">
                    <div className="flex items-center gap-1 text-black font-semibold">
                      <FireIcon size={12} />
                      <span>{product.price}</span>
                    </div>
                    <span className="text-xs text-[#6b7280]">已售 {product.sales_count}</span>
                  </div>

                  <button
                    onClick={() => handleBuy(product)}
                    disabled={purchasing === product.id || product.stock <= 0}
                    className={`w-full mt-3 py-2 text-sm font-medium rounded-lg transition-colors ${
                      product.stock <= 0
                        ? 'bg-[#23272f] text-[#6b7280] cursor-not-allowed'
                        : 'bg-black text-white hover:bg-gray-800 active:bg-gray-700'
                    }`}
                  >
                    {purchasing === product.id ? '购买中...' : product.stock <= 0 ? '已售罄' : '立即购买'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 购买成功弹窗 */}
      {purchaseResult?.show && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="lg-modal mx-4 max-w-sm w-full">
            <div className="text-center mb-4">
              <div className="w-12 h-12 bg-black rounded-full flex items-center justify-center mx-auto mb-3">
                <CheckCircleIcon size={24} className="text-white" />
              </div>
              <h3 className="font-semibold text-[#f9fafb] text-lg">购买成功</h3>
              <p className="text-sm text-[#6b7280] mt-1">{purchaseResult.productName}</p>
            </div>

            <div className="lg-soft rounded-xl p-4 max-h-60 overflow-y-auto">
              <p className="text-xs text-[#6b7280] mb-2">商品内容：</p>
              {purchaseResult.items.map((item, index) => (
                <div key={index} className="mb-2">
                  {item.type === 'card_key' && (
                    <div className="p-2 bg-[#181b22] rounded border border-[#2d323c]">
                      <p className="text-xs text-[#6b7280] mb-1">卡密</p>
                      <p className="font-mono text-sm break-all">{item.content}</p>
                    </div>
                  )}
                  {item.type === 'image' && (
                    <div className="p-2 bg-[#181b22] rounded border border-[#2d323c]">
                      <p className="text-xs text-[#6b7280] mb-1">图片</p>
                      <img src={item.content} alt="商品图片" className="max-w-full rounded" />
                    </div>
                  )}
                  {item.type === 'link' && (
                    <div className="p-2 bg-[#181b22] rounded border border-[#2d323c]">
                      <p className="text-xs text-[#6b7280] mb-1">链接</p>
                      <a href={item.content} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-400 break-all">
                        {item.content}
                      </a>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <button
              onClick={() => setPurchaseResult(null)}
              className="w-full mt-4 py-3 bg-black text-white font-medium rounded-xl"
            >
              确定
            </button>
          </div>
        </div>
      )}

      <BottomNavigation />
    </div>
    </ResponsiveLayout>
  );
}
