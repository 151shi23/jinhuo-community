'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { 
  ShoppingBagIcon,
  RefreshIcon,
  ChevronRightIcon,
  XIcon,
  SearchIcon,
  GridIcon,
  ListIcon,
  PackageIcon,
  ArrowRightIcon,
} from '@/components/icons';
import AdBanner from '@/components/AdBanner';
import BottomNavigation from '@/components/navigation/BottomNavigation';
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

interface Order {
  id: number;
  product_name: string;
  product_price: string;
  points_used: number;
  status: string;
  remark: string;
  created_at: string;
  processed_at: string;
}

import { ADMIN_EMAILS } from '@/app/config/admin-emails';

export default function StorePage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [filteredProducts, setFilteredProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [showOrders, setShowOrders] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('全部');
  const [searchMode, setSearchMode] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<Product[]>([]);

  useEffect(() => {
    const initPage = async () => {
      const userStr = localStorage.getItem('user');
      if (!userStr) {
        router.push('/login');
        return;
      }
      const userData = JSON.parse(userStr);
      setUser(userData);

      await fetchUserData(userData.id);
      await fetchProducts();
      setLoading(false);
    };

    initPage();

    const refreshInterval = setInterval(() => {
      const userStr = localStorage.getItem('user');
      if (userStr) {
        const userData = JSON.parse(userStr);
        fetchUserData(userData.id);
      }
    }, 30000);

    return () => clearInterval(refreshInterval);
  }, [router]);

  // 搜索和筛选
  useEffect(() => {
    let filtered = products;

    // 分类筛选
    if (selectedCategory !== '全部') {
      filtered = filtered.filter(p => p.category === selectedCategory);
    }

    // 搜索筛选
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(p => 
        p.name.toLowerCase().includes(query) || 
        p.description?.toLowerCase().includes(query)
      );
    }

    setFilteredProducts(filtered);
  }, [products, selectedCategory, searchQuery]);

  // 获取分类列表
  const categories = ['全部', ...Array.from(new Set(products.map(p => p.category || '其他')))];

  const fetchProducts = async () => {
    try {
      const response = await fetch('/api/products');
      const data = await response.json();
      if (response.ok) {
        setProducts(data.products);
      }
    } catch (error) {
      console.error('获取商品列表失败:', error);
    }
  };

  const fetchUserData = async (userId?: number) => {
    const targetUserId = userId || user?.id;
    if (!targetUserId) return;

    setRefreshing(true);
    try {
      const response = await fetch(`/api/users/me`);
      const data = await response.json();
      if (response.ok && data.user) {
        setUser(data.user);
        localStorage.setItem('user', JSON.stringify(data.user));
      }
    } catch (error) {
      console.error('获取用户数据失败:', error);
    } finally {
      setRefreshing(false);
    }
  };

  const fetchOrders = async () => {
    try {
      const response = await fetch(`/api/orders?userId=${user?.id}`);
      const data = await response.json();
      if (response.ok) {
        setOrders(data.orders);
      }
    } catch (error) {
      console.error('获取订单列表失败:', error);
    }
  };

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchUserData();
    await fetchProducts();
    if (showOrders) {
      await fetchOrders();
    }
  }, [showOrders]);

  const handlePurchase = async (product: Product) => {
    if (!user) return;

    const productPrice = product.points || parseFloat(product.price || '0') || 0;
    const userPoints = user.contribution_points || 0;

    if (userPoints < productPrice) {
      alert('贡献点不足');
      return;
    }

    if (product.stock <= 0) {
      alert('库存不足');
      return;
    }

    if (!confirm(`确定要购买 "${product.name}" 吗？\n需要消耗 ${productPrice} 贡献点`)) {
      return;
    }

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
        alert(data.message);
        setUser({ ...user, contribution_points: userPoints - productPrice });
        fetchOrders();
        fetchProducts();
      } else {
        alert(data.error || '购买失败');
      }
    } catch (error) {
      alert('网络错误，请重试');
    }
  };

  // 执行搜索
  const handleSearch = async () => {
    const query = searchQuery.trim();
    if (!query) {
      setSearchResults([]);
      return;
    }
    
    setIsSearching(true);
    try {
      const filtered = products.filter(p => 
        p.name.toLowerCase().includes(query.toLowerCase()) || 
        p.description?.toLowerCase().includes(query.toLowerCase())
      );
      setSearchResults(filtered);
    } catch (error) {
      console.error('搜索失败:', error);
    } finally {
      setIsSearching(false);
    }
  };

  // 切换搜索模式
  const toggleSearchMode = () => {
    if (searchMode) {
      setSearchMode(false);
      setSearchQuery('');
      setSearchResults([]);
    } else {
      setSearchMode(true);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('user');
    router.push('/home');
  };

  const getStatusBadge = (status: string) => {
    const statusMap: Record<string, { text: string; className: string }> = {
      pending: { text: '待审批', className: 'bg-[#23272f] text-[#9ca3af] px-2 py-0.5 rounded-lg text-xs font-medium' },
      approved: { text: '已通过', className: 'bg-gray-900 text-white px-2 py-0.5 rounded-lg text-xs font-medium' },
      rejected: { text: '已拒绝', className: 'bg-red-500/10 text-red-400 px-2 py-0.5 rounded-lg text-xs font-medium' },
    };
    const statusInfo = statusMap[status] || { text: status, className: 'bg-[#23272f] text-[#9ca3af] px-2 py-0.5 rounded-lg text-xs font-medium' };
    return (
      <span className={statusInfo.className}>
        {statusInfo.text}
      </span>
    );
  };

  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return '刚刚';
    if (minutes < 60) return `${minutes}分钟前`;
    if (hours < 24) return `${hours}小时前`;
    if (days < 7) return `${days}天前`;
    return date.toLocaleDateString('zh-CN');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#181b22] flex items-center justify-center">
        <div className="w-12 h-12 border-2 border-[#2d323c] border-t-gray-900 rounded-full animate-spin"></div>
      </div>
    );
  }

  return (
    <ResponsiveLayout user={user} title="商店" showRightPanel={false}>
    <div className="min-h-screen bg-[#181b22] pb-20 lg:pb-0">
      <style jsx>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(12px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>
      {/* 顶部导航栏 + 余额卡片 */}
      <header className="sticky top-0 z-40 lg-topbar">
        <div className="max-w-2xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            {showOrders ? (
              <button 
                onClick={() => setShowOrders(false)}
                className="flex items-center gap-1 text-[#9ca3af] active:text-[#f9fafb]"
              >
                <ChevronRightIcon size={16} className="rotate-180" />
                <span className="text-sm">返回</span>
              </button>
            ) : (
              <div className="flex items-center gap-3">
                <span className="font-semibold text-[#f9fafb]">商城</span>
                {/* 余额徽章 */}
                <div className="flex items-center gap-1.5 px-2.5 py-1 bg-gradient-to-r from-orange-50 to-amber-50 border border-orange-500/20 rounded-lg">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" className="text-orange-500">
                    <path d="M12 23c-3.6 0-8-2.4-8-7.7 0-3.5 2-6.2 3.5-8C9.1 5.8 10 4 10 2c0 3.5 3 6 5 8.5 1 1.2 2 3 2 5 0 4.5-3 7.5-5 7.5z"/>
                  </svg>
                  <span className="text-sm font-bold text-orange-400">{user?.contribution_points || 0}</span>
                  <span className="text-xs text-orange-400">火币</span>
                </div>
              </div>
            )}
            
            {showOrders && (
              <h1 className="text-base font-semibold text-[#f9fafb]">我的订单</h1>
            )}
            
            <div className="flex items-center gap-1">
              <button
                onClick={toggleSearchMode}
                className={`p-2 ${searchMode ? 'text-[#f9fafb]' : 'text-[#6b7280]'} active:text-[#9ca3af]`}
              >
                <SearchIcon size={18} />
              </button>
              
              <button
                onClick={handleRefresh}
                disabled={refreshing}
                className="p-2 text-[#6b7280] active:text-[#9ca3af]"
              >
                <RefreshIcon size={18} className={refreshing ? 'animate-spin' : ''} />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* 主内容区域 */}
      <div className="max-w-2xl mx-auto">
        {/* 搜索模式视图 */}
        {searchMode && !showOrders && (
          <div className="px-4 pt-4">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex-1 relative">
                <SearchIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6b7280]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                  placeholder="搜索商品..."
                  className="w-full pl-10 pr-10 py-2.5 bg-[#0f1117] rounded-xl text-sm focus:outline-none"
                />
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6b7280]"
                  >
                    <XIcon size={14} />
                  </button>
                )}
              </div>
              <button
                onClick={handleSearch}
                disabled={isSearching || !searchQuery.trim()}
                className="px-4 py-2.5 bg-gray-900 text-white rounded-xl text-sm font-medium active:bg-gray-800"
              >
                搜索
              </button>
            </div>

            {searchResults.length > 0 ? (
              <div className="space-y-2">
                {searchResults.map((product) => (
                  <button
                    key={product.id}
                    onClick={() => router.push(`/store/${product.id}`)}
                    className="w-full p-3 bg-[#181b22] border border-[#23272f] rounded-xl text-left active:bg-[#0f1117] active:border-[#2d323c]"
                  >
                    <div className="flex items-start gap-3">
                      {product.image_url && (
                        <div className="w-14 h-14 rounded-lg overflow-hidden flex-shrink-0 bg-[#23272f]">
                          <img src={product.image_url} alt="" className="w-full h-full object-cover" />
                        </div>
                      )}
                      <div className="flex-1 min-w-0">
                        <h3 className="text-sm font-medium text-[#f9fafb] line-clamp-2 mb-1">{product.name}</h3>
                        {product.description && (
                          <p className="text-xs text-[#6b7280] line-clamp-1 mb-2">{product.description}</p>
                        )}
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-[#f9fafb]">{product.points} 点</span>
                          <span className="text-xs text-[#6b7280]">库存: {product.stock}</span>
                        </div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            ) : searchQuery && !isSearching ? (
              <div className="p-6 bg-[#0f1117] rounded-xl text-center">
                <div className="w-10 h-10 mx-auto mb-2 text-[#6b7280]">
                  <SearchIcon size={24} />
                </div>
                <p className="text-sm text-[#6b7280]">未找到相关商品</p>
              </div>
            ) : null}
          </div>
        )}

        {/* 订单列表视图 */}
        {showOrders && (
          <div className="px-4 pt-4">
            {orders.length === 0 ? (
              <div className="p-6 bg-[#0f1117] rounded-xl text-center">
                <div className="w-10 h-10 mx-auto mb-2 text-[#6b7280]">
                  <PackageIcon size={24} />
                </div>
                <p className="text-sm text-[#6b7280]">暂无订单</p>
              </div>
            ) : (
              <div className="space-y-2">
                {orders.map((order) => (
                  <div key={order.id} className="p-3 bg-[#181b22] border border-[#23272f] rounded-xl">
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <h3 className="text-sm font-medium text-[#f9fafb] flex-1 line-clamp-2">{order.product_name}</h3>
                      {getStatusBadge(order.status)}
                    </div>
                    <div className="flex items-center gap-2 text-xs text-[#6b7280]">
                      <span>{formatTime(order.created_at)}</span>
                      <span>·</span>
                      <span>消耗 {order.points_used} 点</span>
                    </div>
                    {order.remark && (
                      <p className="text-xs text-[#6b7280] mt-2">备注: {order.remark}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 商品列表视图 */}
        {!searchMode && !showOrders && (
          <div className="px-4 pt-4">
            {/* 搜索入口 */}
            <div className="mb-4">
              <div 
                className="flex items-center gap-3 p-3.5 bg-gradient-to-r from-gray-50 to-gray-100/50 rounded-xl cursor-pointer active:scale-[0.98] transition-transform border border-[#23272f]/50"
                onClick={toggleSearchMode}
              >
                <SearchIcon size={18} className="text-[#6b7280]" />
                <span className="text-sm text-[#6b7280]">搜索商品</span>
                <div className="ml-auto flex items-center gap-1 text-xs text-[#6b7280]">
                  <span>Enter</span>
                </div>
              </div>
            </div>

            {/* 快捷入口 */}
            <div className="mb-4 grid grid-cols-4 gap-2">
              <button
                onClick={() => setShowOrders(true)}
                className="p-3 bg-gradient-to-br from-gray-50 to-gray-100/50 rounded-xl text-left active:scale-95 transition-transform border border-[#23272f]/50"
              >
                <div className="flex flex-col items-center gap-2">
                  <div className="w-10 h-10 bg-gradient-to-br from-gray-800 to-gray-900 rounded-xl flex items-center justify-center text-white shadow-md shadow-gray-900/20">
                    <PackageIcon size={18} />
                  </div>
                  <div className="text-center">
                    <p className="text-xs font-medium text-[#f9fafb]">我的订单</p>
                  </div>
                </div>
              </button>
              
              <button
                onClick={() => router.push('/tasks')}
                className="p-3 bg-gradient-to-br from-amber-50/80 to-orange-50/50 rounded-xl text-left active:scale-95 transition-transform border border-orange-500/20/50"
              >
                <div className="flex flex-col items-center gap-2">
                  <div className="w-10 h-10 bg-gradient-to-br from-orange-400 to-amber-500 rounded-xl flex items-center justify-center text-white shadow-md shadow-orange-500/20">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-white">
                      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
                    </svg>
                  </div>
                  <div className="text-center">
                    <p className="text-xs font-medium text-[#f9fafb]">赚火币</p>
                  </div>
                </div>
              </button>
              
              <button
                onClick={() => router.push('/leaderboard')}
                className="p-3 bg-gradient-to-br from-violet-50/80 to-purple-50/50 rounded-xl text-left active:scale-95 transition-transform border border-purple-500/20/50"
              >
                <div className="flex flex-col items-center gap-2">
                  <div className="w-10 h-10 bg-gradient-to-br from-violet-500 to-purple-600 rounded-xl flex items-center justify-center text-white shadow-md shadow-purple-500/20">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-white">
                      <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/>
                      <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/>
                      <path d="M4 22h16"/>
                      <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/>
                      <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/>
                      <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>
                    </svg>
                  </div>
                  <div className="text-center">
                    <p className="text-xs font-medium text-[#f9fafb]">排行榜</p>
                  </div>
                </div>
              </button>

              <button
                onClick={() => router.push('/channel-pro')}
                className="p-3 bg-gradient-to-br from-blue-50/80 to-cyan-50/50 rounded-xl text-left active:scale-95 transition-transform border border-blue-500/20/50"
              >
                <div className="flex flex-col items-center gap-2">
                  <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-cyan-500 rounded-xl flex items-center justify-center text-white shadow-md shadow-blue-500/20">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-white">
                      <path d="M2 20h20"/><path d="M4 16v-2a8 8 0 0 1 16 0v2"/><path d="M12 4v2"/><circle cx="12" cy="10" r="2"/>
                    </svg>
                  </div>
                  <div className="text-center">
                    <p className="text-xs font-medium text-[#f9fafb]">频道</p>
                  </div>
                </div>
              </button>
            </div>

            {/* 分类标签 */}
            <div className="mb-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-[#6b7280]">分类</span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setViewMode('list')}
                    className={`p-1.5 ${viewMode === 'list' ? 'text-[#f9fafb]' : 'text-[#6b7280]'} active:text-[#9ca3af]`}
                  >
                    <ListIcon size={16} />
                  </button>
                  <button
                    onClick={() => setViewMode('grid')}
                    className={`p-1.5 ${viewMode === 'grid' ? 'text-[#f9fafb]' : 'text-[#6b7280]'} active:text-[#9ca3af]`}
                  >
                    <GridIcon size={16} />
                  </button>
                </div>
              </div>
              <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
                {categories.map((category) => (
                  <button
                    key={category}
                    onClick={() => setSelectedCategory(category)}
                    className={`px-4 py-2 rounded-xl text-sm font-medium whitespace-nowrap transition-all duration-300 ${
                      selectedCategory === category
                        ? 'bg-gradient-to-r from-gray-900 to-gray-800 text-white shadow-md shadow-gray-900/20'
                        : 'bg-[#0f1117] text-[#9ca3af] active:bg-[#23272f] hover:bg-[#23272f]'
                    }`}
                  >
                    {category}
                  </button>
                ))}
              </div>
            </div>

            {/* 广告位 */}
            <div className="mb-4">
              <AdBanner slotId="store_top" type="banner" className="rounded-xl overflow-hidden" />
            </div>

            {/* 频道精选商品 */}
            {filteredProducts.filter(p => p.category === 'channel' || p.category === '频道专属').length > 0 && (
              <div className="mb-4">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xs font-medium text-[#6b7280]">频道精选</span>
                  <div className="h-px flex-1 bg-[#23272f]"></div>
                  <button 
                    onClick={() => router.push('/channel-pro')}
                    className="text-xs text-orange-500 font-medium flex items-center gap-0.5"
                  >
                    查看频道 <ArrowRightIcon size={10} />
                  </button>
                </div>
                <div className="flex gap-2 overflow-x-auto scrollbar-hide pb-1">
                  {filteredProducts
                    .filter(p => p.category === 'channel' || p.category === '频道专属')
                    .map((product) => (
                      <button
                        key={product.id}
                        onClick={() => router.push(`/store/${product.id}`)}
                        className="flex-shrink-0 w-36 p-2.5 bg-gradient-to-br from-orange-50 to-amber-50 border border-orange-500/20 rounded-xl text-left hover:shadow-md active:scale-[0.97] transition-all"
                      >
                        <div className="w-full aspect-square rounded-lg overflow-hidden mb-2 bg-[#181b22]">
                          {product.image_url ? (
                            <img src={product.image_url} alt="" className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-orange-300">
                              <ShoppingBagIcon size={24} />
                            </div>
                          )}
                        </div>
                        <p className="text-xs font-medium text-[#f9fafb] line-clamp-1">{product.name}</p>
                        <div className="flex items-baseline gap-0.5 mt-1">
                          <span className="text-sm font-bold text-orange-400">{product.points}</span>
                          <span className="text-[10px] text-orange-400">火币</span>
                        </div>
                      </button>
                    ))}
                </div>
              </div>
            )}
              {/* 商品列表 */}
            {filteredProducts.length === 0 ? (
              <div className="p-6 bg-[#0f1117] rounded-xl text-center">
                <div className="w-10 h-10 mx-auto mb-2 text-[#6b7280]">
                  <ShoppingBagIcon size={24} />
                </div>
                <p className="text-sm text-[#6b7280]">暂无商品</p>
              </div>
            ) : viewMode === 'grid' ? (
              /* 网格视图 */
              <div className="grid grid-cols-2 gap-3">
                {filteredProducts.map((product, idx) => (
                  <button
                    key={product.id}
                    onClick={() => router.push(`/store/${product.id}`)}
                    className="lg-card lg-hover rounded-2xl text-left overflow-hidden active:scale-[0.97] transition-all duration-300 group relative"
                    style={{ animation: `fadeIn 0.4s ease-out ${idx * 0.05}s both` }}
                  >
                    {/* 商品图片 */}
                    <div className="aspect-square bg-gradient-to-br from-gray-50 to-gray-100/80 relative overflow-hidden">
                      {product.image_url ? (
                        <img
                          src={product.image_url}
                          alt={product.name}
                          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-orange-50/30 to-amber-50/30">
                          <ShoppingBagIcon size={32} className="text-gray-200" />
                        </div>
                      )}
                      {/* 渐变遮罩 - 底部 */}
                      <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/20 to-transparent pointer-events-none" />
                      {/* 价格角标 */}
                      <div className="absolute top-2 right-2 px-2.5 py-1 bg-gradient-to-r from-orange-500/90 to-amber-500/90 backdrop-blur-sm rounded-lg text-white text-xs font-bold flex items-center gap-1 shadow-lg shadow-orange-500/20">
                        <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M12 23c-3.6 0-8-2.4-8-7.7 0-3.5 2-6.2 3.5-8C9.1 5.8 10 4 10 2c0 3.5 3 6 5 8.5 1 1.2 2 3 2 5 0 4.5-3 7.5-5 7.5z"/>
                        </svg>
                        {product.points}
                      </div>
                      {/* 库存紧张角标 */}
                      {product.stock <= 5 && product.stock > 0 && (
                        <div className="absolute top-2 left-2 px-1.5 py-0.5 bg-red-500 text-white text-[10px] font-bold rounded">
                          仅剩{product.stock}
                        </div>
                      )}
                      {/* 售罄遮罩 */}
                      {product.stock <= 0 && (
                        <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                          <span className="text-white font-bold text-sm bg-black/60 px-4 py-1.5 rounded-lg">已售罄</span>
                        </div>
                      )}
                    </div>
                    
                    {/* 商品信息 */}
                    <div className="p-3">
                      <h3 className="text-sm font-medium text-[#f9fafb] line-clamp-2 mb-1.5 group-hover:text-[#e5e7eb]">{product.name}</h3>
                      <div className="flex items-baseline gap-1">
                        <span className="text-lg font-bold text-[#f9fafb]">{product.points}</span>
                        <span className="text-xs text-[#6b7280]">火币</span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              /* 列表视图 */
              <div className="space-y-2">
                {filteredProducts.map((product) => (
                  <button
                    key={product.id}
                    onClick={() => router.push(`/store/${product.id}`)}
                    className="w-full p-3 bg-[#181b22] border border-[#23272f] rounded-xl text-left active:bg-[#0f1117] active:border-[#2d323c]"
                  >
                    <div className="flex items-start gap-3">
                      {/* 商品图片 */}
                      <div className="w-16 h-16 rounded-lg overflow-hidden flex-shrink-0 bg-[#23272f]">
                        {product.image_url ? (
                          <img
                            src={product.image_url}
                            alt={product.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <ShoppingBagIcon size={24} className="text-[#6b7280]" />
                          </div>
                        )}
                      </div>
                      
                      {/* 商品信息 */}
                      <div className="flex-1 min-w-0">
                        <h3 className="text-sm font-medium text-[#f9fafb] line-clamp-2 mb-1">{product.name}</h3>
                        
                        {product.description && (
                          <p className="text-xs text-[#6b7280] line-clamp-1 mb-2">{product.description}</p>
                        )}
                        
                        <div className="flex items-center justify-between">
                          <div className="flex items-baseline gap-1">
                            <span className="text-base font-semibold text-[#f9fafb]">{product.points}</span>
                            <span className="text-xs text-[#6b7280]">点</span>
                          </div>
                          
                          <div className="flex items-center gap-2">
                            {product.stock <= 0 && (
                              <span className="text-xs text-[#6b7280]">已售罄</span>
                            )}
                            {product.stock <= 5 && product.stock > 0 && (
                              <span className="text-xs text-red-500">仅剩{product.stock}</span>
                            )}
                            <ArrowRightIcon size={14} className="text-[#6b7280]" />
                          </div>
                        </div>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 底部导航 */}
      <BottomNavigation />
    </div>
    </ResponsiveLayout>
  );
}
