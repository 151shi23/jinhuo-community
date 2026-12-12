'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ADMIN_EMAILS } from '@/app/config/admin-emails';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import { BlueVIcon, RedVIcon, YellowVIcon, GoldVIcon } from '@/components/CertVIcons';

// 图标组件
function ChevronLeftIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="m15 18-6-6 6-6"/>
    </svg>
  );
}

function ShieldIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
    </svg>
  );
}

function CheckCircleIcon({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
      <polyline points="22,4 12,14.01 9,11.01"/>
    </svg>
  );
}

function BanIcon({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <circle cx="12" cy="12" r="10"/>
      <line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/>
    </svg>
  );
}

function TrashIcon({ size = 16, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <polyline points="3,6 5,6 21,6"/>
      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
    </svg>
  );
}

function DollarIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <line x1="12" y1="1" x2="12" y2="23"/>
      <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
    </svg>
  );
}

function SearchIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="11" cy="11" r="8"/>
      <line x1="21" y1="21" x2="16.65" y2="16.65"/>
    </svg>
  );
}

function UsersIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
      <circle cx="9" cy="7" r="4"/>
      <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
      <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
    </svg>
  );
}

interface Channel {
  id: number;
  name: string;
  description: string;
  logo_url: string | null;
  owner_id: number;
  owner_name: string;
  owner_email: string;
  version: string;
  member_count: number;
  is_paused: boolean;
  is_banned: boolean;
  ban_reason: string | null;
  cert_type: string | null;
  cert_text: string | null;
  monthly_fee: number;
  created_at: string;
}

// 安全的JSON解析函数
async function safeJsonFetch(url: string, options?: RequestInit) {
  const res = await fetch(url, options);
  const text = await res.text();
  try {
    return text ? JSON.parse(text) : { success: false, error: '服务器返回空响应' };
  } catch (e) {
    console.error('JSON parse error, response:', text);
    return { success: false, error: '服务器响应格式错误' };
  }
}

export default function AdminChannelProPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [channels, setChannels] = useState<Channel[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedChannel, setSelectedChannel] = useState<Channel | null>(null);
  const [showCertDialog, setShowCertDialog] = useState(false);
  const [showFeeDialog, setShowFeeDialog] = useState(false);
  const [showBanDialog, setShowBanDialog] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // 表单状态
  const [certForm, setCertForm] = useState({
    certType: 'blue',
    certText: ''
  });
  const [feeForm, setFeeForm] = useState({
    monthlyFee: 35
  });
  const [banForm, setBanForm] = useState({
    reason: ''
  });

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/login');
      return;
    }
    const userData = JSON.parse(userStr);
    setUser(userData);

    if (!ADMIN_EMAILS.includes(userData.email)) {
      alert('无权限访问此页面');
      router.push('/profile');
      return;
    }

    loadChannels();
  }, [router]);

  const loadChannels = async () => {
    setLoading(true);
    try {
      const data = await safeJsonFetch('/api/admin/channel-pro');
      if (data.success) {
        setChannels(data.channels);
      }
    } catch (error) {
      console.error('加载频道失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCertify = async () => {
    if (!selectedChannel) return;
    if (!certForm.certText.trim()) {
      alert('请输入认证文字');
      return;
    }

    setSubmitting(true);
    try {
      const data = await safeJsonFetch(`/api/admin/channel-pro/${selectedChannel.id}/certify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          certType: certForm.certType,
          certText: certForm.certText
        })
      });

      if (data.success) {
        setShowCertDialog(false);
        setCertForm({ certType: 'blue', certText: '' });
        loadChannels();
        alert('认证成功');
      } else {
        alert(data.error || '认证失败');
      }
    } catch (error) {
      console.error('认证失败:', error);
      alert('操作失败');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetFee = async () => {
    if (!selectedChannel) return;

    setSubmitting(true);
    try {
      const data = await safeJsonFetch(`/api/admin/channel-pro/${selectedChannel.id}/fee`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          monthlyFee: feeForm.monthlyFee
        })
      });

      if (data.success) {
        setShowFeeDialog(false);
        loadChannels();
        alert('月费设置成功');
      } else {
        alert(data.error || '设置失败');
      }
    } catch (error) {
      console.error('设置失败:', error);
      alert('操作失败');
    } finally {
      setSubmitting(false);
    }
  };

  const handleBan = async () => {
    if (!selectedChannel) return;
    if (!banForm.reason.trim()) {
      alert('请输入封禁原因');
      return;
    }

    setSubmitting(true);
    try {
      const data = await safeJsonFetch(`/api/admin/channel-pro/${selectedChannel.id}/ban`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          reason: banForm.reason
        })
      });

      if (data.success) {
        setShowBanDialog(false);
        setBanForm({ reason: '' });
        loadChannels();
        alert('封禁成功');
      } else {
        alert(data.error || '封禁失败');
      }
    } catch (error) {
      console.error('封禁失败:', error);
      alert('操作失败');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUnban = async (channel: Channel) => {
    if (!confirm(`确定要解封频道 "${channel.name}" 吗？`)) return;

    try {
      const data = await safeJsonFetch(`/api/admin/channel-pro/${channel.id}/unban`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id })
      });

      if (data.success) {
        loadChannels();
        alert('解封成功');
      } else {
        alert(data.error || '解封失败');
      }
    } catch (error) {
      console.error('解封失败:', error);
    }
  };

  const handleDelete = async () => {
    if (!selectedChannel) return;

    setSubmitting(true);
    try {
      const data = await safeJsonFetch(`/api/admin/channel-pro/${selectedChannel.id}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id })
      });

      if (data.success) {
        setShowDeleteDialog(false);
        loadChannels();
        alert('删除成功');
      } else {
        alert(data.error || '删除失败');
      }
    } catch (error) {
      console.error('删除失败:', error);
      alert('操作失败');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredChannels = channels.filter(ch => 
    ch.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    ch.owner_name?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const getCertBadge = (certType: string | null) => {
    if (!certType) return null;
    
    const badges: Record<string, { bg: string; text: string; icon: string }> = {
      blue: { bg: 'bg-blue-500', text: '蓝V', icon: '🔵' },
      red: { bg: 'bg-red-500', text: '红V', icon: '🔴' },
      yellow: { bg: 'bg-yellow-500', text: '黄V', icon: '🟡' },
      gold: { bg: 'bg-amber-500', text: '金V', icon: '🟠' }
    };
    
    return badges[certType] || null;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#181b22] flex items-center justify-center">
        <div className="text-[#6b7280]">加载中...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#181b22] pb-20">
      {/* 头部 */}
      <header className="sticky top-0 z-40 lg-topbar">
        <div className="flex items-center justify-between px-4 h-12">
          <button onClick={() => router.back()} className="p-1">
            <ChevronLeftIcon size={24} />
          </button>
          <h1 className="font-semibold">频道PRO管理</h1>
          <div className="w-6" />
        </div>
      </header>

      {/* 搜索栏 */}
      <div className="p-4">
        <div className="relative">
          <SearchIcon size={18} />
          <input
            type="text"
            placeholder="搜索频道名称或创建者..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-10 pr-4 py-2.5 bg-[#23272f] rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-black"
          />
          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6b7280]">
            <SearchIcon size={18} />
          </div>
        </div>
      </div>

      {/* 统计卡片 */}
      <div className="px-4 mb-4">
        <div className="grid grid-cols-4 gap-2">
          <div className="lg-soft rounded-xl p-3 text-center">
            <div className="text-lg font-bold text-[#f9fafb]">{channels.length}</div>
            <div className="text-xs text-[#9ca3af]">总频道</div>
          </div>
          <div className="lg-soft rounded-xl p-3 text-center">
            <div className="text-lg font-bold text-[#f9fafb]">{channels.filter(c => !c.is_banned).length}</div>
            <div className="text-xs text-[#9ca3af]">正常</div>
          </div>
          <div className="lg-soft rounded-xl p-3 text-center">
            <div className="text-lg font-bold text-red-500">{channels.filter(c => c.is_banned).length}</div>
            <div className="text-xs text-[#9ca3af]">封禁</div>
          </div>
          <div className="lg-soft rounded-xl p-3 text-center">
            <div className="text-lg font-bold text-blue-500">{channels.filter(c => c.cert_type).length}</div>
            <div className="text-xs text-[#9ca3af]">已认证</div>
          </div>
        </div>
      </div>

      {/* 频道列表 */}
      <div className="px-4 space-y-3">
        {filteredChannels.map(channel => {
          const certBadge = getCertBadge(channel.cert_type);
          
          return (
            <div
              key={channel.id}
              className={`lg-soft rounded-xl p-4 ${channel.is_banned ? 'opacity-60' : ''}`}
            >
              <div className="flex items-start gap-3">
                {/* Logo */}
                <div className="w-12 h-12 rounded-xl bg-[#2d323c] flex items-center justify-center flex-shrink-0">
                  {channel.logo_url ? (
                    <img src={channel.logo_url} alt="" className="w-full h-full rounded-xl object-cover" />
                  ) : (
                    <span className="text-lg font-bold text-[#9ca3af]">
                      {channel.name.charAt(0).toUpperCase()}
                    </span>
                  )}
                </div>

                {/* 信息 */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="font-semibold text-[#f9fafb] truncate">{channel.name}</h3>
                    {certBadge && (
                      <span className={`px-1.5 py-0.5 rounded text-xs text-white ${certBadge.bg}`}>
                        {certBadge.icon} {certBadge.text}
                      </span>
                    )}
                    {channel.is_banned && (
                      <span className="px-1.5 py-0.5 rounded text-xs bg-red-500/15 text-red-400">
                        已封禁
                      </span>
                    )}
                    {channel.version === 'pro_max' && (
                      <span className="px-1.5 py-0.5 rounded text-xs bg-gray-900 text-white">
                        PRO MAX
                      </span>
                    )}
                  </div>
                  
                  <p className="text-xs text-[#9ca3af] mt-1 line-clamp-1">{channel.description || '暂无描述'}</p>
                  
                  <div className="flex items-center gap-3 mt-2 text-xs text-[#6b7280]">
                    <span className="flex items-center gap-1">
                      <UsersIcon size={12} />
                      {channel.member_count || 0}
                    </span>
                    <span>创建者: {channel.owner_name}</span>
                    {channel.monthly_fee > 0 && (
                      <span className="flex items-center gap-0.5">
                        <DollarIcon size={12} />
                        {channel.monthly_fee}/月
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* 操作按钮 */}
              <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-[#2d323c]">
                <button
                  onClick={() => {
                    setSelectedChannel(channel);
                    setCertForm({ 
                      certType: channel.cert_type || 'blue', 
                      certText: channel.cert_text || '' 
                    });
                    setShowCertDialog(true);
                  }}
                  className="flex items-center gap-1 px-3 py-1.5 bg-blue-500/10 text-blue-400 rounded-lg text-xs font-medium hover:bg-blue-500/15"
                >
                  <ShieldIcon size={14} />
                  认证
                </button>
                
                <button
                  onClick={() => {
                    setSelectedChannel(channel);
                    setFeeForm({ monthlyFee: channel.monthly_fee || 35 });
                    setShowFeeDialog(true);
                  }}
                  className="flex items-center gap-1 px-3 py-1.5 bg-[#23272f] text-[#e5e7eb] rounded-lg text-xs font-medium hover:bg-[#2d323c]"
                >
                  <DollarIcon size={14} />
                  月费
                </button>
                
                {channel.is_banned ? (
                  <button
                    onClick={() => handleUnban(channel)}
                    className="flex items-center gap-1 px-3 py-1.5 bg-green-500/10 text-green-400 rounded-lg text-xs font-medium hover:bg-green-500/15"
                  >
                    <CheckCircleIcon size={14} />
                    解封
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      setSelectedChannel(channel);
                      setBanForm({ reason: '' });
                      setShowBanDialog(true);
                    }}
                    className="flex items-center gap-1 px-3 py-1.5 bg-orange-500/10 text-orange-400 rounded-lg text-xs font-medium hover:bg-orange-500/15"
                  >
                    <BanIcon size={14} />
                    封禁
                  </button>
                )}
                
                <button
                  onClick={() => {
                    setSelectedChannel(channel);
                    setShowDeleteDialog(true);
                  }}
                  className="flex items-center gap-1 px-3 py-1.5 bg-red-500/10 text-red-400 rounded-lg text-xs font-medium hover:bg-red-500/15"
                >
                  <TrashIcon size={14} />
                  删除
                </button>
              </div>
            </div>
          );
        })}

        {filteredChannels.length === 0 && (
          <div className="text-center py-12 text-[#6b7280]">
            {searchQuery ? '未找到匹配的频道' : '暂无频道数据'}
          </div>
        )}
      </div>

      {/* 认证弹窗 */}
      {showCertDialog && selectedChannel && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end">
          <div className="lg-modal w-full rounded-t-2xl p-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-lg">频道认证</h3>
              <button onClick={() => setShowCertDialog(false)} className="p-1">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>

            <div className="mb-4">
              <div className="text-sm text-[#9ca3af] mb-2">频道: {selectedChannel.name}</div>
              
              <div className="space-y-3">
                <div>
                  <label className="block text-sm text-[#9ca3af] mb-2">认证类型</label>
                  <div className="grid grid-cols-4 gap-2">
                    {['blue', 'red', 'yellow', 'gold'].map(type => {
                      const badges: Record<string, { bg: string; text: string }> = {
                        blue: { bg: 'bg-blue-500', text: '蓝V' },
                        red: { bg: 'bg-red-500', text: '红V' },
                        yellow: { bg: 'bg-yellow-500', text: '黄V' },
                        gold: { bg: 'bg-amber-500', text: '金V' }
                      };
                      return (
                        <button
                          key={type}
                          onClick={() => setCertForm({ ...certForm, certType: type })}
                          className={`py-2 rounded-lg text-sm font-medium ${
                            certForm.certType === type 
                              ? `${badges[type].bg} text-white` 
                              : 'bg-[#23272f] text-[#9ca3af]'
                          }`}
                        >
                          {badges[type].text}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-sm text-[#9ca3af] mb-2">认证文字</label>
                  <input
                    type="text"
                    value={certForm.certText}
                    onChange={(e) => setCertForm({ ...certForm, certText: e.target.value })}
                    placeholder="如：官方认证、优质创作者..."
                    className="w-full px-3 py-2 lg-input rounded-lg text-sm focus:outline-none focus:border-gray-400"
                  />
                </div>
              </div>
            </div>

            <button
              onClick={handleCertify}
              disabled={submitting}
              className="w-full py-3 bg-black text-white rounded-xl font-medium disabled:bg-gray-300"
            >
              {submitting ? '处理中...' : '确认认证'}
            </button>
          </div>
        </div>
      )}

      {/* 月费设置弹窗 */}
      {showFeeDialog && selectedChannel && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end">
          <div className="lg-modal w-full rounded-t-2xl p-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-lg">设置月费</h3>
              <button onClick={() => setShowFeeDialog(false)} className="p-1">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>

            <div className="mb-4">
              <div className="text-sm text-[#9ca3af] mb-2">频道: {selectedChannel.name}</div>
              
              <div>
                <label className="block text-sm text-[#9ca3af] mb-2">每月缴纳费用（🔥币）</label>
                <input
                  type="number"
                  value={feeForm.monthlyFee}
                  onChange={(e) => setFeeForm({ ...feeForm, monthlyFee: parseInt(e.target.value) || 0 })}
                  className="w-full px-3 py-2 lg-input rounded-lg text-sm focus:outline-none focus:border-gray-400"
                  min="0"
                />
                <p className="text-xs text-[#6b7280] mt-1">设置为0表示不需要缴纳月费</p>
              </div>
            </div>

            <button
              onClick={handleSetFee}
              disabled={submitting}
              className="w-full py-3 bg-black text-white rounded-xl font-medium disabled:bg-gray-300"
            >
              {submitting ? '处理中...' : '确认设置'}
            </button>
          </div>
        </div>
      )}

      {/* 封禁弹窗 */}
      {showBanDialog && selectedChannel && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end">
          <div className="lg-modal w-full rounded-t-2xl p-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-lg">封禁频道</h3>
              <button onClick={() => setShowBanDialog(false)} className="p-1">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>

            <div className="mb-4">
              <div className="text-sm text-[#9ca3af] mb-2">频道: {selectedChannel.name}</div>
              <div className="text-sm text-[#9ca3af] mb-3">创建者: {selectedChannel.owner_name}</div>
              
              <div>
                <label className="block text-sm text-[#9ca3af] mb-2">封禁原因</label>
                <textarea
                  value={banForm.reason}
                  onChange={(e) => setBanForm({ ...banForm, reason: e.target.value })}
                  placeholder="请输入封禁原因..."
                  className="w-full px-3 py-2 lg-input rounded-lg text-sm focus:outline-none focus:border-gray-400 resize-none"
                  rows={3}
                />
              </div>
            </div>

            <button
              onClick={handleBan}
              disabled={submitting}
              className="w-full py-3 bg-red-500 text-white rounded-xl font-medium disabled:bg-gray-300"
            >
              {submitting ? '处理中...' : '确认封禁'}
            </button>
          </div>
        </div>
      )}

      {/* 删除确认弹窗 */}
      {showDeleteDialog && selectedChannel && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end">
          <div className="lg-modal w-full rounded-t-2xl p-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-lg text-red-500">删除频道</h3>
              <button onClick={() => setShowDeleteDialog(false)} className="p-1">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>

            <div className="mb-4">
              <p className="text-[#e5e7eb] mb-2">确定要删除频道 <strong>{selectedChannel.name}</strong> 吗？</p>
              <p className="text-sm text-[#9ca3af] mb-3">创建者: {selectedChannel.owner_name}</p>
              <p className="text-sm text-red-500">此操作不可撤销，所有数据将被永久删除！</p>
            </div>

            <div className="flex gap-3">
              <button
                onClick={() => setShowDeleteDialog(false)}
                className="flex-1 py-3 bg-[#23272f] text-[#e5e7eb] rounded-xl font-medium"
              >
                取消
              </button>
              <button
                onClick={handleDelete}
                disabled={submitting}
                className="flex-1 py-3 bg-red-500 text-white rounded-xl font-medium disabled:bg-gray-300"
              >
                {submitting ? '删除中...' : '确认删除'}
              </button>
            </div>
          </div>
        </div>
      )}

      <BottomNavigation />
    </div>
  );
}
