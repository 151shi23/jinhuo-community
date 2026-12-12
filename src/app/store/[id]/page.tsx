'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { 
  ChevronRightIcon,
  ShoppingBagIcon,
  RefreshIcon,
  XIcon,
  CheckIcon,
  AlertIcon,
} from '@/components/icons';
import AdBanner from '@/components/AdBanner';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

interface User {
  id: number;
  email: string;
  contribution_points?: number;
}

interface Product {
  id: number;
  name: string;
  description: string;
  points: number;
  price?: string;
  image_url: string;
  stock: number;
  category?: string;
}

interface ProductDetailPageProps {
  params: Promise<{ id: string }>;
}

export default function ProductDetailPage({ params }: ProductDetailPageProps) {
  const router = useRouter();
  const [product, setProduct] = useState<Product | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [purchasing, setPurchasing] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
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

      const { id } = await params;
      await fetchProductDetail(id);
    };

    initPage();
  }, [params, router]);

  const fetchProductDetail = async (productId: string) => {
    setLoading(true);
    try {
      const response = await fetch(`/api/products`);
      const data = await response.json();
      if (response.ok && data.products) {
        const productDetail = data.products.find((p: Product) => p.id === parseInt(productId));
        if (productDetail) {
          setProduct(productDetail);
        } else {
          setMessage({ type: 'error', text: '商品不存在' });
        }
      }
    } catch (error) {
      console.error('获取商品详情失败:', error);
      setMessage({ type: 'error', text: '获取商品详情失败' });
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    const { id } = await params;
    await fetchProductDetail(id);
    if (user) {
      const response = await fetch(`/api/users/me`);
      const data = await response.json();
      if (response.ok && data.user) {
        setUser(data.user);
        localStorage.setItem('user', JSON.stringify(data.user));
      }
    }
  }, [params, user]);

  const showMessage = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 3000);
  };

  const handlePurchase = async () => {
    if (!product || !user) return;

    const productPrice = product.points || parseFloat(product.price || '0') || 0;
    const userPoints = user.contribution_points || 0;

    if (userPoints < productPrice) {
      showMessage('error', `贡献点不足，需要 ${productPrice} 点`);
      return;
    }

    if (product.stock <= 0) {
      showMessage('error', '库存不足');
      return;
    }

    if (!confirm(`确定要购买 "${product.name}" 吗？\n需要消耗 ${productPrice} 贡献点`)) {
      return;
    }

    setPurchasing(true);
    try {
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          productId: product.id,
          productName: product.name,
          productPrice: productPrice,
          pointsUsed: productPrice,
        }),
      });

      const data = await response.json();

      if (response.ok) {
        showMessage('success', '购买成功！请前往"我的订单"查看');
        setUser({ ...user, contribution_points: userPoints - productPrice });
        localStorage.setItem('user', JSON.stringify({ ...user, contribution_points: userPoints - productPrice }));
        // 刷新商品信息以更新库存
        const { id } = await params;
        await fetchProductDetail(id);
      } else {
        showMessage('error', data.error || '购买失败');
      }
    } catch (error) {
      showMessage('error', '网络错误，请重试');
    } finally {
      setPurchasing(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#181b22] flex items-center justify-center">
        <div className="w-12 h-12 border-2 border-[#2d323c] border-t-gray-900 rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen bg-[#181b22] flex items-center justify-center">
        <div className="text-center p-6">
          <div className="w-16 h-16 mx-auto mb-4 text-[#6b7280] flex items-center justify-center">
            <ShoppingBagIcon size={32} />
          </div>
          <p className="text-sm text-[#6b7280] mb-4">商品不存在</p>
          <button
            onClick={() => router.push('/store')}
            className="px-6 py-2.5 bg-gray-900 text-white rounded-xl text-sm font-medium active:bg-gray-800"
          >
            返回商城
          </button>
        </div>
      </div>
    );
  }

  const productPrice = product.points || parseFloat(product.price || '0') || 0;
  const userPoints = user?.contribution_points || 0;
  const canAfford = userPoints >= productPrice;
  const isOutOfStock = product.stock <= 0;

  return (
    <ResponsiveLayout user={user} title="商店详情" showRightPanel={false}>
    <div className="min-h-screen bg-[#181b22]">
      {/* 顶部导航栏 */}
      <header className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-2xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <button 
              onClick={() => router.push('/store')}
              className="flex items-center gap-1 text-[#9ca3af] active:text-[#f9fafb]"
            >
              <ChevronRightIcon size={16} className="rotate-180" />
              <span className="text-sm">返回</span>
            </button>
            
            <h1 className="text-base font-semibold text-[#f9fafb]">商品详情</h1>
            
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="p-2 text-[#6b7280] active:text-[#9ca3af]"
            >
              <RefreshIcon size={18} className={refreshing ? 'animate-spin' : ''} />
            </button>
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
        {/* 商品图片 */}
        <div className="mb-4">
          <div className="aspect-square bg-[#23272f] rounded-2xl overflow-hidden">
            {product.image_url ? (
              <img
                src={product.image_url}
                alt={product.name}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <ShoppingBagIcon size={64} className="text-[#6b7280]" />
              </div>
            )}
          </div>
          
          {/* 库存标签 */}
          {isOutOfStock && (
            <div className="absolute top-6 right-6 bg-gray-900 text-white px-4 py-2 rounded-full text-sm font-medium">
              已售罄
            </div>
          )}
        </div>

        {/* 商品信息 */}
        <div className="mb-6">
          {product.category && (
            <div className="mb-2">
              <span className="inline-block px-3 py-1 bg-[#23272f] text-[#9ca3af] rounded-lg text-xs font-medium">
                {product.category}
              </span>
            </div>
          )}
          
          <h1 className="text-2xl font-bold text-[#f9fafb] mb-3">{product.name}</h1>
          
          {product.description && (
            <p className="text-[#9ca3af] text-sm leading-relaxed mb-4">{product.description}</p>
          )}
          
          {/* 价格 */}
          <div className="flex items-baseline gap-1 mb-4">
            <span className="text-4xl font-bold text-[#f9fafb]">{productPrice}</span>
            <span className="text-sm text-[#6b7280]">贡献点</span>
          </div>
          
          {/* 库存信息 */}
          <div className="flex items-center gap-2 text-sm">
            <span className="text-[#6b7280]">库存</span>
            <span className={`font-semibold ${isOutOfStock ? 'text-red-500' : 'text-[#f9fafb]'}`}>
              {product.stock} 件
            </span>
            {product.stock <= 5 && product.stock > 0 && (
              <span className="text-red-500">· 仅剩少量</span>
            )}
          </div>
        </div>

        {/* 余额状态 */}
        <div className="mb-6 p-4 bg-[#0f1117] rounded-xl">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-[#9ca3af]">您的贡献点</span>
            <div className="flex items-baseline gap-1">
              <span className="text-2xl font-bold text-[#f9fafb]">{userPoints}</span>
              <span className="text-xs text-[#6b7280]">点</span>
            </div>
          </div>
          
          {canAfford && !isOutOfStock ? (
            <div className="flex items-center gap-2 text-sm text-green-400">
              <CheckIcon size={16} />
              <span className="font-medium">余额充足</span>
            </div>
          ) : isOutOfStock ? (
            <div className="flex items-center gap-2 text-sm text-red-500">
              <XIcon size={16} />
              <span className="font-medium">库存不足</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 text-sm text-red-500">
              <AlertIcon size={16} />
              <span className="font-medium">还需 {productPrice - userPoints} 贡献点</span>
            </div>
          )}
        </div>

        {/* 广告位 */}
        <div className="mb-6">
          <AdBanner slotId="product_detail" type="banner" className="rounded-xl overflow-hidden" />
        </div>

        {/* 购买须知 */}
        <div className="mb-6 p-4 bg-yellow-500/10 border border-yellow-500/20 rounded-xl">
          <div className="flex gap-3">
            <AlertIcon size={18} className="text-yellow-400 flex-shrink-0 mt-0.5" />
            <div className="text-sm text-yellow-300">
              <p className="font-semibold mb-1">购买须知</p>
              <p className="text-yellow-300">购买后需要管理员审批才能发放奖励，请耐心等待。</p>
            </div>
          </div>
        </div>

        {/* 温馨提示 */}
        <div className="mb-6 p-4 bg-[#0f1117] rounded-xl">
          <h2 className="text-sm font-semibold text-[#f9fafb] mb-3">温馨提示</h2>
          <ul className="space-y-2 text-xs text-[#9ca3af]">
            <li className="flex items-start gap-2">
              <CheckIcon size={14} className="text-[#6b7280] flex-shrink-0 mt-0.5" />
              <span>购买前请确认您的贡献点充足</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckIcon size={14} className="text-[#6b7280] flex-shrink-0 mt-0.5" />
              <span>购买成功后，贡献点将被立即扣除</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckIcon size={14} className="text-[#6b7280] flex-shrink-0 mt-0.5" />
              <span>订单提交后需要管理员审批</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckIcon size={14} className="text-[#6b7280] flex-shrink-0 mt-0.5" />
              <span>审批通过后，可在"我的订单"中查看处理结果</span>
            </li>
          </ul>
        </div>

        {/* 购买按钮 */}
        <div className="sticky bottom-0 bg-[#181b22] border-t border-[#23272f] p-4">
          <button
            onClick={handlePurchase}
            disabled={isOutOfStock || !canAfford || purchasing}
            className={`w-full py-4 rounded-xl text-lg font-semibold transition-all ${
              isOutOfStock || !canAfford || purchasing
                ? 'bg-[#23272f] text-[#6b7280] cursor-not-allowed'
                : 'bg-gray-900 text-white active:bg-gray-800'
            }`}
          >
            {purchasing ? (
              <div className="flex items-center justify-center gap-2">
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                <span>处理中...</span>
              </div>
            ) : isOutOfStock ? (
              '已售罄'
            ) : !canAfford ? (
              '贡献点不足'
            ) : (
              `立即购买 (${productPrice} 点)`
            )}
          </button>
        </div>
      </div>
    </div>
    </ResponsiveLayout>
  );
}
