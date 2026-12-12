'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter, useParams } from 'next/navigation';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import { BlueVIcon, RedVIcon, YellowVIcon, GoldVIcon } from '@/components/CertVIcons';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import {
  ChevronLeftIcon,
  SettingsIcon,
  UsersIcon,
  StarIcon,
  MessageSquareIcon,
  LayoutGridIcon,
  ShoppingBagIcon,
  HashIcon,
  LockIcon,
  FireIcon,
  StoreIcon,
  ZapIcon,
  ChevronRightIcon,
  ClockIcon,
  TrendingUpIcon,
  BookmarkIcon,
  EyeIcon,
  PlusIcon,
} from '@/components/icons';

// Cert Badge Component
function CertBadge({ certType, certText }: { certType?: string; certText?: string }) {
  if (!certType) return null;
  const icons: Record<string, React.ReactNode> = {
    blue: <BlueVIcon size={14} />,
    red: <RedVIcon size={14} />,
    yellow: <YellowVIcon size={14} />,
    gold: <GoldVIcon size={14} />
  };
  const typeNames: Record<string, string> = {
    blue: '蓝V', red: '红V', yellow: '黄V', gold: '金V'
  };
  const icon = icons[certType];
  const displayName = certText || typeNames[certType];
  if (!icon) return null;
  return (
    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 bg-gray-900 text-white text-[10px] rounded-full" title={displayName}>
      {icon}
      {displayName}
    </span>
  );
}

interface Board {
  id: number;
  name: string;
  description: string;
  is_member_only: boolean;
  parent_id: number | null;
}

interface Chat {
  id: number;
  name: string;
  is_member_only: boolean;
  parent_id: number | null;
  member_count?: number;
}

interface ShopItem {
  id: number;
  name: string;
  price: number;
  image_url: string | null;
  stock: number;
}

interface Channel {
  id: number;
  name: string;
  description: string;
  logo_url: string | null;
  background_url: string | null;
  version: string;
  member_count: number;
  owner_name: string;
  cert_type?: string;
  cert_text?: string;
  boards: Board[];
  chats: Chat[];
  is_joined: boolean;
  is_owner: boolean;
  is_admin: boolean;
  is_paid_member: boolean;
  user_fire_coins: number;
  userStatus: {
    isBlacklisted: boolean;
  };
  settings: {
    entry_mode: string;
    entry_price: number;
  };
  is_paused: boolean;
}

type TabType = 'boards' | 'chats' | 'shop';

export default function ChannelDetailPage() {
  const router = useRouter();
  const resolvedParams = useParams();
  const [user, setUser] = useState<any>(null);
  const [channel, setChannel] = useState<Channel | null>(null);
  const [loading, setLoading] = useState(true);
  const [joining, setJoining] = useState(false);
  const [activeTab, setActiveTab] = useState<TabType>('boards');
  const [shopItems, setShopItems] = useState<ShopItem[]>([]);
  const headerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (userStr) setUser(JSON.parse(userStr));
  }, []);

  useEffect(() => {
    if (resolvedParams.id) loadChannel();
  }, [resolvedParams.id, user?.id]);

  useEffect(() => {
    if (channel && activeTab === 'shop') loadShopItems();
  }, [channel, activeTab]);

  const loadChannel = async () => {
    try {
      const params = new URLSearchParams();
      if (user?.id) params.set('userId', user.id);
      const response = await fetch(`/api/channel-pro/${resolvedParams.id}?${params}`);
      const data = await response.json();
      if (data.success) {
        const ch = data.channel;
        setChannel({
          ...ch,
          is_joined: ch.userStatus?.isMember || false,
          is_owner: ch.userStatus?.role === 'owner' || false,
          is_admin: ch.userStatus?.isAdmin || false,
          is_paid_member: ch.userStatus?.isMemberPaid || false,
          user_fire_coins: ch.user_fire_coins || 0,
        });
      }
    } catch (error) {
      console.error('加载频道失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadShopItems = async () => {
    try {
      const response = await fetch(`/api/channel-pro/${resolvedParams.id}/shop?limit=4`);
      const data = await response.json();
      if (data.success) setShopItems(data.items || []);
    } catch (error) {
      console.error('加载商店商品失败:', error);
    }
  };

  const handleJoin = async () => {
    if (!user) { alert('请先登录'); return; }
    setJoining(true);
    try {
      const response = await fetch(`/api/channel-pro/${resolvedParams.id}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id })
      });
      const data = await response.json();
      if (data.success) {
        // 立即更新UI状态
        if (channel) {
          setChannel({
            ...channel,
            is_joined: true,
            member_count: (channel.member_count || 0) + 1,
          });
        }
        // 后台刷新完整数据
        loadChannel();
      } else {
        alert(data.error || '加入失败');
      }
    } catch (error) {
      alert('加入失败');
    } finally {
      setJoining(false);
    }
  };

  const handleShopClick = () => {
    router.push(`/channel-pro/${resolvedParams.id}/shop`);
  };

  const handleShopManageClick = () => {
    router.push(`/channel-pro/${resolvedParams.id}/shop/manage`);
  };

  const handleManageClick = () => {
    router.push(`/channel-pro/${resolvedParams.id}/manage`);
  };

  const handleChatClick = (chatId: number) => {
    router.push(`/channel-pro/${resolvedParams.id}/chat/${chatId}`);
  };

  if (loading) {
    return (
      <ResponsiveLayout user={user} title="频道" showRightPanel={false}>
        <div className="min-h-screen bg-[#0f1117]">
          <div className="h-48 bg-[#23272f] animate-pulse" />
          <div className="max-w-4xl mx-auto px-4 -mt-8">
            <div className="lg-soft rounded-xl p-5 animate-pulse">
              <div className="h-4 bg-[#23272f] rounded w-2/3 mb-3" />
              <div className="h-3 bg-[#0f1117] rounded w-full" />
            </div>
          </div>
        </div>
      </ResponsiveLayout>
    );
  }

  if (!channel) {
    return (
      <ResponsiveLayout user={user} title="频道" showRightPanel={false}>
        <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
          <div className="text-center">
            <p className="text-[#9ca3af] mb-4">频道不存在</p>
            <button onClick={() => router.push('/channel-pro')} className="text-sm text-[#f9fafb] font-medium">
              返回频道列表
            </button>
          </div>
        </div>
      </ResponsiveLayout>
    );
  }

  const isMember = channel.is_joined || channel.is_owner;
  const canManage = channel.is_owner || channel.is_admin;
  const isPaidMember = channel.is_paid_member;
  const userFireCoins = channel.user_fire_coins || 0;

  return (
    <ResponsiveLayout user={user} title={channel.name} showRightPanel={false}>
      <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0">
        {/* Hero Header */}
        <div
          ref={headerRef}
          className="relative h-44 lg:h-52 overflow-hidden"
          style={{
            background: channel.background_url
              ? `url(${channel.background_url}) center/cover`
              : 'linear-gradient(135deg, #1f2937, #111827)'
          }}
        >
          <div className="absolute inset-0 bg-gradient-to-b from-black/10 via-transparent to-black/60" />

          {/* Back button */}
          <button
            onClick={() => router.push('/channel-pro')}
            className="absolute top-4 left-4 z-10 w-9 h-9 bg-black/20 backdrop-blur-sm rounded-xl flex items-center justify-center hover:bg-black/30 transition-colors"
          >
            <ChevronLeftIcon size={20} className="text-white" />
          </button>

          {/* Manage button */}
          {canManage && (
            <button
              onClick={handleManageClick}
              className="absolute top-4 right-4 z-10 w-9 h-9 bg-black/20 backdrop-blur-sm rounded-xl flex items-center justify-center hover:bg-black/30 transition-colors"
            >
              <SettingsIcon size={18} className="text-white" />
            </button>
          )}

          {/* Bottom info overlay */}
          <div className="absolute bottom-4 left-4 right-4 z-10 flex items-end gap-3">
            <div className={`w-14 h-14 rounded-xl flex items-center justify-center flex-shrink-0 shadow-lg ${
              channel.version === 'pro_max'
                ? 'bg-gray-900 ring-2 ring-white/20'
                : 'bg-[#181b22]/20 backdrop-blur-sm border border-white/20'
            }`}>
              {channel.logo_url ? (
                <img src={channel.logo_url} alt="" className="w-full h-full rounded-xl object-cover" />
              ) : (
                <span className="text-xl font-bold text-white">
                  {channel.name.charAt(0).toUpperCase()}
                </span>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="font-bold text-white text-lg truncate drop-shadow-lg">{channel.name}</h1>
                {channel.version === 'pro_max' && (
                  <span className="flex items-center gap-0.5 px-1.5 py-0.5 bg-gray-900 text-white text-[10px] rounded-full font-medium">
                    <StarIcon size={9} className="text-yellow-400" />
                    MAX
                  </span>
                )}
                {channel.cert_type && (
                  <CertBadge certType={channel.cert_type} certText={channel.cert_text} />
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Info Card */}
        <div className="max-w-4xl mx-auto px-4 -mt-3 relative z-10">
          <div className="lg-card rounded-xl p-5">
            <p className="text-sm text-[#9ca3af] line-clamp-2 mb-3 leading-relaxed">
              {channel.description || '暂无简介'}
            </p>

            {/* Stats */}
            <div className="flex items-center gap-4 text-xs text-[#6b7280] mb-4">
              <span className="flex items-center gap-1">
                <UsersIcon size={12} />
                <span className="font-semibold text-[#e5e7eb]">{channel.member_count}</span> 成员
              </span>
              <span className="flex items-center gap-1">
                <LayoutGridIcon size={12} />
                <span className="font-semibold text-[#e5e7eb]">{channel.boards.length}</span> 板块
              </span>
              <span className="flex items-center gap-1">
                <MessageSquareIcon size={12} />
                <span className="font-semibold text-[#e5e7eb]">{channel.chats.length}</span> 群聊
              </span>
            </div>

            {/* Action Buttons */}
            <div className="flex gap-2">
              {isMember ? (
                <>
                  <button
                    onClick={handleShopClick}
                    className="flex-1 flex items-center justify-center gap-2 py-2.5 bg-gray-900 text-white rounded-xl font-medium hover:bg-gray-800 transition-colors"
                  >
                    <ShoppingBagIcon size={16} />
                    <span className="text-sm">频道商店</span>
                  </button>
                  <button
                    onClick={() => router.push(`/channel-pro/${resolvedParams.id}/membership`)}
                    className={`flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                      isPaidMember
                        ? 'bg-[#23272f] text-[#f9fafb] border border-[#2d323c]'
                        : 'bg-[#23272f] text-[#e5e7eb] border border-[#2d323c] hover:bg-[#2d323c]'
                    }`}
                  >
                    <StarIcon size={12} />
                    {isPaidMember ? '会员中心' : '开通会员'}
                  </button>
                  {canManage && (
                    <button
                      onClick={handleShopManageClick}
                      className="flex items-center justify-center px-3 py-2.5 bg-[#23272f] text-[#e5e7eb] rounded-xl border border-[#2d323c] hover:bg-[#2d323c] transition-colors"
                    >
                      <SettingsIcon size={14} />
                    </button>
                  )}
                </>
              ) : (
                <button
                  onClick={handleJoin}
                  disabled={joining || channel.userStatus.isBlacklisted || channel.is_paused}
                  className="flex-1 py-2.5 bg-gray-900 text-white rounded-xl font-medium disabled:bg-gray-300 disabled:cursor-not-allowed hover:bg-gray-800 transition-colors"
                >
                  {joining ? '加入中...' :
                    channel.is_paused ? '暂停加入' :
                    channel.userStatus.isBlacklisted ? '已被拉黑' :
                    channel.settings.entry_mode === 'free' ? '加入频道' :
                    `加入频道 (${channel.settings.entry_price} 火币)`
                  }
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Quick Actions (for members) */}
        {isMember && (
          <div className="max-w-4xl mx-auto px-4 mt-3">
            <div className="flex gap-2">
              <button
                onClick={() => router.push('/store')}
                className="flex-1 lg-soft rounded-xl p-3 flex items-center gap-3 hover:shadow-sm transition-all"
              >
                <div className="w-9 h-9 rounded-lg bg-[#23272f] flex items-center justify-center">
                  <FireIcon size={16} className="text-[#e5e7eb]" />
                </div>
                <div>
                  <div className="text-[11px] text-[#6b7280]">火币余额</div>
                  <div className="font-bold text-sm text-[#f9fafb]">{userFireCoins.toLocaleString()}</div>
                </div>
              </button>
              <button
                onClick={() => router.push(`/publish?channelId=${channel.id}`)}
                className="flex-1 lg-soft rounded-xl p-3 flex items-center gap-3 hover:shadow-sm transition-all"
              >
                <div className="w-9 h-9 rounded-lg bg-[#23272f] flex items-center justify-center">
                  <ZapIcon size={16} className="text-[#e5e7eb]" />
                </div>
                <div>
                  <div className="text-[11px] text-[#6b7280]">发帖</div>
                  <div className="font-medium text-sm text-[#e5e7eb]">在频道发布</div>
                </div>
              </button>
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="max-w-4xl mx-auto px-4 mt-4">
          <div className="flex bg-[#181b22] border border-[#2d323c] rounded-lg p-0.5 gap-0.5">
            {[
              { key: 'boards' as const, label: '板块', icon: LayoutGridIcon },
              { key: 'chats' as const, label: '群聊', icon: MessageSquareIcon },
              ...(isMember ? [{ key: 'shop' as const, label: '商店', icon: ShoppingBagIcon }] : []),
            ].map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => setActiveTab(key)}
                className={`flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 text-sm rounded-md font-medium transition-colors ${
                  activeTab === key
                    ? 'bg-gray-900 text-white'
                    : 'text-[#9ca3af] hover:text-[#e5e7eb]'
                }`}
              >
                <Icon size={14} />
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Tab Content */}
        <div className="max-w-4xl mx-auto px-4 mt-3">
          {/* Boards */}
          {activeTab === 'boards' && (
            <div className="space-y-2">
              {channel.boards.length === 0 ? (
                <div className="text-center py-16 bg-[#181b22] rounded-xl border border-[#23272f]">
                  <div className="w-14 h-14 mx-auto mb-3 rounded-xl bg-[#0f1117] flex items-center justify-center">
                    <LayoutGridIcon size={24} className="text-[#6b7280]" />
                  </div>
                  <p className="text-[#6b7280] text-sm mb-1">暂无板块</p>
                  {canManage && (
                    <button onClick={handleManageClick} className="text-sm text-[#f9fafb] font-medium hover:underline">
                      去创建板块
                    </button>
                  )}
                </div>
              ) : (
                channel.boards.filter(b => !b.parent_id).map((board) => (
                  <button
                    key={board.id}
                    onClick={() => router.push(`/channel-pro/${resolvedParams.id}/boards/${board.id}`)}
                    className="w-full p-4 bg-[#181b22] rounded-xl border border-[#23272f] text-left hover:shadow-sm hover:border-[#2d323c] transition-all group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 lg-input rounded-lg flex items-center justify-center group-hover:bg-[#23272f] transition-colors">
                        <HashIcon size={16} className="text-[#9ca3af]" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-sm text-[#f9fafb]">{board.name}</h3>
                          {board.is_member_only && (
                            <LockIcon size={12} className="text-[#6b7280]" />
                          )}
                        </div>
                        <p className="text-xs text-[#9ca3af] mt-0.5">{board.description || '暂无描述'}</p>
                      </div>
                      <ChevronRightIcon size={16} className="text-[#6b7280] group-hover:text-[#9ca3af] transition-colors" />
                    </div>

                    {/* Sub-boards */}
                    {channel.boards.filter(b => b.parent_id === board.id).length > 0 && (
                      <div className="mt-3 pl-13 flex flex-wrap gap-2">
                        {channel.boards.filter(b => b.parent_id === board.id).map((subBoard) => (
                          <span key={subBoard.id} className="flex items-center gap-1 text-xs text-[#9ca3af] bg-[#0f1117] px-2 py-1 rounded-md">
                            <HashIcon size={10} className="text-[#6b7280]" />
                            {subBoard.name}
                            {subBoard.is_member_only && <LockIcon size={10} className="text-[#6b7280]" />}
                          </span>
                        ))}
                      </div>
                    )}
                  </button>
                ))
              )}
            </div>
          )}

          {/* Chats */}
          {activeTab === 'chats' && (
            <div className="space-y-2">
              {channel.chats.length === 0 ? (
                <div className="text-center py-16 bg-[#181b22] rounded-xl border border-[#23272f]">
                  <div className="w-14 h-14 mx-auto mb-3 rounded-xl bg-[#0f1117] flex items-center justify-center">
                    <MessageSquareIcon size={24} className="text-[#6b7280]" />
                  </div>
                  <p className="text-[#6b7280] text-sm">暂无群聊</p>
                </div>
              ) : (
                channel.chats.filter(c => !c.parent_id).map((chat) => (
                  <button
                    key={chat.id}
                    onClick={() => handleChatClick(chat.id)}
                    className="w-full p-4 bg-[#181b22] rounded-xl border border-[#23272f] text-left hover:shadow-sm hover:border-[#2d323c] transition-all group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 lg-input rounded-lg flex items-center justify-center group-hover:bg-[#23272f] transition-colors">
                        <MessageSquareIcon size={16} className="text-[#9ca3af]" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-sm text-[#f9fafb]">{chat.name}</h3>
                          {chat.is_member_only && (
                            <LockIcon size={12} className="text-[#6b7280]" />
                          )}
                        </div>
                        <p className="text-xs text-[#9ca3af] mt-0.5">{chat.member_count || 0} 成员</p>
                      </div>
                      <ChevronRightIcon size={16} className="text-[#6b7280] group-hover:text-[#9ca3af] transition-colors" />
                    </div>

                    {/* Sub-chats */}
                    {channel.chats.filter(c => c.parent_id === chat.id).length > 0 && (
                      <div className="mt-3 pl-13 flex flex-wrap gap-2">
                        {channel.chats.filter(c => c.parent_id === chat.id).map((subChat) => (
                          <button
                            key={subChat.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleChatClick(subChat.id);
                            }}
                            className="flex items-center gap-1 text-xs text-[#9ca3af] bg-[#0f1117] px-2 py-1 rounded-md hover:bg-[#23272f] transition-colors"
                          >
                            <MessageSquareIcon size={10} className="text-[#6b7280]" />
                            {subChat.name}
                            {subChat.is_member_only && <LockIcon size={10} className="text-[#6b7280]" />}
                            <span className="text-[#6b7280]">({subChat.member_count || 0})</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </button>
                ))
              )}
            </div>
          )}

          {/* Shop */}
          {activeTab === 'shop' && isMember && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-[#23272f] flex items-center justify-center">
                    <ShoppingBagIcon size={16} className="text-[#e5e7eb]" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-[#f9fafb]">频道商店</h3>
                    <p className="text-[11px] text-[#6b7280]">使用火币兑换限定商品</p>
                  </div>
                </div>
                <button
                  onClick={handleShopClick}
                  className="text-sm text-[#f9fafb] font-medium hover:underline"
                >
                  查看全部
                </button>
              </div>

              {shopItems.length > 0 ? (
                <div className="grid grid-cols-2 gap-3">
                  {shopItems.map((item) => (
                    <button
                      key={item.id}
                      onClick={handleShopClick}
                      className="lg-card rounded-xl overflow-hidden hover:shadow-sm transition-all group"
                    >
                      <div className="aspect-square bg-[#0f1117] relative overflow-hidden">
                        {item.image_url ? (
                          <img src={item.image_url} alt={item.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <ShoppingBagIcon size={28} className="text-gray-200" />
                          </div>
                        )}
                        <div className="absolute bottom-2 right-2 px-2 py-1 bg-gray-900/80 backdrop-blur-sm rounded-md text-white text-xs font-medium flex items-center gap-1">
                          <FireIcon size={10} />
                          {item.price}
                        </div>
                      </div>
                      <div className="p-3">
                        <h4 className="font-medium text-[#f9fafb] text-sm truncate">{item.name}</h4>
                        <p className="text-xs text-[#6b7280] mt-0.5">
                          {item.stock > 0 ? `剩余 ${item.stock}` : '已售罄'}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="text-center py-12 bg-[#181b22] rounded-xl border border-[#23272f]">
                  <div className="w-14 h-14 mx-auto mb-3 rounded-xl bg-[#0f1117] flex items-center justify-center">
                    <ShoppingBagIcon size={24} className="text-[#6b7280]" />
                  </div>
                  <p className="text-[#6b7280] text-sm mb-1">商店暂无商品</p>
                  {canManage && (
                    <button onClick={handleShopManageClick} className="text-sm text-[#f9fafb] font-medium hover:underline">
                      去添加商品
                    </button>
                  )}
                </div>
              )}

              <button
                onClick={() => router.push('/store')}
                className="w-full py-3 bg-gray-900 text-white rounded-xl font-medium hover:bg-gray-800 transition-colors flex items-center justify-center gap-2"
              >
                <FireIcon size={16} />
                获取更多火币
              </button>
            </div>
          )}
        </div>

        <BottomNavigation />
      </div>
    </ResponsiveLayout>
  );
}
