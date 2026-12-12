'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import { 
  ArrowLeft, 
  Check, 
  Crown, 
  Shield, 
  Zap, 
  Clock,
  Lock,
  Sparkles
} from 'lucide-react';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

interface ChannelData {
  id: number;
  name: string;
  description?: string;
  memberFee?: number;
}

interface MembershipData {
  id: number;
  channelId: number;
  userId: number;
  tierId: number;
  tierName: string;
  tierLevel: number;
  startDate: string;
  expiredAt: string;
  privileges: {
    canAccessBoards: boolean;
    canAccessChats: boolean;
    canVoice: boolean;
    discountRate: number;
    muteImmunity: boolean;
    prioritySupport: boolean;
    customTitle: boolean;
  };
}

interface MemberTier {
  id: number;
  name: string;
  tierLevel: number;
  price: number;
  originalPrice: number;
  badgeIcon: string;
  badgeColor: string;
  canVoice: boolean;
  canAccessBoards: boolean;
  canAccessChats: boolean;
  discountRate: number;
  muteImmunity: boolean;
  prioritySupport: boolean;
  customTitle: boolean;
  isActive: boolean;
}

export default function MembershipPage({ params }: { params: Promise<{ id: string }> }) {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [channelId, setChannelId] = useState<number | null>(null);
  const [channel, setChannel] = useState<ChannelData | null>(null);
  const [currentMembership, setCurrentMembership] = useState<MembershipData | null>(null);
  const [tiers, setTiers] = useState<MemberTier[]>([]);
  const [selectedTier, setSelectedTier] = useState<MemberTier | null>(null);
  const [loading, setLoading] = useState(true);
  const [purchaseLoading, setPurchaseLoading] = useState(false);
  const [purchasePreview, setPurchasePreview] = useState<any>(null);
  const [durationMonths, setDurationMonths] = useState(1);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      setUser(JSON.parse(userStr));
    }
  }, []);

  useEffect(() => {
    if (!user?.id) return;
    const init = async () => {
      try {
        const resolvedParams = await params;
        const idNum = parseInt(resolvedParams.id);
        setChannelId(idNum);

        // 获取频道信息
        const channelRes = await fetch(`/api/channel-pro/${idNum}?userId=${user.id}`);
        if (channelRes.ok) {
          const channelData = await channelRes.json();
          if (channelData.success) {
            setChannel({
              id: channelData.channel.id,
              name: channelData.channel.name,
              description: channelData.channel.description,
              memberFee: channelData.channel.settings?.member_price
            });
          }
        }

        // 获取会员等级
        const tiersRes = await fetch(`/api/channel-pro/${idNum}/member-tiers`);
        if (tiersRes.ok) {
          const tiersData = await tiersRes.json();
          setTiers(tiersData.tiers || []);
        }

        // 获取当前会员状态
        const membershipRes = await fetch(`/api/channel-pro/${idNum}/user-tier?userId=${user.id}`);
        if (membershipRes.ok) {
          const membershipData = await membershipRes.json();
          setCurrentMembership(membershipData.membership);
        }
      } catch (error) {
        console.error('初始化失败:', error);
      } finally {
        setLoading(false);
      }
    };
    init();
  }, [user?.id, params]);

  // 选择等级后加载购买预览
  useEffect(() => {
    if (!selectedTier || !channelId || !user?.id) return;
    const loadPreview = async () => {
      try {
        const res = await fetch(
          `/api/channel-pro/${channelId}/membership/buy?userId=${user.id}&tierId=${selectedTier.id}&durationMonths=${durationMonths}`
        );
        if (res.ok) {
          const data = await res.json();
          setPurchasePreview(data.preview);
        }
      } catch (e) {
        console.error('加载购买预览失败:', e);
      }
    };
    loadPreview();
  }, [selectedTier, channelId, user?.id, durationMonths]);

  const handlePurchase = async () => {
    if (!selectedTier || !channelId || !user?.id) return;

    // 检查是否降级购买
    if (currentMembership && selectedTier.tierLevel < currentMembership.tierLevel) {
      alert('不能购买低于当前等级的会员');
      return;
    }

    setPurchaseLoading(true);

    try {
      const res = await fetch(`/api/channel-pro/${channelId}/membership/buy`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          tierId: selectedTier.id,
          durationMonths,
        }),
      });

      const data = await res.json();

      if (data.success) {
        alert(`会员开通成功！有效期至 ${new Date(data.membership.expiredAt).toLocaleDateString('zh-CN')}`);
        // 刷新会员状态
        const membershipRes = await fetch(`/api/channel-pro/${channelId}/user-tier?userId=${user.id}`);
        if (membershipRes.ok) {
          const membershipData = await membershipRes.json();
          setCurrentMembership(membershipData.membership);
        }
        setSelectedTier(null);
        setPurchasePreview(null);
      } else {
        alert(data.error || '开通失败');
      }
    } catch (error) {
      console.error('开通会员失败:', error);
      alert('开通失败，请稍后重试');
    } finally {
      setPurchaseLoading(false);
    }
  };

  const formatPrice = (price: number) => {
    return price.toLocaleString();
  };

  const formatDate = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleDateString('zh-CN', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
    } catch {
      return dateStr;
    }
  };

  const getRemainingDays = (dateStr: string) => {
    const expireDate = new Date(dateStr);
    const now = new Date();
    const diffMs = expireDate.getTime() - now.getTime();
    return Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-black text-white flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-white border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-sm text-[#6b7280]">加载中</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-black text-white flex flex-col items-center justify-center p-4">
        <Lock size={32} className="mb-3 text-[#9ca3af]" />
        <p className="text-[#6b7280] mb-4">请先登录</p>
        <button
          onClick={() => router.push('/home')}
          className="px-4 py-2 bg-[#181b22] text-black text-sm font-medium rounded-lg"
        >
          返回首页
        </button>
      </div>
    );
  }

  if (!channel) {
    return (
      <div className="min-h-screen bg-black text-white flex flex-col items-center justify-center p-4">
        <p className="text-[#6b7280] mb-4">频道不存在</p>
        <button
          onClick={() => router.back()}
          className="px-4 py-2 bg-[#181b22] text-black text-sm font-medium rounded-lg"
        >
          返回
        </button>
      </div>
    );
  }

  return (
    <ResponsiveLayout user={user} title="频道会员" showRightPanel={false}>
    <div className="min-h-screen bg-black text-white pb-20 lg:pb-0">
      {/* 头部导航 */}
      <header className="sticky top-0 z-50 lg-topbar">
        <div className="max-w-2xl mx-auto px-4 py-4">
          <div className="flex items-center gap-4">
            <button
              onClick={() => router.back()}
              className="p-2 hover:bg-[#181b22]/10 rounded-lg transition-colors"
            >
              <ArrowLeft size={20} />
            </button>
            <h1 className="text-lg font-semibold">会员中心</h1>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-8 space-y-8">
        {/* 频道信息 */}
        <section className="text-center space-y-2">
          <h2 className="text-2xl font-semibold">{channel.name}</h2>
          {channel.description && (
            <p className="text-sm text-[#6b7280]">{channel.description}</p>
          )}
        </section>

        {/* 当前会员状态 */}
        {currentMembership ? (
          <section className="lg-soft rounded-2xl p-6 text-black">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-full bg-[#23272f] flex items-center justify-center text-2xl">
                {currentMembership.privileges.customTitle ? '👑' : currentMembership.privileges.muteImmunity ? '⭐' : '•'}
              </div>
              <div>
                <h3 className="font-semibold text-lg">{currentMembership.tierName}</h3>
                <div className="flex items-center gap-2">
                  <p className="text-sm text-[#9ca3af]">等级 {currentMembership.tierLevel}</p>
                  <span className="text-xs text-green-400 bg-green-500/10 px-2 py-0.5 rounded-full">
                    {getRemainingDays(currentMembership.expiredAt)} 天后到期
                  </span>
                </div>
              </div>
            </div>

            {/* 权益标签 */}
            <div className="flex flex-wrap gap-2 mb-4">
              {currentMembership.privileges.canAccessBoards && (
                <span className="px-3 py-1.5 bg-[#23272f] rounded-lg text-sm font-medium flex items-center gap-1.5">
                  <Check size={14} className="text-green-400" />
                  专属板块
                </span>
              )}
              {currentMembership.privileges.canAccessChats && (
                <span className="px-3 py-1.5 bg-[#23272f] rounded-lg text-sm font-medium flex items-center gap-1.5">
                  <Check size={14} className="text-green-400" />
                  专属群聊
                </span>
              )}
              {currentMembership.privileges.canVoice && (
                <span className="px-3 py-1.5 bg-[#23272f] rounded-lg text-sm font-medium flex items-center gap-1.5">
                  <Check size={14} className="text-green-400" />
                  语音发言
                </span>
              )}
              {currentMembership.privileges.muteImmunity && (
                <span className="px-3 py-1.5 bg-amber-500/15 rounded-lg text-sm font-medium flex items-center gap-1.5">
                  <Shield size={14} className="text-amber-400" />
                  禁言豁免
                </span>
              )}
              {currentMembership.privileges.prioritySupport && (
                <span className="px-3 py-1.5 bg-blue-500/15 rounded-lg text-sm font-medium flex items-center gap-1.5">
                  <Zap size={14} className="text-blue-400" />
                  优先客服
                </span>
              )}
              {currentMembership.privileges.customTitle && (
                <span className="px-3 py-1.5 bg-purple-500/15 rounded-lg text-sm font-medium flex items-center gap-1.5">
                  <Sparkles size={14} className="text-purple-400" />
                  自定义头衔
                </span>
              )}
              {currentMembership.privileges.discountRate > 0 && (
                <span className="px-3 py-1.5 bg-[#23272f] rounded-lg text-sm font-medium">
                  {currentMembership.privileges.discountRate}%折扣
                </span>
              )}
            </div>

            <div className="pt-4 border-t border-[#23272f] text-sm text-[#9ca3af] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock size={14} />
                到期: {formatDate(currentMembership.expiredAt)}
              </div>
              {/* 续费按钮 */}
              <button
                onClick={() => {
                  const currentTier = tiers.find(t => t.id === currentMembership.tierId);
                  if (currentTier) setSelectedTier(currentTier);
                }}
                className="px-4 py-1.5 bg-black text-white text-sm rounded-lg hover:bg-gray-800"
              >
                续费
              </button>
            </div>
          </section>
        ) : (
          <section className="lg-soft rounded-2xl p-6 text-center">
            <Crown size={32} className="mx-auto mb-3 text-[#9ca3af]" />
            <p className="text-[#6b7280] text-sm">选择下方会员等级，开启专属特权</p>
          </section>
        )}

        {/* 购买时长选择 */}
        {selectedTier && (
          <section className="lg-soft rounded-2xl p-4">
            <h3 className="text-sm font-medium mb-3">选择时长</h3>
            <div className="flex gap-2">
              {[1, 3, 6, 12].map(months => (
                <button
                  key={months}
                  onClick={() => setDurationMonths(months)}
                  className={`flex-1 py-2 rounded-xl text-sm font-medium transition-all ${
                    durationMonths === months
                      ? 'bg-[#181b22] text-black'
                      : 'bg-[#181b22]/5 text-[#6b7280] hover:bg-[#181b22]/10'
                  }`}
                >
                  {months}月
                  {months >= 12 && <span className="block text-xs opacity-60">最划算</span>}
                </button>
              ))}
            </div>
          </section>
        )}

        {/* 会员等级选择 */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-semibold">选择会员等级</h3>
            <span className="text-xs text-[#6b7280]">按月订阅</span>
          </div>

          {tiers.length === 0 ? (
            <div className="lg-soft rounded-2xl p-8 text-center">
              <p className="text-[#6b7280]">该频道暂未配置会员等级</p>
            </div>
          ) : (
            <div className="space-y-3">
              {tiers.map((tier) => {
                const isCurrentTier = currentMembership?.tierId === tier.id;
                const isLowerTier = currentMembership && tier.tierLevel < currentMembership.tierLevel;
                const isSelected = selectedTier?.id === tier.id;

                return (
                  <div
                    key={tier.id}
                    onClick={() => !isLowerTier && setSelectedTier(tier)}
                    className={`
                      bg-[#181b22] text-black rounded-2xl p-5 cursor-pointer transition-all
                      ${isSelected ? 'ring-2 ring-white ring-offset-2 ring-offset-black' : 'hover:bg-[#181b22]/90'}
                      ${isLowerTier ? 'opacity-50 cursor-not-allowed' : ''}
                      ${isCurrentTier ? 'border-2 border-[#2d323c]' : ''}
                    `}
                  >
                    {/* 头部 */}
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-center gap-3">
                        <div
                          className="w-14 h-14 rounded-xl flex items-center justify-center text-3xl"
                          style={{ 
                            backgroundColor: tier.badgeColor ? `${tier.badgeColor}20` : '#f3f4f6',
                            color: tier.badgeColor || '#1a1a1a'
                          }}
                        >
                          {tier.badgeIcon || '⭐'}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="font-bold text-lg">{tier.name}</h4>
                            {isCurrentTier && (
                              <span className="px-2 py-0.5 bg-gray-900 text-white text-xs rounded-full font-medium">
                                当前
                              </span>
                            )}
                          </div>
                          <p className="text-sm text-[#6b7280]">等级 {tier.tierLevel}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        {tier.originalPrice > tier.price && (
                          <p className="text-sm text-[#6b7280] line-through">{formatPrice(tier.originalPrice)}🔥</p>
                        )}
                        <p className="text-2xl font-bold">{formatPrice(tier.price)}🔥</p>
                        <p className="text-xs text-[#6b7280]">/ 月</p>
                      </div>
                    </div>

                    {/* 权益 */}
                    <div className="grid grid-cols-2 gap-2">
                      {tier.canAccessBoards && (
                        <div className="flex items-center gap-2 text-sm">
                          <Check size={14} className="text-green-400" />
                          <span>专属板块</span>
                        </div>
                      )}
                      {tier.canAccessChats && (
                        <div className="flex items-center gap-2 text-sm">
                          <Check size={14} className="text-green-400" />
                          <span>专属群聊</span>
                        </div>
                      )}
                      {tier.canVoice && (
                        <div className="flex items-center gap-2 text-sm">
                          <Check size={14} className="text-green-400" />
                          <span>语音发言</span>
                        </div>
                      )}
                      {tier.discountRate > 0 && (
                        <div className="flex items-center gap-2 text-sm">
                          <Check size={14} className="text-green-400" />
                          <span>商店 {tier.discountRate}% 折扣</span>
                        </div>
                      )}
                      {tier.muteImmunity && (
                        <div className="flex items-center gap-2 text-sm font-medium">
                          <Shield size={14} className="text-amber-400" />
                          <span>禁言豁免</span>
                        </div>
                      )}
                      {tier.prioritySupport && (
                        <div className="flex items-center gap-2 text-sm font-medium">
                          <Zap size={14} className="text-blue-400" />
                          <span>优先客服</span>
                        </div>
                      )}
                      {tier.customTitle && (
                        <div className="flex items-center gap-2 text-sm font-medium">
                          <Sparkles size={14} className="text-purple-400" />
                          <span>自定义头衔</span>
                        </div>
                      )}
                    </div>

                    {isLowerTier && (
                      <div className="mt-4 pt-4 border-t border-[#23272f] text-xs text-[#6b7280] text-center">
                        不能购买低于当前等级的会员
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* 底部操作栏 */}
        {selectedTier && (
          <section className="sticky bottom-16 lg:bottom-0 bg-black/90 backdrop-blur-xl border-t border-white/10 -mx-4 px-4 py-4 z-30">
            <div className="max-w-2xl mx-auto">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <span className="text-sm text-[#6b7280]">{currentMembership ? '续费' : '已选择'}</span>
                  <span className="ml-2 font-semibold">{selectedTier.name}</span>
                  <span className="ml-1 text-sm text-[#6b7280]">x {durationMonths}个月</span>
                </div>
                <div className="text-right">
                  <span className="text-2xl font-bold">{formatPrice(selectedTier.price * durationMonths)}</span>
                  <span className="text-sm text-[#6b7280] ml-1">🔥</span>
                </div>
              </div>
              {purchasePreview && !purchasePreview.canAfford && (
                <p className="text-xs text-red-400 mb-2">
                  余额不足 (当前: {purchasePreview.userBalance}🔥)
                </p>
              )}
              <button
                onClick={handlePurchase}
                disabled={purchaseLoading || (purchasePreview && !purchasePreview.canAfford)}
                className="w-full py-3.5 bg-[#181b22] text-black font-semibold rounded-xl hover:bg-[#2d323c] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {purchaseLoading ? '开通中...' : 
                 purchasePreview && !purchasePreview.canAfford ? '余额不足' :
                 currentMembership?.tierId === selectedTier.id ? '确认续费' : '确认开通'}
              </button>
              <p className="text-xs text-[#6b7280] text-center mt-2">
                开通即表示同意会员服务条款 · 含10%平台手续费
              </p>
            </div>
          </section>
        )}
      </main>
    </div>
    </ResponsiveLayout>
  );
}
