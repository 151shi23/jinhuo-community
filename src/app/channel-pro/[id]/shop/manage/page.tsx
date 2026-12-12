'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

// 图标组件
function ChevronLeftIcon({ size = 20, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <path d="m15 18-6-6 6-6"/>
    </svg>
  );
}

function PlusIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <line x1="12" y1="5" x2="12" y2="19"/>
      <line x1="5" y1="12" x2="19" y2="12"/>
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

function EditIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
    </svg>
  );
}

function TrashIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <polyline points="3 6 5 6 21 6"/>
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
    </svg>
  );
}

function XIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <line x1="18" y1="6" x2="6" y2="18"/>
      <line x1="6" y1="6" x2="18" y2="18"/>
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

interface Product {
  id: number;
  name: string;
  description: string;
  type: string;
  price: number;
  stock: number;
  cover_image: string | null;
  is_active: boolean;
  created_at: string;
}

export default function ShopManagePage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'products' | 'stock' | 'orders'>('products');

  // 添加商品弹窗
  const [productDialogOpen, setProductDialogOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [productForm, setProductForm] = useState({
    name: '',
    description: '',
    type: 'card_key',
    price: '',
  });

  // 添加库存弹窗
  const [stockDialogOpen, setStockDialogOpen] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState('');
  const [stockItems, setStockItems] = useState<string[]>(['']);

  // 订单和统计
  const [orders, setOrders] = useState<any[]>([]);
  const [stats, setStats] = useState({
    totalRevenue: 0,
    totalOrders: 0,
    totalProducts: 0,
    totalPlatformFee: 0
  });

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      setUser(JSON.parse(userStr));
    }
  }, []);

  useEffect(() => {
    if (resolvedParams.id && user?.id) {
      loadData();
    }
  }, [resolvedParams.id, user?.id]);

  const loadData = async () => {
    setLoading(true);
    try {
      await Promise.all([
        loadProducts(),
        loadStats(),
        loadOrders()
      ]);
    } finally {
      setLoading(false);
    }
  };

  const loadProducts = async () => {
    try {
      const response = await fetch(`/api/channel-pro/${resolvedParams.id}/shop/products/manage?userId=${user.id}`);
      if (!response.ok) {
        console.error('获取商品失败:', response.status);
        return;
      }
      const data = await response.json();
      if (data.success) {
        setProducts(data.products);
      }
    } catch (error) {
      console.error('加载商品失败:', error);
    }
  };

  const loadStats = async () => {
    try {
      const response = await fetch(`/api/channel-pro/${resolvedParams.id}/shop/stats?userId=${user.id}`);
      if (!response.ok) {
        console.error('获取统计失败:', response.status);
        return;
      }
      const data = await response.json();
      if (data.success) {
        setStats({
          totalRevenue: data.orderStats?.totalRevenue || 0,
          totalOrders: data.orderStats?.totalOrders || 0,
          totalProducts: data.productStats?.totalProducts || 0,
          totalPlatformFee: data.orderStats?.totalPlatformFee || 0
        });
      }
    } catch (error) {
      console.error('加载统计失败:', error);
    }
  };

  const loadOrders = async () => {
    try {
      const response = await fetch(`/api/channel-pro/${resolvedParams.id}/shop/orders?userId=${user.id}`);
      if (!response.ok) {
        console.error('获取订单失败:', response.status);
        return;
      }
      const data = await response.json();
      if (data.success) {
        setOrders(data.orders);
      }
    } catch (error) {
      console.error('加载订单失败:', error);
    }
  };

  const handleCreateProduct = async () => {
    if (!productForm.name || !productForm.price) {
      alert('请填写商品名称和价格');
      return;
    }

    try {
      const response = await fetch(`/api/channel-pro/${resolvedParams.id}/shop/products/manage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          ...productForm,
          price: parseInt(productForm.price),
          stock: 0
        })
      });

      const data = await response.json();
      if (data.success) {
        setProductDialogOpen(false);
        resetProductForm();
        loadProducts();
      } else {
        alert(data.error);
      }
    } catch (error) {
      console.error('创建商品失败:', error);
    }
  };

  const handleDeleteProduct = async (productId: number) => {
    if (!confirm('确定删除该商品？')) return;

    try {
      const response = await fetch(
        `/api/channel-pro/${resolvedParams.id}/shop/products/manage?userId=${user.id}&productId=${productId}`,
        { method: 'DELETE' }
      );
      const data = await response.json();
      if (data.success) {
        loadProducts();
      } else {
        alert(data.error);
      }
    } catch (error) {
      console.error('删除商品失败:', error);
    }
  };

  const handleAddStock = async () => {
    if (!selectedProductId) {
      alert('请选择商品');
      return;
    }

    const validItems = stockItems.filter(item => item.trim());
    if (validItems.length === 0) {
      alert('请添加库存内容');
      return;
    }

    const product = products.find(p => p.id === parseInt(selectedProductId));
    if (!product) return;

    try {
      const response = await fetch(`/api/channel-pro/${resolvedParams.id}/shop/stock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          productId: selectedProductId,
          type: product.type,
          items: validItems
        })
      });

      const data = await response.json();
      if (data.success) {
        alert(`成功添加 ${data.insertedCount} 条库存`);
        setStockDialogOpen(false);
        setStockItems(['']);
        loadProducts();
      } else {
        alert(data.error);
      }
    } catch (error) {
      console.error('添加库存失败:', error);
    }
  };

  const resetProductForm = () => {
    setProductForm({
      name: '',
      description: '',
      type: 'card_key',
      price: '',
    });
    setEditingProduct(null);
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
    <ResponsiveLayout user={user} title="频道商店管理" showRightPanel={false}>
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
          <h1 className="font-semibold text-[#f9fafb]">商店管理</h1>
          <div className="w-8" />
        </div>
      </div>

      {/* 统计卡片 */}
      <div className="px-4 py-4">
        <div className="grid grid-cols-2 gap-3">
          <div className="lg-soft rounded-xl p-4">
            <p className="text-xs text-[#6b7280]">总收入</p>
            <p className="text-xl font-bold mt-1 flex items-center gap-1">
              <FireIcon size={14} />
              {stats.totalRevenue}
            </p>
          </div>
          <div className="lg-soft rounded-xl p-4">
            <p className="text-xs text-[#6b7280]">订单数</p>
            <p className="text-xl font-bold mt-1">{stats.totalOrders}</p>
          </div>
        </div>
      </div>

      {/* Tab切换 */}
      <div className="flex border-b border-[#23272f] px-4">
        <button
          onClick={() => setActiveTab('products')}
          className={`flex-1 py-3 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'products'
              ? 'text-[#f9fafb] border-gray-900'
              : 'text-[#6b7280] border-transparent'
          }`}
        >
          商品管理
        </button>
        <button
          onClick={() => setActiveTab('stock')}
          className={`flex-1 py-3 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'stock'
              ? 'text-[#f9fafb] border-gray-900'
              : 'text-[#6b7280] border-transparent'
          }`}
        >
          库存管理
        </button>
        <button
          onClick={() => setActiveTab('orders')}
          className={`flex-1 py-3 text-sm font-medium border-b-2 transition-colors ${
            activeTab === 'orders'
              ? 'text-[#f9fafb] border-gray-900'
              : 'text-[#6b7280] border-transparent'
          }`}
        >
          订单
        </button>
      </div>

      {/* 商品列表 */}
      {activeTab === 'products' && (
        <div className="px-4 py-4">
          <div className="flex justify-between items-center mb-4">
            <p className="text-sm text-[#6b7280]">共 {products.length} 个商品</p>
            <button
              onClick={() => {
                resetProductForm();
                setProductDialogOpen(true);
              }}
              className="flex items-center gap-1 px-3 py-1.5 bg-black text-white text-sm rounded-lg"
            >
              <PlusIcon size={14} />
              添加商品
            </button>
          </div>

          {products.length === 0 ? (
            <div className="text-center py-20">
              <div className="w-16 h-16 bg-[#23272f] rounded-full flex items-center justify-center mx-auto mb-4">
                <PackageIcon size={24} />
              </div>
              <p className="text-[#6b7280]">暂无商品</p>
            </div>
          ) : (
            <div className="space-y-3">
              {products.map((product) => (
                <div key={product.id} className="lg-soft rounded-xl p-4">
                  <div className="flex items-start gap-3">
                    {product.cover_image ? (
                      <img src={product.cover_image} className="w-16 h-16 rounded-lg object-cover" />
                    ) : (
                      <div className="w-16 h-16 bg-[#2d323c] rounded-lg flex items-center justify-center">
                        <PackageIcon size={20} />
                      </div>
                    )}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="font-medium text-[#f9fafb] truncate">{product.name}</h3>
                        <span className="flex items-center gap-1 px-1.5 py-0.5 bg-[#2d323c] text-[#9ca3af] text-xs rounded">
                          {getTypeIcon(product.type)}
                          {getTypeName(product.type)}
                        </span>
                      </div>
                      <p className="text-sm text-[#6b7280] mt-1 line-clamp-1">{product.description}</p>
                      <div className="flex items-center gap-4 mt-2">
                        <span className="text-sm font-medium flex items-center gap-0.5">
                          <FireIcon size={12} />
                          {product.price}
                        </span>
                        <span className="text-sm text-[#6b7280]">库存: {product.stock}</span>
                      </div>
                    </div>
                    <button
                      onClick={() => handleDeleteProduct(product.id)}
                      className="p-2 text-[#6b7280] hover:text-red-500"
                    >
                      <TrashIcon size={16} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 库存管理 */}
      {activeTab === 'stock' && (
        <div className="px-4 py-4">
          <button
            onClick={() => {
              setSelectedProductId('');
              setStockItems(['']);
              setStockDialogOpen(true);
            }}
            className="w-full py-3 bg-black text-white rounded-xl font-medium"
          >
            添加库存
          </button>

          <div className="mt-4 space-y-3">
            {products.filter(p => p.stock > 0).map((product) => (
              <div key={product.id} className="lg-soft rounded-xl p-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-medium text-[#f9fafb]">{product.name}</h3>
                    <p className="text-sm text-[#6b7280] mt-1">库存: {product.stock}</p>
                  </div>
                  <span className="flex items-center gap-1 text-sm font-medium">
                    <FireIcon size={12} />
                    {product.price}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 订单列表 */}
      {activeTab === 'orders' && (
        <div className="px-4 py-4">
          {orders.length === 0 ? (
            <div className="text-center py-20">
              <p className="text-[#6b7280]">暂无订单</p>
            </div>
          ) : (
            <div className="space-y-3">
              {orders.map((order) => (
                <div key={order.id} className="lg-soft rounded-xl p-4">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-medium text-[#f9fafb]">#{order.id}</span>
                    <span className={`px-2 py-0.5 rounded text-xs ${
                      order.status === 'completed' ? 'bg-gray-900 text-white' : 'bg-[#2d323c] text-[#9ca3af]'
                    }`}>
                      {order.status === 'completed' ? '已完成' : order.status}
                    </span>
                  </div>
                  <p className="text-sm text-[#9ca3af]">{order.product_name}</p>
                  <p className="text-sm text-[#6b7280] mt-1">买家: {order.buyer_name}</p>
                  <div className="flex items-center justify-between mt-2">
                    <span className="text-sm font-medium flex items-center gap-0.5">
                      <FireIcon size={12} />
                      {order.price}
                    </span>
                    <span className="text-xs text-[#6b7280]">
                      {new Date(order.created_at).toLocaleString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 添加商品弹窗 */}
      {productDialogOpen && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/50">
          <div className="lg-modal w-full rounded-t-2xl p-6 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-semibold text-lg">添加商品</h3>
              <button onClick={() => setProductDialogOpen(false)}>
                <XIcon size={18} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-sm text-[#9ca3af]">商品名称 *</label>
                <input
                  type="text"
                  value={productForm.name}
                  onChange={(e) => setProductForm({ ...productForm, name: e.target.value })}
                  className="w-full mt-1 px-4 py-2.5 border border-[#2d323c] rounded-xl text-sm"
                  placeholder="输入商品名称"
                />
              </div>

              <div>
                <label className="text-sm text-[#9ca3af]">商品描述</label>
                <textarea
                  value={productForm.description}
                  onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                  className="w-full mt-1 px-4 py-2.5 border border-[#2d323c] rounded-xl text-sm resize-none"
                  rows={3}
                  placeholder="输入商品描述"
                />
              </div>

              <div>
                <label className="text-sm text-[#9ca3af]">商品类型</label>
                <div className="flex gap-2 mt-2">
                  {[
                    { value: 'card_key', label: '卡密', icon: <KeyIcon size={14} /> },
                    { value: 'image', label: '图片', icon: <ImageIcon size={14} /> },
                    { value: 'link', label: '链接', icon: <LinkIcon size={14} /> },
                  ].map((item) => (
                    <button
                      key={item.value}
                      onClick={() => setProductForm({ ...productForm, type: item.value })}
                      className={`flex-1 flex items-center justify-center gap-1 py-2 rounded-xl border text-sm ${
                        productForm.type === item.value
                          ? 'bg-black text-white border-black'
                          : 'bg-[#181b22] text-[#9ca3af] border-[#2d323c]'
                      }`}
                    >
                      {item.icon}
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-sm text-[#9ca3af]">价格 (🔥币) *</label>
                <input
                  type="number"
                  value={productForm.price}
                  onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
                  className="w-full mt-1 px-4 py-2.5 border border-[#2d323c] rounded-xl text-sm"
                  placeholder="输入价格"
                />
              </div>

              <button
                onClick={handleCreateProduct}
                className="w-full py-3 bg-black text-white rounded-xl font-medium"
              >
                创建商品
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 添加库存弹窗 */}
      {stockDialogOpen && (
        <div className="fixed inset-0 z-50 flex items-end bg-black/50">
          <div className="lg-modal w-full rounded-t-2xl p-6 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-6">
              <h3 className="font-semibold text-lg">添加库存</h3>
              <button onClick={() => setStockDialogOpen(false)}>
                <XIcon size={18} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-sm text-[#9ca3af]">选择商品</label>
                <select
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  className="w-full mt-1 px-4 py-2.5 border border-[#2d323c] rounded-xl text-sm bg-[#181b22]"
                >
                  <option value="">请选择商品</option>
                  {products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.name} ({getTypeName(product.type)})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-sm text-[#9ca3af]">库存内容</label>
                  <button
                    onClick={() => setStockItems([...stockItems, ''])}
                    className="text-sm text-[#6b7280]"
                  >
                    + 添加一行
                  </button>
                </div>
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {stockItems.map((item, index) => (
                    <div key={index} className="flex gap-2">
                      <input
                        type="text"
                        value={item}
                        onChange={(e) => {
                          const newItems = [...stockItems];
                          newItems[index] = e.target.value;
                          setStockItems(newItems);
                        }}
                        className="flex-1 px-4 py-2.5 border border-[#2d323c] rounded-xl text-sm"
                        placeholder={
                          products.find(p => p.id === parseInt(selectedProductId))?.type === 'card_key'
                            ? '输入卡密'
                            : products.find(p => p.id === parseInt(selectedProductId))?.type === 'image'
                              ? '输入图片URL'
                              : '输入链接URL'
                        }
                      />
                      {stockItems.length > 1 && (
                        <button
                          onClick={() => setStockItems(stockItems.filter((_, i) => i !== index))}
                          className="p-2 text-[#6b7280]"
                        >
                          <XIcon size={16} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <button
                onClick={handleAddStock}
                className="w-full py-3 bg-black text-white rounded-xl font-medium"
              >
                添加库存
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
    </ResponsiveLayout>
  );
}
