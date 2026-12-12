'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import { useIsDesktop } from '@/hooks/use-device';

// ====== Types ======
interface Shop {
  deptId: number;
  deptName: string;
  address: string;
  deptTags: string[];
  longitude: number;
  latitude: number;
  workTimeStart: string;
  workTimeEnd: string;
  distance: number;
  number: string;
}

interface ProductSubAttr {
  attributeId: number;
  attributeName: string;
  selected: boolean | null;
  price: number;
  canSelected: number | null;
}

interface ProductAttr {
  attributeId: number;
  attributeName: string;
  productSubAttrs: ProductSubAttr[];
}

interface Product {
  productId: number;
  productName: string;
  skuCode: string;
  pictureUrl: string;
  productAttrs: ProductAttr[];
  tags: string[] | null;
  initialPrice: number;
  estimatePrice: number;
}

interface CartItem {
  product: Product;
  quantity: number;
  selectedAttrs: Map<number, ProductSubAttr>;
}

interface OrderPreview {
  aboutTime: number;
  discountPrice: number;
  shopInfo: Shop;
  productInfoList: Array<{
    productId: number;
    skuCode: string;
    name: string;
    amount: number;
    additionDesc: string;
    bigPicUrl: string | null;
    breviaryPicUrl: string | null;
    initPrice: number;
    estimatePrice: number;
    estimateTotalPrice: number;
  }>;
  privilegeMoney: number;
  totalInitialPrice: number;
}

interface OrderResult {
  orderId: number;
  payOrderUrl: string;
  payOrderQrCodeUrl: string;
  discountPrice: number;
  needPay: boolean;
  orderIdStr: string;
}

// ====== City Presets ======
const CITY_PRESETS: Array<{ name: string; lng: number; lat: number }> = [
  { name: '北京', lng: 116.397428, lat: 39.90923 },
  { name: '上海', lng: 121.473701, lat: 31.230416 },
  { name: '广州', lng: 113.264385, lat: 23.129112 },
  { name: '深圳', lng: 114.085947, lat: 22.547 },
  { name: '杭州', lng: 120.153576, lat: 30.287459 },
  { name: '成都', lng: 104.065735, lat: 30.659462 },
  { name: '武汉', lng: 114.298572, lat: 30.584355 },
  { name: '南京', lng: 118.767413, lat: 32.041544 },
  { name: '重庆', lng: 106.504962, lat: 29.533155 },
  { name: '西安', lng: 108.948024, lat: 34.263161 },
  { name: '长沙', lng: 112.982279, lat: 28.194042 },
  { name: '厦门', lng: 118.11022, lat: 24.479833 },
  { name: '苏州', lng: 120.619585, lat: 31.299379 },
  { name: '天津', lng: 117.190186, lat: 39.125596 },
  { name: '郑州', lng: 113.665412, lat: 34.757975 },
  { name: '青岛', lng: 120.355173, lat: 36.082982 },
  { name: '大连', lng: 121.618622, lat: 38.91459 },
  { name: '福州', lng: 119.306239, lat: 26.075302 },
  { name: '合肥', lng: 117.283042, lat: 31.86119 },
  { name: '昆明', lng: 102.712251, lat: 25.040609 },
];

// ====== API Helper ======
async function callMcp(tool: string, args: Record<string, unknown>, token: string) {
  const res = await fetch('/api/coffee/mcp', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tool, args, token }),
  });
  
  const data = await res.json().catch(() => ({ error: '请求失败' }));
  
  // Check for error in response (even if HTTP status is 200)
  if (!res.ok || data.error || data.success === false) {
    throw new Error(data.error || data.message || `请求失败 (${res.status})`);
  }
  
  return data;
}

// ====== SVG Icons ======
function CoffeeIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17 8h1a4 4 0 1 1 0 8h-1" />
      <path d="M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4Z" />
      <line x1="6" y1="2" x2="6" y2="4" />
      <line x1="10" y1="2" x2="10" y2="4" />
      <line x1="14" y1="2" x2="14" y2="4" />
    </svg>
  );
}

function MapPinIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  );
}

function SearchIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.35-4.35" />
    </svg>
  );
}

function CartIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="8" cy="21" r="1" />
      <circle cx="19" cy="21" r="1" />
      <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
    </svg>
  );
}

function ArrowLeftIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m12 19-7-7 7-7" />
      <path d="M19 12H5" />
    </svg>
  );
}

function PlusIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
}

function MinusIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
}

function XIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function ClockIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  );
}

function CheckIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function ExternalLinkIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      <polyline points="15 3 21 3 21 9" />
      <line x1="10" y1="14" x2="21" y2="3" />
    </svg>
  );
}

function TrashIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6" />
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
    </svg>
  );
}

function LocationIcon({ size = 14 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v4M12 18v4M2 12h4M18 12h4" />
    </svg>
  );
}

function StoreIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7" />
      <path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
      <path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4" />
      <path d="M2 7h20" />
    </svg>
  );
}

// ====== Main Component ======
export default function CoffeePage() {
  const isDesktop = useIsDesktop();

  // State
  const [token, setToken] = useState<string>('');
  const [tokenInput, setTokenInput] = useState('');
  const [step, setStep] = useState<'token' | 'shop' | 'browse' | 'customize' | 'cart' | 'preview' | 'ordered'>('token');

  // Shop state
  const [shops, setShops] = useState<Shop[]>([]);
  const [selectedShop, setSelectedShop] = useState<Shop | null>(null);
  const [shopSearch, setShopSearch] = useState('');
  const [location, setLocation] = useState<{ lng: number; lat: number } | null>(null);
  const [locationLabel, setLocationLabel] = useState<string>('');
  const [geoFailed, setGeoFailed] = useState(false);

  // Product state
  const [products, setProducts] = useState<Product[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  // Cart state
  const [cart, setCart] = useState<CartItem[]>([]);

  // Order state
  const [orderPreview, setOrderPreview] = useState<OrderPreview | null>(null);
  const [orderResult, setOrderResult] = useState<OrderResult | null>(null);

  // UI state
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const searchTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Load saved token
  useEffect(() => {
    const savedToken = localStorage.getItem('coffee_api_token');
    if (savedToken) {
      setToken(savedToken);
      setTokenInput(savedToken);
      setStep('shop');
    }
  }, []);

  // Get user location via IP (automatic, no user interaction needed)
  useEffect(() => {
    if (step === 'shop' && !location) {
      // Try saved city first
      const savedCity = localStorage.getItem('coffee_last_city');
      if (savedCity) {
        try {
          const city = JSON.parse(savedCity) as { name: string; lng: number; lat: number };
          setLocation({ lng: city.lng, lat: city.lat });
          setLocationLabel(city.name);
          return;
        } catch {
          // ignore
        }
      }

      // Use IP-based location API (works in China, no HTTPS/permission needed)
      const fetchIPLocation = async () => {
        try {
          const res = await fetch('/api/coffee/location');
          const data = await res.json();
          if (data.success && data.lng && data.lat) {
            setLocation({ lng: data.lng, lat: data.lat });
            setLocationLabel(data.city);
          } else {
            setGeoFailed(true);
          }
        } catch {
          setGeoFailed(true);
        }
      };
      fetchIPLocation();
    }
  }, [step, location]);

  // Manual GPS location (triggered by user interaction)
  const tryBrowserGPS = () => {
    if (!navigator.geolocation) {
      setError('浏览器不支持 GPS 定位');
      return;
    }
    setLoading(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocation({ lng: pos.coords.longitude, lat: pos.coords.latitude });
        setLocationLabel('GPS 定位');
        setGeoFailed(false);
        setLoading(false);
        setShops([]);
      },
      (err) => {
        setLoading(false);
        if (err.code === 1) {
          setError('GPS 权限被拒绝，请在浏览器设置中允许定位');
        } else if (err.code === 2) {
          setError('GPS 定位不可用，请手动选择城市');
        } else {
          setError('GPS 定位超时，请手动选择城市');
        }
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  // Fetch shops when location is available
  useEffect(() => {
    if (step === 'shop' && location && token) {
      fetchShops();
    }
  }, [step, location, token]);

  const selectCity = (city: { name: string; lng: number; lat: number }) => {
    setLocation({ lng: city.lng, lat: city.lat });
    setLocationLabel(city.name);
    setGeoFailed(false);
    localStorage.setItem('coffee_last_city', JSON.stringify(city));
    setShops([]);
  };

  const fetchShops = async (name?: string) => {
    if (!location || !token) return;
    setLoading(true);
    setError(null);
    try {
      const args: Record<string, unknown> = {
        longitude: location.lng,
        latitude: location.lat,
      };
      if (name) {
        args.deptName = name;
      }
      const result = await callMcp('queryShopList', args, token);
      if (result.success && result.data) {
        setShops(result.data);
      } else {
        setShops([]);
        setError(result.msg || '未找到门店');
      }
    } catch (err) {
      setShops([]);
      setError(err instanceof Error ? err.message : '获取门店列表失败');
    } finally {
      setLoading(false);
    }
  };

  const searchProducts = useCallback(async (query: string) => {
    if (!selectedShop || !token || !query.trim()) {
      setProducts([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const result = await callMcp('searchProductForMcp', {
        deptId: selectedShop.deptId,
        query: query.trim(),
      }, token);
      if (result.success && result.data) {
        setProducts(result.data);
      } else {
        setProducts([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '搜索商品失败');
    } finally {
      setLoading(false);
    }
  }, [selectedShop, token]);

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    if (searchTimerRef.current) {
      clearTimeout(searchTimerRef.current);
    }
    searchTimerRef.current = setTimeout(() => {
      searchProducts(value);
    }, 500);
  };

  const handleSaveToken = () => {
    if (!tokenInput.trim()) return;
    const trimmed = tokenInput.trim();
    setToken(trimmed);
    localStorage.setItem('coffee_api_token', trimmed);
    setStep('shop');
  };

  const handleSelectShop = (shop: Shop) => {
    setSelectedShop(shop);
    setStep('browse');
    setProducts([]);
    setSearchQuery('');
  };

  const handleSelectProduct = (product: Product) => {
    setSelectedProduct(product);
    setStep('customize');
  };

  const handleAddToCart = (product: Product, selectedAttrs: Map<number, ProductSubAttr>, quantity: number) => {
    const newItem: CartItem = { product, quantity, selectedAttrs };
    setCart(prev => [...prev, newItem]);
    setStep('browse');
    setSelectedProduct(null);
  };

  const handleRemoveFromCart = (index: number) => {
    setCart(prev => prev.filter((_, i) => i !== index));
  };

  const handlePreviewOrder = async () => {
    if (!selectedShop || !token || cart.length === 0) return;
    setLoading(true);
    setError(null);
    try {
      const productList = cart.map(item => ({
        amount: item.quantity,
        productId: item.product.productId,
        skuCode: item.product.skuCode,
      }));
      const result = await callMcp('previewOrder', {
        deptId: selectedShop.deptId,
        productList,
      }, token);
      if (result.success && result.data) {
        setOrderPreview(result.data);
        setStep('preview');
      } else {
        setError(result.msg || '预览订单失败');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '预览订单失败');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateOrder = async () => {
    if (!selectedShop || !token || !location) return;
    setLoading(true);
    setError(null);
    try {
      const productList = cart.map(item => ({
        amount: item.quantity,
        productId: item.product.productId,
        skuCode: item.product.skuCode,
      }));
      const result = await callMcp('createOrder', {
        deptId: selectedShop.deptId,
        productList,
        longitude: location.lng,
        latitude: location.lat,
        couponCodeList: [],
      }, token);
      if (result.success && result.data) {
        setOrderResult(result.data);
        setStep('ordered');
        setCart([]);
      } else {
        setError(result.msg || '创建订单失败');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '创建订单失败');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    setToken('');
    setTokenInput('');
    localStorage.removeItem('coffee_api_token');
    setStep('token');
    setShops([]);
    setSelectedShop(null);
    setProducts([]);
    setCart([]);
    setLocation(null);
    setLocationLabel('');
    setGeoFailed(false);
  };

  const cartTotal = cart.reduce((sum, item) => sum + item.product.estimatePrice * item.quantity, 0);
  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  // ====== Render ======
  const renderTokenSetup = () => (
    <div className="max-w-md mx-auto mt-12 px-4">
      <div className="lg-card rounded-xl p-6">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-gray-900 flex items-center justify-center text-white">
            <CoffeeIcon size={22} />
          </div>
          <div>
            <h1 className="text-lg font-bold text-[#f9fafb]">瑞幸点单</h1>
            <p className="text-xs text-[#6b7280]">通过 MCP 接口在线点单</p>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-[#e5e7eb] mb-1.5">API Token</label>
            <input
              type="password"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="粘贴你的 API Token"
              className="w-full px-3 py-2.5 text-sm lg-input rounded-lg focus:outline-none focus:border-gray-400 focus:bg-[#181b22] transition-colors"
              onKeyDown={(e) => e.key === 'Enter' && handleSaveToken()}
            />
          </div>

          <button
            onClick={handleSaveToken}
            disabled={!tokenInput.trim()}
            className="w-full py-2.5 bg-gray-900 text-white text-sm font-medium rounded-lg hover:bg-gray-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors active:translate-y-px"
          >
            开始点单
          </button>

          <div className="pt-2 border-t border-[#23272f]">
            <a
              href="https://open.lkcoffee.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-[#9ca3af] hover:text-[#e5e7eb] transition-colors"
            >
              前往瑞幸开放平台获取 Token
              <ExternalLinkIcon size={12} />
            </a>
          </div>
        </div>
      </div>
    </div>
  );

  const renderShopList = () => (
    <div className="max-w-2xl mx-auto px-4 py-4">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-lg font-bold text-[#f9fafb]">选择门店</h2>
          <p className="text-xs text-[#6b7280] mt-0.5">
            {locationLabel ? `${locationLabel} · ` : ''}
            {location ? `${location.lng.toFixed(3)}, ${location.lat.toFixed(3)}` : '正在获取位置...'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={tryBrowserGPS}
            disabled={loading}
            className="flex items-center gap-1 px-2.5 py-1.5 text-xs text-[#9ca3af] bg-[#23272f] rounded-lg hover:bg-[#2d323c] disabled:opacity-50 transition-colors"
            title="使用 GPS 精确定位"
          >
            <LocationIcon size={14} />
            <span>GPS</span>
          </button>
          <button
            onClick={handleLogout}
            className="text-xs text-[#6b7280] hover:text-[#9ca3af] transition-colors"
          >
            切换账号
          </button>
        </div>
      </div>

      {/* City Picker */}
      <div className="mb-4">
        <div className="flex items-center gap-2 mb-2">
          <MapPinIcon size={14} />
          <span className="text-xs font-medium text-[#9ca3af]">选择城市</span>
          {geoFailed && (
            <span className="text-[10px] text-[#6b7280] bg-[#23272f] px-1.5 py-0.5 rounded">
              定位不可用，请手动选择
            </span>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {CITY_PRESETS.map((city) => (
            <button
              key={city.name}
              onClick={() => selectCity(city)}
              className={`
                px-3 py-1.5 text-xs rounded-lg border transition-all
                ${locationLabel === city.name
                  ? 'bg-gray-900 text-white border-gray-900'
                  : 'bg-[#181b22] text-[#9ca3af] border-[#2d323c] hover:border-gray-400'
                }
              `}
            >
              {city.name}
            </button>
          ))}
        </div>
      </div>

      {/* Search */}
      <div className="relative mb-4">
        <div className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6b7280]">
          <SearchIcon size={16} />
        </div>
        <input
          type="text"
          value={shopSearch}
          onChange={(e) => setShopSearch(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && shopSearch.trim()) {
              fetchShops(shopSearch.trim());
            }
          }}
          placeholder="搜索门店名称（如：望京、三里屯）..."
          className="w-full pl-9 pr-16 py-2.5 text-sm bg-[#181b22] border border-[#2d323c] rounded-lg focus:outline-none focus:border-gray-400 transition-colors"
        />
        <button
          onClick={() => fetchShops(shopSearch.trim() || undefined)}
          disabled={!location || loading}
          className="absolute right-1.5 top-1/2 -translate-y-1/2 px-3 py-1.5 text-xs bg-gray-900 text-white rounded-md hover:bg-gray-800 disabled:opacity-40 transition-colors"
        >
          搜索
        </button>
      </div>

      {/* Shop List */}
      {!location ? (
        <div className="text-center py-12">
          <div className="text-[#6b7280] mb-3">
            <MapPinIcon size={36} />
          </div>
          <p className="text-sm text-[#6b7280]">请选择上方城市以查找门店</p>
        </div>
      ) : loading && shops.length === 0 ? (
        <div className="flex items-center justify-center py-12">
          <div className="w-5 h-5 border-2 border-[#2d323c] border-t-gray-900 rounded-full animate-spin" />
          <span className="ml-2 text-sm text-[#6b7280]">加载门店...</span>
        </div>
      ) : shops.length === 0 ? (
        <div className="text-center py-12">
          <div className="text-[#6b7280] mb-3">
            <StoreIcon size={36} />
          </div>
          <p className="text-sm text-[#6b7280] mb-2">
            {shopSearch ? `在${locationLabel || '当前区域'}未找到"${shopSearch}"相关门店` : `${locationLabel || '当前区域'}暂无门店`}
          </p>
          <p className="text-xs text-[#6b7280]">尝试切换城市或搜索其他关键词</p>
        </div>
      ) : (
        <div className="space-y-2">
          {shops.map((shop) => (
            <button
              key={shop.deptId}
              onClick={() => handleSelectShop(shop)}
              className="w-full text-left lg-card rounded-xl p-4 hover:border-[#2d323c] hover:shadow-sm transition-all group"
            >
              <div className="flex items-start justify-between">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-[#f9fafb] truncate">{shop.deptName}</span>
                    <span className="text-[10px] text-[#6b7280] flex-shrink-0">{shop.number}</span>
                  </div>
                  <div className="flex items-center gap-1 mt-1.5 text-xs text-[#6b7280]">
                    <MapPinIcon size={12} />
                    <span className="truncate">{shop.address}</span>
                  </div>
                  <div className="flex items-center gap-3 mt-2 text-xs text-[#6b7280]">
                    <span className="flex items-center gap-1">
                      <ClockIcon size={11} />
                      {shop.workTimeStart}-{shop.workTimeEnd}
                    </span>
                    {shop.distance > 0 && (
                      <span>{shop.distance.toFixed(1)}km</span>
                    )}
                  </div>
                </div>
                <div className="ml-3 text-[#6b7280] group-hover:text-[#9ca3af] transition-colors">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );

  const renderBrowse = () => (
    <div className="max-w-3xl mx-auto px-4 py-4">
      {/* Header */}
      <div className="flex items-center gap-3 mb-4">
        <button
          onClick={() => { setStep('shop'); setSelectedShop(null); }}
          className="p-1.5 rounded-lg hover:bg-[#23272f] transition-colors text-[#9ca3af]"
        >
          <ArrowLeftIcon size={18} />
        </button>
        <div className="flex-1 min-w-0">
          <h2 className="text-base font-bold text-[#f9fafb] truncate">{selectedShop?.deptName}</h2>
          <p className="text-xs text-[#6b7280] truncate">{selectedShop?.address}</p>
        </div>
        {cartCount > 0 && (
          <button
            onClick={() => setStep('cart')}
            className="relative p-2 rounded-lg hover:bg-[#23272f] transition-colors text-[#9ca3af]"
          >
            <CartIcon size={20} />
            <span className="absolute -top-0.5 -right-0.5 w-4.5 h-4.5 bg-gray-900 text-white text-[10px] font-bold rounded-full flex items-center justify-center min-w-[18px]">
              {cartCount}
            </span>
          </button>
        )}
      </div>

      {/* Search */}
      <div className="relative mb-4">
        <div className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6b7280]">
          <SearchIcon size={16} />
        </div>
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => handleSearchChange(e.target.value)}
          placeholder="搜索饮品，如：拿铁、美式、生椰..."
          className="w-full pl-9 pr-3 py-2.5 text-sm bg-[#181b22] border border-[#2d323c] rounded-lg focus:outline-none focus:border-gray-400 transition-colors"
        />
      </div>

      {/* Products */}
      {loading ? (
        <div className="flex items-center justify-center py-12">
          <div className="w-5 h-5 border-2 border-[#2d323c] border-t-gray-900 rounded-full animate-spin" />
          <span className="ml-2 text-sm text-[#6b7280]">搜索中...</span>
        </div>
      ) : products.length === 0 ? (
        <div className="text-center py-16">
          <div className="text-[#6b7280] mb-3">
            <CoffeeIcon size={40} />
          </div>
          <p className="text-sm text-[#6b7280]">
            {searchQuery ? '未找到相关饮品' : '输入关键词搜索饮品'}
          </p>
          <div className="flex flex-wrap justify-center gap-2 mt-4">
            {['拿铁', '美式', '生椰', '瑞纳冰', '果汁'].map(tag => (
              <button
                key={tag}
                onClick={() => { setSearchQuery(tag); searchProducts(tag); }}
                className="px-3 py-1.5 text-xs bg-[#23272f] text-[#9ca3af] rounded-full hover:bg-[#2d323c] transition-colors"
              >
                {tag}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {products.map((product) => (
            <button
              key={product.productId}
              onClick={() => handleSelectProduct(product)}
              className="text-left lg-soft rounded-xl p-3 hover:border-[#2d323c] hover:shadow-sm transition-all group"
            >
              <div className="flex gap-3">
                {product.pictureUrl ? (
                  <img
                    src={product.pictureUrl}
                    alt={product.productName}
                    className="w-20 h-20 rounded-lg object-cover bg-[#0f1117] flex-shrink-0"
                  />
                ) : (
                  <div className="w-20 h-20 rounded-lg bg-[#0f1117] flex items-center justify-center flex-shrink-0">
                    <CoffeeIcon size={24} />
                  </div>
                )}
                <div className="flex-1 min-w-0 py-0.5">
                  <div className="flex items-start gap-1.5">
                    <h3 className="text-sm font-medium text-[#f9fafb] truncate">{product.productName}</h3>
                    {product.tags && product.tags.length > 0 && (
                      <span className="flex-shrink-0 px-1.5 py-0.5 text-[10px] bg-gray-900 text-white rounded-full">
                        {product.tags[0]}
                      </span>
                    )}
                  </div>
                  <div className="flex items-baseline gap-2 mt-2">
                    <span className="text-base font-bold text-[#f9fafb]">
                      <span className="text-xs font-normal text-[#6b7280] mr-0.5">&yen;</span>
                      {product.estimatePrice}
                    </span>
                    {product.initialPrice !== product.estimatePrice && (
                      <span className="text-xs text-[#6b7280] line-through">&yen;{product.initialPrice}</span>
                    )}
                  </div>
                  <div className="mt-2 text-xs text-[#6b7280]">
                    点击选择规格
                  </div>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {/* Floating Cart Button */}
      {cartCount > 0 && (
        <div className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-30">
          <button
            onClick={() => setStep('cart')}
            className="flex items-center gap-3 px-5 py-3 bg-gray-900 text-white rounded-full shadow-lg hover:bg-gray-800 transition-colors"
          >
            <CartIcon size={18} />
            <span className="text-sm font-medium">{cartCount} 杯</span>
            <span className="w-px h-4 bg-gray-600" />
            <span className="text-sm font-bold">&yen;{cartTotal}</span>
          </button>
        </div>
      )}
    </div>
  );

  const renderCustomize = () => {
    if (!selectedProduct) return null;

    return (
      <ProductCustomizer
        product={selectedProduct}
        onBack={() => { setStep('browse'); setSelectedProduct(null); }}
        onAdd={handleAddToCart}
      />
    );
  };

  const renderCart = () => (
    <div className="max-w-2xl mx-auto px-4 py-4">
      <div className="flex items-center gap-3 mb-4">
        <button
          onClick={() => setStep('browse')}
          className="p-1.5 rounded-lg hover:bg-[#23272f] transition-colors text-[#9ca3af]"
        >
          <ArrowLeftIcon size={18} />
        </button>
        <h2 className="text-base font-bold text-[#f9fafb]">购物车</h2>
        <span className="text-xs text-[#6b7280]">{cartCount} 杯</span>
      </div>

      {cart.length === 0 ? (
        <div className="text-center py-16 text-sm text-[#6b7280]">
          购物车是空的
        </div>
      ) : (
        <>
          <div className="space-y-2 mb-4">
            {cart.map((item, index) => {
              const attrDesc = Array.from(item.selectedAttrs.values())
                .map(a => a.attributeName)
                .join(' / ');
              return (
                <div key={index} className="lg-soft rounded-xl p-3 flex items-center gap-3">
                  {item.product.pictureUrl ? (
                    <img
                      src={item.product.pictureUrl}
                      alt={item.product.productName}
                      className="w-14 h-14 rounded-lg object-cover bg-[#0f1117]"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-lg bg-[#0f1117] flex items-center justify-center">
                      <CoffeeIcon size={20} />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <h4 className="text-sm font-medium text-[#f9fafb] truncate">{item.product.productName}</h4>
                    <p className="text-xs text-[#6b7280] mt-0.5">{attrDesc}</p>
                    <div className="flex items-center gap-2 mt-1.5">
                      <span className="text-sm font-bold text-[#f9fafb]">&yen;{item.product.estimatePrice * item.quantity}</span>
                      <span className="text-xs text-[#6b7280]">x{item.quantity}</span>
                    </div>
                  </div>
                  <button
                    onClick={() => handleRemoveFromCart(index)}
                    className="p-2 text-[#6b7280] hover:text-red-500 transition-colors"
                  >
                    <TrashIcon size={16} />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Summary */}
          <div className="lg-card rounded-xl p-4 mb-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-[#9ca3af]">门店</span>
              <span className="text-sm text-[#f9fafb]">{selectedShop?.deptName}</span>
            </div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-[#9ca3af]">商品总计</span>
              <span className="text-sm text-[#f9fafb]">{cartCount} 杯</span>
            </div>
            <div className="border-t border-[#23272f] pt-2 mt-2 flex items-center justify-between">
              <span className="text-sm font-medium text-[#f9fafb]">合计</span>
              <span className="text-lg font-bold text-[#f9fafb]">&yen;{cartTotal}</span>
            </div>
          </div>

          <button
            onClick={handlePreviewOrder}
            disabled={loading}
            className="w-full py-3 bg-gray-900 text-white text-sm font-medium rounded-lg hover:bg-gray-800 disabled:opacity-50 transition-colors active:translate-y-px"
          >
            {loading ? '处理中...' : '预览订单'}
          </button>
        </>
      )}
    </div>
  );

  const renderPreview = () => (
    <div className="max-w-2xl mx-auto px-4 py-4">
      <div className="flex items-center gap-3 mb-4">
        <button
          onClick={() => setStep('cart')}
          className="p-1.5 rounded-lg hover:bg-[#23272f] transition-colors text-[#9ca3af]"
        >
          <ArrowLeftIcon size={18} />
        </button>
        <h2 className="text-base font-bold text-[#f9fafb]">确认订单</h2>
      </div>

      {orderPreview && (
        <>
          {/* Shop Info */}
          <div className="lg-card rounded-xl p-4 mb-3">
            <div className="flex items-center gap-2 mb-2">
              <StoreIcon size={16} />
              <span className="text-sm font-medium text-[#f9fafb]">{orderPreview.shopInfo.deptName}</span>
            </div>
            <p className="text-xs text-[#6b7280]">{orderPreview.shopInfo.address}</p>
            {orderPreview.aboutTime > 0 && (
              <p className="text-xs text-[#9ca3af] mt-1.5">
                预计取餐：{new Date(orderPreview.aboutTime).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}
              </p>
            )}
          </div>

          {/* Products */}
          <div className="lg-card rounded-xl p-4 mb-3">
            <h3 className="text-sm font-medium text-[#f9fafb] mb-3">商品明细</h3>
            <div className="space-y-3">
              {orderPreview.productInfoList.map((item, idx) => (
                <div key={idx} className="flex items-center gap-3">
                  {item.breviaryPicUrl ? (
                    <img src={item.breviaryPicUrl} alt={item.name} className="w-12 h-12 rounded-lg object-cover bg-[#0f1117]" />
                  ) : (
                    <div className="w-12 h-12 rounded-lg bg-[#0f1117] flex items-center justify-center">
                      <CoffeeIcon size={16} />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-sm text-[#f9fafb] truncate">{item.name}</p>
                    <p className="text-xs text-[#6b7280]">{item.additionDesc} x{item.amount}</p>
                  </div>
                  <span className="text-sm font-medium text-[#f9fafb]">&yen;{item.estimateTotalPrice}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Price Summary */}
          <div className="lg-card rounded-xl p-4 mb-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-[#9ca3af]">商品总价</span>
              <span className="text-sm text-[#f9fafb]">&yen;{orderPreview.totalInitialPrice}</span>
            </div>
            {orderPreview.privilegeMoney > 0 && (
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm text-[#9ca3af]">优惠</span>
                <span className="text-sm text-green-400">-&yen;{orderPreview.privilegeMoney}</span>
              </div>
            )}
            <div className="border-t border-[#23272f] pt-2 mt-2 flex items-center justify-between">
              <span className="text-sm font-medium text-[#f9fafb]">实付金额</span>
              <span className="text-lg font-bold text-[#f9fafb]">&yen;{orderPreview.discountPrice}</span>
            </div>
          </div>

          <button
            onClick={handleCreateOrder}
            disabled={loading}
            className="w-full py-3 bg-gray-900 text-white text-sm font-medium rounded-lg hover:bg-gray-800 disabled:opacity-50 transition-colors active:translate-y-px"
          >
            {loading ? '提交中...' : `提交订单 · ¥${orderPreview.discountPrice}`}
          </button>
        </>
      )}
    </div>
  );

  const renderOrdered = () => (
    <div className="max-w-md mx-auto px-4 py-8">
      <div className="lg-card rounded-xl p-6 text-center">
        <div className="w-14 h-14 rounded-full bg-gray-900 flex items-center justify-center mx-auto mb-4">
          <CheckIcon size={28} />
        </div>
        <h2 className="text-lg font-bold text-[#f9fafb] mb-1">订单已提交</h2>
        <p className="text-sm text-[#6b7280] mb-4">请在瑞幸 App 或小程序中完成支付</p>

        {orderResult && (
          <div className="lg-soft rounded-lg p-3 mb-4 text-left">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs text-[#9ca3af]">订单号</span>
              <span className="text-xs font-mono text-[#e5e7eb]">{orderResult.orderIdStr}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#9ca3af]">应付金额</span>
              <span className="text-sm font-bold text-[#f9fafb]">&yen;{orderResult.discountPrice}</span>
            </div>
          </div>
        )}

        {orderResult?.payOrderQrCodeUrl && (
          <div className="mb-4">
            <p className="text-xs text-[#6b7280] mb-2">支付二维码</p>
            <a
              href={orderResult.payOrderQrCodeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm text-[#9ca3af] hover:text-[#f9fafb] underline transition-colors"
            >
              打开支付链接
              <ExternalLinkIcon size={12} />
            </a>
          </div>
        )}

        <div className="flex gap-2">
          <button
            onClick={() => { setStep('browse'); setOrderResult(null); }}
            className="flex-1 py-2.5 bg-[#23272f] text-[#e5e7eb] text-sm font-medium rounded-lg hover:bg-[#2d323c] transition-colors"
          >
            继续点单
          </button>
          <button
            onClick={() => { setStep('shop'); setSelectedShop(null); setOrderResult(null); }}
            className="flex-1 py-2.5 bg-gray-900 text-white text-sm font-medium rounded-lg hover:bg-gray-800 transition-colors"
          >
            换一家店
          </button>
        </div>
      </div>
    </div>
  );

  const renderStep = () => {
    switch (step) {
      case 'token': return renderTokenSetup();
      case 'shop': return renderShopList();
      case 'browse': return renderBrowse();
      case 'customize': return renderCustomize();
      case 'cart': return renderCart();
      case 'preview': return renderPreview();
      case 'ordered': return renderOrdered();
      default: return null;
    }
  };

  return (
    <ResponsiveLayout user={null} title="瑞幸点单 - 方块社区">
      <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0">
        {/* Error Toast */}
        {error && (
          <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 max-w-sm w-full px-4">
            <div className="lg-soft rounded-xl p-3 flex items-start gap-2">
              <span className="text-red-500 text-xs mt-0.5 flex-shrink-0">!</span>
              <p className="text-sm text-[#e5e7eb] flex-1">{error}</p>
              <button onClick={() => setError(null)} className="text-[#6b7280] hover:text-[#9ca3af]">
                <XIcon size={14} />
              </button>
            </div>
          </div>
        )}

        {renderStep()}

        {!isDesktop && <BottomNavigation />}
      </div>
    </ResponsiveLayout>
  );
}

// ====== Product Customizer Component ======
function ProductCustomizer({
  product,
  onBack,
  onAdd,
}: {
  product: Product;
  onBack: () => void;
  onAdd: (product: Product, selectedAttrs: Map<number, ProductSubAttr>, quantity: number) => void;
}) {
  const [selectedAttrs, setSelectedAttrs] = useState<Map<number, ProductSubAttr>>(() => {
    const map = new Map<number, ProductSubAttr>();
    for (const attr of product.productAttrs) {
      const defaultSub = attr.productSubAttrs.find(s => s.selected) || attr.productSubAttrs[0];
      if (defaultSub) {
        map.set(attr.attributeId, defaultSub);
      }
    }
    return map;
  });
  const [quantity, setQuantity] = useState(1);

  const handleSelectAttr = (attrGroupId: number, subAttr: ProductSubAttr) => {
    setSelectedAttrs(prev => {
      const next = new Map(prev);
      next.set(attrGroupId, subAttr);
      return next;
    });
  };

  const extraPrice = Array.from(selectedAttrs.values()).reduce((sum, attr) => sum + (attr.price || 0), 0);
  const totalPrice = (product.estimatePrice + extraPrice) * quantity;

  return (
    <div className="max-w-2xl mx-auto px-4 py-4">
      {/* Header */}
      <div className="flex items-center gap-3 mb-4">
        <button
          onClick={onBack}
          className="p-1.5 rounded-lg hover:bg-[#23272f] transition-colors text-[#9ca3af]"
        >
          <ArrowLeftIcon size={18} />
        </button>
        <h2 className="text-base font-bold text-[#f9fafb]">选择规格</h2>
      </div>

      {/* Product Info */}
      <div className="lg-card rounded-xl p-4 mb-4">
        <div className="flex gap-4">
          {product.pictureUrl ? (
            <img
              src={product.pictureUrl}
              alt={product.productName}
              className="w-24 h-24 rounded-xl object-cover bg-[#0f1117]"
            />
          ) : (
            <div className="w-24 h-24 rounded-xl bg-[#0f1117] flex items-center justify-center">
              <CoffeeIcon size={32} />
            </div>
          )}
          <div className="flex-1">
            <h3 className="text-base font-bold text-[#f9fafb]">{product.productName}</h3>
            {product.tags && product.tags.length > 0 && (
              <div className="flex gap-1 mt-1">
                {product.tags.map(tag => (
                  <span key={tag} className="px-1.5 py-0.5 text-[10px] bg-[#23272f] text-[#9ca3af] rounded-full">{tag}</span>
                ))}
              </div>
            )}
            <div className="flex items-baseline gap-2 mt-2">
              <span className="text-lg font-bold text-[#f9fafb]">&yen;{product.estimatePrice}</span>
              {product.initialPrice !== product.estimatePrice && (
                <span className="text-xs text-[#6b7280] line-through">&yen;{product.initialPrice}</span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Attributes */}
      <div className="space-y-3 mb-4">
        {product.productAttrs.map((attr) => (
          <div key={attr.attributeId} className="lg-card rounded-xl p-4">
            <h4 className="text-sm font-medium text-[#f9fafb] mb-2.5">{attr.attributeName}</h4>
            <div className="flex flex-wrap gap-2">
              {attr.productSubAttrs.map((sub) => {
                const isSelected = selectedAttrs.get(attr.attributeId)?.attributeId === sub.attributeId;
                const isDisabled = sub.canSelected === 0;
                return (
                  <button
                    key={sub.attributeId}
                    onClick={() => !isDisabled && handleSelectAttr(attr.attributeId, sub)}
                    disabled={isDisabled}
                    className={`
                      px-3.5 py-2 text-sm rounded-lg border transition-all
                      ${isSelected
                        ? 'bg-gray-900 text-white border-gray-900'
                        : isDisabled
                          ? 'bg-[#0f1117] text-[#6b7280] border-[#23272f] cursor-not-allowed'
                          : 'bg-[#181b22] text-[#e5e7eb] border-[#2d323c] hover:border-gray-400'
                      }
                    `}
                  >
                    {sub.attributeName}
                    {sub.price > 0 && (
                      <span className={`ml-1 text-xs ${isSelected ? 'text-[#6b7280]' : 'text-[#6b7280]'}`}>
                        +&yen;{sub.price}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Quantity */}
      <div className="lg-card rounded-xl p-4 mb-6">
        <div className="flex items-center justify-between">
          <span className="text-sm font-medium text-[#f9fafb]">数量</span>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setQuantity(q => Math.max(1, q - 1))}
              disabled={quantity <= 1}
              className="w-8 h-8 rounded-lg border border-[#2d323c] flex items-center justify-center text-[#9ca3af] hover:border-gray-400 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            >
              <MinusIcon size={14} />
            </button>
            <span className="text-sm font-bold text-[#f9fafb] w-6 text-center">{quantity}</span>
            <button
              onClick={() => setQuantity(q => Math.min(10, q + 1))}
              disabled={quantity >= 10}
              className="w-8 h-8 rounded-lg border border-[#2d323c] flex items-center justify-center text-[#9ca3af] hover:border-gray-400 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            >
              <PlusIcon size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Add to Cart Button */}
      <div className="sticky bottom-20 lg:bottom-4">
        <button
          onClick={() => onAdd(product, selectedAttrs, quantity)}
          className="w-full py-3 bg-gray-900 text-white text-sm font-medium rounded-lg hover:bg-gray-800 transition-colors active:translate-y-px flex items-center justify-center gap-2"
        >
          <CartIcon size={16} />
          <span>加入购物车</span>
          <span className="w-px h-4 bg-gray-600" />
          <span className="font-bold">&yen;{totalPrice}</span>
        </button>
      </div>
    </div>
  );
}
