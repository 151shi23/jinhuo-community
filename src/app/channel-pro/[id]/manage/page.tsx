'use client';

import { useState, useEffect, use, useRef } from 'react';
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

function SettingsIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="3"/>
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>
    </svg>
  );
}

function UsersIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
      <circle cx="9" cy="7" r="4"/>
      <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
      <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
    </svg>
  );
}

function ShieldIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
    </svg>
  );
}

function MessageSquareIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
    </svg>
  );
}

function LayoutIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
      <line x1="3" y1="9" x2="21" y2="9"/>
      <line x1="9" y1="21" x2="9" y2="9"/>
    </svg>
  );
}

function CrownIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M2 4l3 12h14l3-12-6 7-4-7-4 7-6-7zm3 16h14"/>
    </svg>
  );
}

function BanIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="10"/>
      <line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/>
    </svg>
  );
}

function PlusIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <line x1="12" y1="5" x2="12" y2="19"/>
      <line x1="5" y1="12" x2="19" y2="12"/>
    </svg>
  );
}

function EditIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
    </svg>
  );
}

function TrashIcon({ size = 18 }: { size?: number }) {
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

function CheckIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <polyline points="20 6 9 17 4 12"/>
    </svg>
  );
}

function BarChartIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <line x1="12" y1="20" x2="12" y2="10"/>
      <line x1="18" y1="20" x2="18" y2="4"/>
      <line x1="6" y1="20" x2="6" y2="16"/>
    </svg>
  );
}

interface Channel {
  id: number;
  name: string;
  description: string;
  logo_url: string | null;
  background_url: string | null;
  member_count: number;
  owner_id: number;
  settings: {
    entry_mode: string;
    entry_price: number;
    member_price: number;
    member_can_voice: boolean;
  };
  boards: Board[];
  chats: Chat[];
  admins: Admin[];
}

interface Board {
  id: number;
  name: string;
  description: string | null;
  type: string;
  is_member_only: boolean;
  parent_id: number | null;
}

interface Chat {
  id: number;
  name: string;
  description: string | null;
  is_member_only: boolean;
  member_count: number;
  parent_id: number | null;
}

interface Admin {
  id: number;
  user_id: number;
  username: string;
}

interface Member {
  id: number;
  userId: number;
  username: string;
  isMember: boolean;
  memberTierName?: string;
  memberLevel: number;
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
  muteImmunity: boolean;
  prioritySupport: boolean;
  customTitle: boolean;
  isActive: boolean;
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

export default function ChannelManagePage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [channel, setChannel] = useState<Channel | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isOwner, setIsOwner] = useState(false);

  // 数据
  const [memberTiers, setMemberTiers] = useState<MemberTier[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [admins, setAdmins] = useState<Admin[]>([]);

  // 当前Tab
  const [activeTab, setActiveTab] = useState<'overview' | 'settings' | 'tiers' | 'boards' | 'chats' | 'members' | 'admins'>('overview');

  // 弹窗状态
  const [showTierDialog, setShowTierDialog] = useState(false);
  const [showBoardDialog, setShowBoardDialog] = useState(false);
  const [showChatDialog, setShowChatDialog] = useState(false);
  const [showAdminDialog, setShowAdminDialog] = useState(false);
  const [showMuteDialog, setShowMuteDialog] = useState(false);
  const [showSettingsDialog, setShowSettingsDialog] = useState(false);

  // 编辑状态
  const [editingTier, setEditingTier] = useState<MemberTier | null>(null);
  const [editingBoard, setEditingBoard] = useState<Board | null>(null);
  const [editingChat, setEditingChat] = useState<Chat | null>(null);

  // 表单数据
  const [tierForm, setTierForm] = useState({
    name: '',
    tierLevel: 1,
    price: 100,
    originalPrice: 100,
    badgeIcon: '🥉',
    badgeColor: '#CD7F32',
    muteImmunity: false,
    prioritySupport: false,
    customTitle: false
  });

  const [boardForm, setBoardForm] = useState({
    name: '',
    description: '',
    type: 'text',
    isMemberOnly: false
  });

  const [chatForm, setChatForm] = useState({
    name: '',
    description: '',
    isMemberOnly: false
  });

  const [adminForm, setAdminForm] = useState({
    username: ''
  });

  const [muteForm, setMuteForm] = useState({
    targetUserId: 0,
    reason: '',
    duration: '0'
  });

  const [settingsForm, setSettingsForm] = useState({
    name: '',
    description: '',
    entryMode: 'free',
    entryPrice: 0,
    memberPrice: 0
  });

  const [submitting, setSubmitting] = useState(false);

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
      // 加载频道信息
      const channelData = await safeJsonFetch(`/api/channel-pro/${resolvedParams.id}?userId=${user.id}`);
      
      if (!channelData.success) {
        alert(channelData.error || '频道不存在');
        router.back();
        return;
      }

      const ch = channelData.channel;
      setChannel(ch);

      const userIdInt = parseInt(user.id);
      const ownerId = ch.owner_id || ch.ownerId;
      setIsOwner(Number(ownerId) === userIdInt);
      setIsAdmin(ch.userStatus?.isAdmin === true || ch.userStatus?.role === 'admin' || ch.userStatus?.role === 'super_admin');

      // 权限检查
      if (Number(ownerId) !== userIdInt && !ch.userStatus?.isAdmin && ch.userStatus?.role !== 'admin' && ch.userStatus?.role !== 'super_admin') {
        alert('无权限访问此页面');
        router.back();
        return;
      }

      // 加载会员等级
      const tiersData = await safeJsonFetch(`/api/channel-pro/${resolvedParams.id}/member-tiers`);
      if (tiersData.success) {
        setMemberTiers(tiersData.tiers);
      }

      // 加载成员
      const membersData = await safeJsonFetch(`/api/channel-pro/${resolvedParams.id}/members?userId=${user.id}`);
      if (membersData.success) {
        setMembers(membersData.members);
      }

      // 加载管理员
      if (ch.admins) {
        setAdmins(ch.admins);
      }

      // 设置表单初始值
      setSettingsForm({
        name: ch.name || '',
        description: ch.description || '',
        entryMode: ch.settings?.entry_mode || 'free',
        entryPrice: ch.settings?.entry_price || 0,
        memberPrice: ch.settings?.member_price || 0
      });

    } catch (error) {
      console.error('加载数据失败:', error);
    } finally {
      setLoading(false);
    }
  };

  // ==================== 会员等级管理 ====================
  const handleSaveTier = async () => {
    if (!tierForm.name.trim()) {
      alert('请输入等级名称');
      return;
    }

    setSubmitting(true);
    try {
      const url = `/api/channel-pro/${resolvedParams.id}/member-tiers`;
      const method = editingTier ? 'PUT' : 'POST';
      const body: any = {
        userId: user.id,
        name: tierForm.name,
        tierLevel: tierForm.tierLevel,
        price: tierForm.price,
        originalPrice: tierForm.originalPrice,
        badgeIcon: tierForm.badgeIcon,
        badgeColor: tierForm.badgeColor,
        muteImmunity: tierForm.muteImmunity,
        prioritySupport: tierForm.prioritySupport,
        customTitle: tierForm.customTitle
      };

      if (editingTier) {
        body.tierId = editingTier.id;
      }

      const data = await safeJsonFetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });

      if (data.success) {
        setShowTierDialog(false);
        setEditingTier(null);
        setTierForm({
          name: '',
          tierLevel: 1,
          price: 100,
          originalPrice: 100,
          badgeIcon: '🥉',
          badgeColor: '#CD7F32',
          muteImmunity: false,
          prioritySupport: false,
          customTitle: false
        });
        loadData();
      } else {
        alert(data.error || '操作失败');
      }
    } catch (error) {
      console.error('保存会员等级失败:', error);
      alert('操作失败');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteTier = async (tierId: number) => {
    if (!confirm('确定要删除此会员等级吗？')) return;

    try {
      const data = await safeJsonFetch(
        `/api/channel-pro/${resolvedParams.id}/member-tiers?userId=${user.id}&tierId=${tierId}`,
        { method: 'DELETE' }
      );
      if (data.success) {
        loadData();
      } else {
        alert(data.error || '删除失败');
      }
    } catch (error) {
      console.error('删除会员等级失败:', error);
    }
  };

  // ==================== 板块管理 ====================
  const handleSaveBoard = async () => {
    if (!boardForm.name.trim()) {
      alert('请输入板块名称');
      return;
    }

    setSubmitting(true);
    try {
      const data = await safeJsonFetch(`/api/channel-pro/${resolvedParams.id}/boards`, {
        method: editingBoard ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          boardId: editingBoard?.id,
          name: boardForm.name,
          description: boardForm.description,
          type: boardForm.type,
          isMemberOnly: boardForm.isMemberOnly
        })
      });

      if (data.success) {
        setShowBoardDialog(false);
        setEditingBoard(null);
        setBoardForm({ name: '', description: '', type: 'text', isMemberOnly: false });
        loadData();
      } else {
        alert(data.error || '操作失败');
      }
    } catch (error) {
      console.error('保存板块失败:', error);
      alert('操作失败');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteBoard = async (boardId: number) => {
    if (!confirm('确定要删除此板块吗？')) return;

    try {
      const data = await safeJsonFetch(
        `/api/channel-pro/${resolvedParams.id}/boards?userId=${user.id}&boardId=${boardId}`,
        { method: 'DELETE' }
      );
      if (data.success) {
        loadData();
      } else {
        alert(data.error || '删除失败');
      }
    } catch (error) {
      console.error('删除板块失败:', error);
    }
  };

  // ==================== 群聊管理 ====================
  const handleSaveChat = async () => {
    if (!chatForm.name.trim()) {
      alert('请输入群聊名称');
      return;
    }

    setSubmitting(true);
    try {
      const data = await safeJsonFetch(`/api/channel-pro/${resolvedParams.id}/chats`, {
        method: editingChat ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          chatId: editingChat?.id,
          name: chatForm.name,
          description: chatForm.description,
          isMemberOnly: chatForm.isMemberOnly
        })
      });

      if (data.success) {
        setShowChatDialog(false);
        setEditingChat(null);
        setChatForm({ name: '', description: '', isMemberOnly: false });
        loadData();
      } else {
        alert(data.error || '操作失败');
      }
    } catch (error) {
      console.error('保存群聊失败:', error);
      alert('操作失败');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteChat = async (chatId: number) => {
    if (!confirm('确定要删除此群聊吗？')) return;

    try {
      const data = await safeJsonFetch(
        `/api/channel-pro/${resolvedParams.id}/chats?userId=${user.id}&chatId=${chatId}`,
        { method: 'DELETE' }
      );
      if (data.success) {
        loadData();
      } else {
        alert(data.error || '删除失败');
      }
    } catch (error) {
      console.error('删除群聊失败:', error);
    }
  };

  // ==================== 管理员管理 ====================
  const handleAddAdmin = async () => {
    if (!adminForm.username.trim()) {
      alert('请输入用户名');
      return;
    }

    setSubmitting(true);
    try {
      const data = await safeJsonFetch(`/api/channel-pro/${resolvedParams.id}/admins`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          targetUsername: adminForm.username
        })
      });

      if (data.success) {
        setShowAdminDialog(false);
        setAdminForm({ username: '' });
        loadData();
      } else {
        alert(data.error || '添加失败');
      }
    } catch (error) {
      console.error('添加管理员失败:', error);
      alert('操作失败');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemoveAdmin = async (adminUserId: number) => {
    if (!confirm('确定要移除此管理员吗？')) return;

    try {
      const data = await safeJsonFetch(
        `/api/channel-pro/${resolvedParams.id}/admins?userId=${user.id}&adminUserId=${adminUserId}`,
        { method: 'DELETE' }
      );
      if (data.success) {
        loadData();
      } else {
        alert(data.error || '移除失败');
      }
    } catch (error) {
      console.error('移除管理员失败:', error);
    }
  };

  // ==================== 禁言管理 ====================
  const handleMute = async () => {
    if (!muteForm.reason.trim()) {
      alert('请输入禁言原因');
      return;
    }

    setSubmitting(true);
    try {
      const data = await safeJsonFetch(`/api/channel-pro/${resolvedParams.id}/mute`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          targetUserId: muteForm.targetUserId,
          reason: muteForm.reason,
          duration: parseInt(muteForm.duration)
        })
      });

      if (data.success) {
        setShowMuteDialog(false);
        setMuteForm({ targetUserId: 0, reason: '', duration: '0' });
      } else {
        alert(data.error || '禁言失败');
      }
    } catch (error) {
      console.error('禁言失败:', error);
      alert('操作失败');
    } finally {
      setSubmitting(false);
    }
  };

  // ==================== 频道设置 ====================
  const handleSaveSettings = async () => {
    if (!settingsForm.name.trim()) {
      alert('请输入频道名称');
      return;
    }

    setSubmitting(true);
    try {
      const data = await safeJsonFetch(`/api/channel-pro/${resolvedParams.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.id,
          name: settingsForm.name,
          description: settingsForm.description,
          entryMode: settingsForm.entryMode,
          entryPrice: settingsForm.entryPrice,
          memberPrice: settingsForm.memberPrice
        })
      });

      if (data.success) {
        setShowSettingsDialog(false);
        loadData();
      } else {
        alert(data.error || '保存失败');
      }
    } catch (error) {
      console.error('保存设置失败:', error);
      alert('操作失败');
    } finally {
      setSubmitting(false);
    }
  };

  // ==================== 渲染 ====================
  if (loading) {
    return (
      <div className="min-h-screen bg-[#181b22] flex items-center justify-center">
        <div className="text-[#6b7280]">加载中...</div>
      </div>
    );
  }

  const badgeOptions = ['🥉', '🥈', '🥇', '⭐', '💎', '👑', '🔥', '💫'];
  const colorOptions = ['#CD7F32', '#C0C0C0', '#FFD700', '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#9B59B6'];

  return (
    <ResponsiveLayout user={user} title="频道管理" showRightPanel={false}>
    <div className="min-h-screen bg-[#0f1117] pb-20 lg:pb-0">
      {/* 头部 */}
      <div className="sticky top-0 z-20 lg-topbar">
        <div className="flex items-center px-4 h-12">
          <button onClick={() => router.back()} className="w-8 h-8 flex items-center justify-center">
            <ChevronLeftIcon size={20} />
          </button>
          <h1 className="font-semibold text-[#f9fafb] ml-2">频道管理</h1>
        </div>

        {/* Tab导航 */}
        <div className="flex overflow-x-auto border-b border-[#23272f] scrollbar-hide">
          {[
            { key: 'overview', label: '概览', icon: BarChartIcon },
            { key: 'settings', label: '设置', icon: SettingsIcon },
            { key: 'tiers', label: '会员等级', icon: CrownIcon },
            { key: 'boards', label: '板块', icon: LayoutIcon },
            { key: 'chats', label: '群聊', icon: MessageSquareIcon },
            { key: 'members', label: '成员', icon: UsersIcon },
            { key: 'admins', label: '管理员', icon: ShieldIcon },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key as any)}
              className={`flex-shrink-0 px-4 py-3 text-center font-medium text-sm flex items-center gap-1.5 ${
                activeTab === tab.key
                  ? 'text-black border-b-2 border-black'
                  : 'text-[#6b7280]'
              }`}
            >
              <tab.icon size={14} />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* 内容区域 */}
      <div className="p-4">
        {/* 概览 */}
        {activeTab === 'overview' && (
          <div className="space-y-4">
            <div className="lg-card rounded-xl p-4">
              <h3 className="font-semibold mb-3">频道信息</h3>
              <div className="grid grid-cols-2 gap-4">
                <div className="text-center p-4 bg-[#0f1117] rounded-xl">
                  <p className="text-2xl font-bold">{channel?.member_count || 0}</p>
                  <p className="text-xs text-[#6b7280] mt-1">成员数</p>
                </div>
                <div className="text-center p-4 bg-[#0f1117] rounded-xl">
                  <p className="text-2xl font-bold">{memberTiers.length}</p>
                  <p className="text-xs text-[#6b7280] mt-1">会员等级</p>
                </div>
                <div className="text-center p-4 bg-[#0f1117] rounded-xl">
                  <p className="text-2xl font-bold">{channel?.boards?.length || 0}</p>
                  <p className="text-xs text-[#6b7280] mt-1">板块数</p>
                </div>
                <div className="text-center p-4 bg-[#0f1117] rounded-xl">
                  <p className="text-2xl font-bold">{channel?.chats?.length || 0}</p>
                  <p className="text-xs text-[#6b7280] mt-1">群聊数</p>
                </div>
              </div>
            </div>

            <div className="lg-card rounded-xl p-4">
              <h3 className="font-semibold mb-3">快捷操作</h3>
              <div className="grid grid-cols-2 gap-3">
                <button
                  onClick={() => setShowSettingsDialog(true)}
                  className="p-3 bg-[#0f1117] rounded-xl text-left hover:bg-[#23272f]"
                >
                  <SettingsIcon size={18} />
                  <p className="text-sm font-medium mt-2">频道设置</p>
                </button>
                <button
                  onClick={() => {
                    setTierForm({ name: '', tierLevel: memberTiers.length + 1, price: 100, originalPrice: 100, badgeIcon: '🥉', badgeColor: '#CD7F32', muteImmunity: false, prioritySupport: false, customTitle: false });
                    setShowTierDialog(true);
                  }}
                  className="p-3 bg-[#0f1117] rounded-xl text-left hover:bg-[#23272f]"
                >
                  <CrownIcon size={18} />
                  <p className="text-sm font-medium mt-2">添加会员等级</p>
                </button>
                <button
                  onClick={() => {
                    setBoardForm({ name: '', description: '', type: 'text', isMemberOnly: false });
                    setShowBoardDialog(true);
                  }}
                  className="p-3 bg-[#0f1117] rounded-xl text-left hover:bg-[#23272f]"
                >
                  <LayoutIcon size={18} />
                  <p className="text-sm font-medium mt-2">创建板块</p>
                </button>
                <button
                  onClick={() => {
                    setChatForm({ name: '', description: '', isMemberOnly: false });
                    setShowChatDialog(true);
                  }}
                  className="p-3 bg-[#0f1117] rounded-xl text-left hover:bg-[#23272f]"
                >
                  <MessageSquareIcon size={18} />
                  <p className="text-sm font-medium mt-2">创建群聊</p>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 设置 */}
        {activeTab === 'settings' && (
          <div className="space-y-4">
            <div className="lg-card rounded-xl p-4">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-semibold">频道设置</h3>
                <button
                  onClick={() => setShowSettingsDialog(true)}
                  className="px-3 py-1.5 bg-black text-white text-sm rounded-lg"
                >
                  编辑
                </button>
              </div>
              <div className="space-y-3">
                <div className="flex justify-between py-2 border-b border-[#23272f]">
                  <span className="text-[#9ca3af]">频道名称</span>
                  <span className="font-medium">{channel?.name}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-[#23272f]">
                  <span className="text-[#9ca3af]">频道描述</span>
                  <span className="font-medium">{channel?.description || '-'}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-[#23272f]">
                  <span className="text-[#9ca3af]">入场模式</span>
                  <span className="font-medium">
                    {channel?.settings?.entry_mode === 'free' ? '免费' : 
                     channel?.settings?.entry_mode === 'permanent' ? '永久付费' : '月费'}
                  </span>
                </div>
                <div className="flex justify-between py-2 border-b border-[#23272f]">
                  <span className="text-[#9ca3af]">入场价格</span>
                  <span className="font-medium">{channel?.settings?.entry_price || 0} 🔥币</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-[#9ca3af]">会员价格</span>
                  <span className="font-medium">{channel?.settings?.member_price || 0} 🔥币/月</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 会员等级 */}
        {activeTab === 'tiers' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-semibold">会员等级管理</h3>
              <button
                onClick={() => {
                  setEditingTier(null);
                  setTierForm({ name: '', tierLevel: memberTiers.length + 1, price: 100, originalPrice: 100, badgeIcon: '🥉', badgeColor: '#CD7F32', muteImmunity: false, prioritySupport: false, customTitle: false });
                  setShowTierDialog(true);
                }}
                className="px-3 py-1.5 bg-black text-white text-sm rounded-lg flex items-center gap-1"
              >
                <PlusIcon size={14} />
                添加等级
              </button>
            </div>

            {memberTiers.length === 0 ? (
              <div className="lg-card rounded-xl p-8 text-center text-[#6b7280]">
                暂无会员等级
              </div>
            ) : (
              <div className="space-y-3">
                {memberTiers.map((tier) => (
                  <div key={tier.id} className="lg-card rounded-xl p-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div
                          className="w-10 h-10 rounded-full flex items-center justify-center text-lg"
                          style={{ backgroundColor: tier.badgeColor + '20' }}
                        >
                          {tier.badgeIcon}
                        </div>
                        <div>
                          <p className="font-medium">{tier.name}</p>
                          <p className="text-xs text-[#6b7280]">
                            {tier.price} 🔥币/月 · 等级 {tier.tierLevel}
                          </p>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => {
                            setEditingTier(tier);
                            setTierForm({
                              name: tier.name,
                              tierLevel: tier.tierLevel,
                              price: tier.price,
                              originalPrice: tier.originalPrice,
                              badgeIcon: tier.badgeIcon,
                              badgeColor: tier.badgeColor,
                              muteImmunity: tier.muteImmunity,
                              prioritySupport: tier.prioritySupport,
                              customTitle: tier.customTitle
                            });
                            setShowTierDialog(true);
                          }}
                          className="p-2 hover:bg-[#23272f] rounded-lg"
                        >
                          <EditIcon size={16} />
                        </button>
                        <button
                          onClick={() => handleDeleteTier(tier.id)}
                          className="p-2 hover:bg-[#23272f] rounded-lg text-red-500"
                        >
                          <TrashIcon size={16} />
                        </button>
                      </div>
                    </div>
                    <div className="mt-3 pt-3 border-t border-[#23272f] flex flex-wrap gap-2">
                      {tier.muteImmunity && (
                        <span className="px-2 py-1 bg-yellow-500/10 text-yellow-400 text-xs rounded-full">禁言豁免</span>
                      )}
                      {tier.prioritySupport && (
                        <span className="px-2 py-1 bg-blue-500/10 text-blue-400 text-xs rounded-full">优先客服</span>
                      )}
                      {tier.customTitle && (
                        <span className="px-2 py-1 bg-purple-500/10 text-purple-400 text-xs rounded-full">自定义头衔</span>
                      )}
                      {tier.canAccessBoards && (
                        <span className="px-2 py-1 bg-green-500/10 text-green-400 text-xs rounded-full">专属板块</span>
                      )}
                      {tier.canAccessChats && (
                        <span className="px-2 py-1 bg-pink-500/10 text-pink-400 text-xs rounded-full">专属群聊</span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 板块管理 */}
        {activeTab === 'boards' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-semibold">板块管理</h3>
              <button
                onClick={() => {
                  setEditingBoard(null);
                  setBoardForm({ name: '', description: '', type: 'text', isMemberOnly: false });
                  setShowBoardDialog(true);
                }}
                className="px-3 py-1.5 bg-black text-white text-sm rounded-lg flex items-center gap-1"
              >
                <PlusIcon size={14} />
                创建板块
              </button>
            </div>

            {channel?.boards?.length === 0 ? (
              <div className="lg-card rounded-xl p-8 text-center text-[#6b7280]">
                暂无板块
              </div>
            ) : (
              <div className="space-y-3">
                {channel?.boards?.map((board) => (
                  <div key={board.id} className="lg-card rounded-xl p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">{board.name}</p>
                        <p className="text-xs text-[#6b7280] mt-1">
                          {board.type === 'text' ? '文本' : board.type === 'image' ? '图片' : '混合'} · 
                          {board.is_member_only ? ' 会员专属' : ' 公开'}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => {
                            setEditingBoard(board);
                            setBoardForm({
                              name: board.name,
                              description: board.description || '',
                              type: board.type,
                              isMemberOnly: board.is_member_only
                            });
                            setShowBoardDialog(true);
                          }}
                          className="p-2 hover:bg-[#23272f] rounded-lg"
                        >
                          <EditIcon size={16} />
                        </button>
                        <button
                          onClick={() => handleDeleteBoard(board.id)}
                          className="p-2 hover:bg-[#23272f] rounded-lg text-red-500"
                        >
                          <TrashIcon size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 群聊管理 */}
        {activeTab === 'chats' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-semibold">群聊管理</h3>
              <button
                onClick={() => {
                  setEditingChat(null);
                  setChatForm({ name: '', description: '', isMemberOnly: false });
                  setShowChatDialog(true);
                }}
                className="px-3 py-1.5 bg-black text-white text-sm rounded-lg flex items-center gap-1"
              >
                <PlusIcon size={14} />
                创建群聊
              </button>
            </div>

            {channel?.chats?.length === 0 ? (
              <div className="lg-card rounded-xl p-8 text-center text-[#6b7280]">
                暂无群聊
              </div>
            ) : (
              <div className="space-y-3">
                {channel?.chats?.map((chat) => (
                  <div key={chat.id} className="lg-card rounded-xl p-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium">{chat.name}</p>
                        <p className="text-xs text-[#6b7280] mt-1">
                          {chat.member_count || 0} 成员 · 
                          {chat.is_member_only ? ' 会员专属' : ' 公开'}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => {
                            setEditingChat(chat);
                            setChatForm({
                              name: chat.name,
                              description: chat.description || '',
                              isMemberOnly: chat.is_member_only
                            });
                            setShowChatDialog(true);
                          }}
                          className="p-2 hover:bg-[#23272f] rounded-lg"
                        >
                          <EditIcon size={16} />
                        </button>
                        <button
                          onClick={() => handleDeleteChat(chat.id)}
                          className="p-2 hover:bg-[#23272f] rounded-lg text-red-500"
                        >
                          <TrashIcon size={16} />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 成员管理 */}
        {activeTab === 'members' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-semibold">成员管理 ({members.length})</h3>
              <button
                onClick={() => setShowMuteDialog(true)}
                className="px-3 py-1.5 bg-red-500 text-white text-sm rounded-lg flex items-center gap-1"
              >
                <BanIcon size={14} />
                禁言用户
              </button>
            </div>

            {members.length === 0 ? (
              <div className="lg-card rounded-xl p-8 text-center text-[#6b7280]">
                暂无成员
              </div>
            ) : (
              <div className="space-y-3">
                {members.map((member) => (
                  <div key={member.id} className="lg-card rounded-xl p-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-[#2d323c] rounded-full flex items-center justify-center font-medium text-[#9ca3af]">
                        {member.username?.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-medium">{member.username}</p>
                        <p className="text-xs text-[#6b7280]">
                          {member.isMember ? member.memberTierName || '会员' : '普通成员'}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* 管理员管理 */}
        {activeTab === 'admins' && (
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-semibold">管理员管理</h3>
              {isOwner && (
                <button
                  onClick={() => setShowAdminDialog(true)}
                  className="px-3 py-1.5 bg-black text-white text-sm rounded-lg flex items-center gap-1"
                >
                  <PlusIcon size={14} />
                  添加管理员
                </button>
              )}
            </div>

            {!isOwner && (
              <p className="text-sm text-[#6b7280]">仅频道主可以管理管理员</p>
            )}

            {admins.length === 0 ? (
              <div className="lg-card rounded-xl p-8 text-center text-[#6b7280]">
                暂无管理员
              </div>
            ) : (
              <div className="space-y-3">
                {admins.map((admin) => (
                  <div key={admin.id} className="lg-card rounded-xl p-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-[#2d323c] rounded-full flex items-center justify-center font-medium text-[#9ca3af]">
                        {admin.username?.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="font-medium">{admin.username}</p>
                        <p className="text-xs text-[#6b7280]">管理员</p>
                      </div>
                    </div>
                    {isOwner && (
                      <button
                        onClick={() => handleRemoveAdmin(admin.user_id)}
                        className="p-2 hover:bg-[#23272f] rounded-lg text-red-500"
                      >
                        <TrashIcon size={16} />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* ==================== 弹窗 ==================== */}

      {/* 频道设置弹窗 */}
      {showSettingsDialog && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end">
          <div className="lg-modal w-full rounded-t-2xl p-4 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-lg">频道设置</h3>
              <button onClick={() => setShowSettingsDialog(false)} className="w-8 h-8 flex items-center justify-center">
                <XIcon size={18} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm text-[#9ca3af] mb-2">频道名称</label>
                <input
                  type="text"
                  value={settingsForm.name}
                  onChange={(e) => setSettingsForm({ ...settingsForm, name: e.target.value })}
                  className="w-full px-4 py-3 lg-input rounded-xl focus:outline-none focus:border-gray-400"
                />
              </div>

              <div>
                <label className="block text-sm text-[#9ca3af] mb-2">频道描述</label>
                <textarea
                  value={settingsForm.description}
                  onChange={(e) => setSettingsForm({ ...settingsForm, description: e.target.value })}
                  className="w-full px-4 py-3 lg-input rounded-xl focus:outline-none focus:border-gray-400 h-24 resize-none"
                />
              </div>

              <div>
                <label className="block text-sm text-[#9ca3af] mb-2">入场模式</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { value: 'free', label: '免费' },
                    { value: 'permanent', label: '永久付费' },
                    { value: 'monthly', label: '月费' },
                  ].map((option) => (
                    <button
                      key={option.value}
                      onClick={() => setSettingsForm({ ...settingsForm, entryMode: option.value })}
                      className={`py-2 rounded-lg text-sm font-medium ${
                        settingsForm.entryMode === option.value
                          ? 'bg-black text-white'
                          : 'bg-[#23272f] text-[#9ca3af]'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              {settingsForm.entryMode !== 'free' && (
                <div>
                  <label className="block text-sm text-[#9ca3af] mb-2">入场价格 (🔥币)</label>
                  <input
                    type="number"
                    value={settingsForm.entryPrice}
                    onChange={(e) => setSettingsForm({ ...settingsForm, entryPrice: parseInt(e.target.value) || 0 })}
                    className="w-full px-4 py-3 lg-input rounded-xl focus:outline-none focus:border-gray-400"
                  />
                </div>
              )}

              <div>
                <label className="block text-sm text-[#9ca3af] mb-2">会员价格 (🔥币/月)</label>
                <input
                  type="number"
                  value={settingsForm.memberPrice}
                  onChange={(e) => setSettingsForm({ ...settingsForm, memberPrice: parseInt(e.target.value) || 0 })}
                  className="w-full px-4 py-3 lg-input rounded-xl focus:outline-none focus:border-gray-400"
                />
              </div>
            </div>

            <button
              onClick={handleSaveSettings}
              disabled={submitting}
              className="w-full py-3 bg-black text-white rounded-xl font-medium mt-4 disabled:bg-gray-300"
            >
              {submitting ? '保存中...' : '保存设置'}
            </button>
          </div>
        </div>
      )}

      {/* 会员等级弹窗 */}
      {showTierDialog && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end">
          <div className="lg-modal w-full rounded-t-2xl p-4 max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-lg">{editingTier ? '编辑会员等级' : '添加会员等级'}</h3>
              <button onClick={() => { setShowTierDialog(false); setEditingTier(null); }} className="w-8 h-8 flex items-center justify-center">
                <XIcon size={18} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm text-[#9ca3af] mb-2">等级名称</label>
                <input
                  type="text"
                  value={tierForm.name}
                  onChange={(e) => setTierForm({ ...tierForm, name: e.target.value })}
                  placeholder="如：普通会员"
                  className="w-full px-4 py-3 lg-input rounded-xl focus:outline-none focus:border-gray-400"
                />
              </div>

              <div>
                <label className="block text-sm text-[#9ca3af] mb-2">等级</label>
                <input
                  type="number"
                  value={tierForm.tierLevel}
                  onChange={(e) => setTierForm({ ...tierForm, tierLevel: parseInt(e.target.value) || 1 })}
                  className="w-full px-4 py-3 lg-input rounded-xl focus:outline-none focus:border-gray-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-[#9ca3af] mb-2">价格 (🔥币/月)</label>
                  <input
                    type="number"
                    value={tierForm.price}
                    onChange={(e) => setTierForm({ ...tierForm, price: parseInt(e.target.value) || 0 })}
                    className="w-full px-4 py-3 lg-input rounded-xl focus:outline-none focus:border-gray-400"
                  />
                </div>
                <div>
                  <label className="block text-sm text-[#9ca3af] mb-2">原价</label>
                  <input
                    type="number"
                    value={tierForm.originalPrice}
                    onChange={(e) => setTierForm({ ...tierForm, originalPrice: parseInt(e.target.value) || 0 })}
                    className="w-full px-4 py-3 lg-input rounded-xl focus:outline-none focus:border-gray-400"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm text-[#9ca3af] mb-2">徽章图标</label>
                <div className="flex flex-wrap gap-2">
                  {badgeOptions.map((badge) => (
                    <button
                      key={badge}
                      onClick={() => setTierForm({ ...tierForm, badgeIcon: badge })}
                      className={`w-10 h-10 rounded-lg flex items-center justify-center text-lg ${
                        tierForm.badgeIcon === badge ? 'ring-2 ring-black' : 'bg-[#23272f]'
                      }`}
                    >
                      {badge}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm text-[#9ca3af] mb-2">徽章颜色</label>
                <div className="flex flex-wrap gap-2">
                  {colorOptions.map((color) => (
                    <button
                      key={color}
                      onClick={() => setTierForm({ ...tierForm, badgeColor: color })}
                      className={`w-10 h-10 rounded-lg ${
                        tierForm.badgeColor === color ? 'ring-2 ring-black ring-offset-2' : ''
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm text-[#9ca3af] mb-2">特殊权益</label>
                <div className="space-y-2">
                  <label className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={tierForm.muteImmunity}
                      onChange={(e) => setTierForm({ ...tierForm, muteImmunity: e.target.checked })}
                      className="w-5 h-5 rounded"
                    />
                    <span className="text-sm">禁言豁免权</span>
                  </label>
                  <label className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={tierForm.prioritySupport}
                      onChange={(e) => setTierForm({ ...tierForm, prioritySupport: e.target.checked })}
                      className="w-5 h-5 rounded"
                    />
                    <span className="text-sm">优先客服支持</span>
                  </label>
                  <label className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={tierForm.customTitle}
                      onChange={(e) => setTierForm({ ...tierForm, customTitle: e.target.checked })}
                      className="w-5 h-5 rounded"
                    />
                    <span className="text-sm">自定义头衔</span>
                  </label>
                </div>
              </div>
            </div>

            <button
              onClick={handleSaveTier}
              disabled={submitting || !tierForm.name.trim()}
              className="w-full py-3 bg-black text-white rounded-xl font-medium mt-4 disabled:bg-gray-300"
            >
              {submitting ? '保存中...' : '保存'}
            </button>
          </div>
        </div>
      )}

      {/* 板块弹窗 */}
      {showBoardDialog && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end">
          <div className="lg-modal w-full rounded-t-2xl p-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-lg">{editingBoard ? '编辑板块' : '创建板块'}</h3>
              <button onClick={() => { setShowBoardDialog(false); setEditingBoard(null); }} className="w-8 h-8 flex items-center justify-center">
                <XIcon size={18} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm text-[#9ca3af] mb-2">板块名称</label>
                <input
                  type="text"
                  value={boardForm.name}
                  onChange={(e) => setBoardForm({ ...boardForm, name: e.target.value })}
                  className="w-full px-4 py-3 lg-input rounded-xl focus:outline-none focus:border-gray-400"
                />
              </div>

              <div>
                <label className="block text-sm text-[#9ca3af] mb-2">板块描述</label>
                <textarea
                  value={boardForm.description}
                  onChange={(e) => setBoardForm({ ...boardForm, description: e.target.value })}
                  className="w-full px-4 py-3 lg-input rounded-xl focus:outline-none focus:border-gray-400 h-20 resize-none"
                />
              </div>

              <div>
                <label className="block text-sm text-[#9ca3af] mb-2">板块类型</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { value: 'text', label: '文本' },
                    { value: 'image', label: '图片' },
                    { value: 'mixed', label: '混合' },
                  ].map((option) => (
                    <button
                      key={option.value}
                      onClick={() => setBoardForm({ ...boardForm, type: option.value })}
                      className={`py-2 rounded-lg text-sm font-medium ${
                        boardForm.type === option.value
                          ? 'bg-black text-white'
                          : 'bg-[#23272f] text-[#9ca3af]'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={boardForm.isMemberOnly}
                  onChange={(e) => setBoardForm({ ...boardForm, isMemberOnly: e.target.checked })}
                  className="w-5 h-5 rounded"
                />
                <span className="text-sm">仅会员可访问</span>
              </label>
            </div>

            <button
              onClick={handleSaveBoard}
              disabled={submitting || !boardForm.name.trim()}
              className="w-full py-3 bg-black text-white rounded-xl font-medium mt-4 disabled:bg-gray-300"
            >
              {submitting ? '保存中...' : '保存'}
            </button>
          </div>
        </div>
      )}

      {/* 群聊弹窗 */}
      {showChatDialog && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end">
          <div className="lg-modal w-full rounded-t-2xl p-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-lg">{editingChat ? '编辑群聊' : '创建群聊'}</h3>
              <button onClick={() => { setShowChatDialog(false); setEditingChat(null); }} className="w-8 h-8 flex items-center justify-center">
                <XIcon size={18} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm text-[#9ca3af] mb-2">群聊名称</label>
                <input
                  type="text"
                  value={chatForm.name}
                  onChange={(e) => setChatForm({ ...chatForm, name: e.target.value })}
                  className="w-full px-4 py-3 lg-input rounded-xl focus:outline-none focus:border-gray-400"
                />
              </div>

              <div>
                <label className="block text-sm text-[#9ca3af] mb-2">群聊描述</label>
                <textarea
                  value={chatForm.description}
                  onChange={(e) => setChatForm({ ...chatForm, description: e.target.value })}
                  className="w-full px-4 py-3 lg-input rounded-xl focus:outline-none focus:border-gray-400 h-20 resize-none"
                />
              </div>

              <label className="flex items-center gap-3">
                <input
                  type="checkbox"
                  checked={chatForm.isMemberOnly}
                  onChange={(e) => setChatForm({ ...chatForm, isMemberOnly: e.target.checked })}
                  className="w-5 h-5 rounded"
                />
                <span className="text-sm">仅会员可访问</span>
              </label>
            </div>

            <button
              onClick={handleSaveChat}
              disabled={submitting || !chatForm.name.trim()}
              className="w-full py-3 bg-black text-white rounded-xl font-medium mt-4 disabled:bg-gray-300"
            >
              {submitting ? '保存中...' : '保存'}
            </button>
          </div>
        </div>
      )}

      {/* 添加管理员弹窗 */}
      {showAdminDialog && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end">
          <div className="lg-modal w-full rounded-t-2xl p-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-lg">添加管理员</h3>
              <button onClick={() => setShowAdminDialog(false)} className="w-8 h-8 flex items-center justify-center">
                <XIcon size={18} />
              </button>
            </div>

            <div>
              <label className="block text-sm text-[#9ca3af] mb-2">用户名</label>
              <input
                type="text"
                value={adminForm.username}
                onChange={(e) => setAdminForm({ username: e.target.value })}
                placeholder="输入要添加为管理员的用户名"
                className="w-full px-4 py-3 lg-input rounded-xl focus:outline-none focus:border-gray-400"
              />
            </div>

            <button
              onClick={handleAddAdmin}
              disabled={submitting || !adminForm.username.trim()}
              className="w-full py-3 bg-black text-white rounded-xl font-medium mt-4 disabled:bg-gray-300"
            >
              {submitting ? '添加中...' : '添加管理员'}
            </button>
          </div>
        </div>
      )}

      {/* 禁言弹窗 */}
      {showMuteDialog && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end">
          <div className="lg-modal w-full rounded-t-2xl p-4">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-lg">禁言用户</h3>
              <button onClick={() => setShowMuteDialog(false)} className="w-8 h-8 flex items-center justify-center">
                <XIcon size={18} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm text-[#9ca3af] mb-2">选择用户</label>
                <div className="max-h-40 overflow-y-auto border border-[#2d323c] rounded-xl">
                  {members.map((member) => (
                    <button
                      key={member.id}
                      onClick={() => setMuteForm({ ...muteForm, targetUserId: member.userId })}
                      className={`w-full p-3 text-left flex items-center gap-3 border-b border-[#23272f] last:border-b-0 ${
                        muteForm.targetUserId === member.userId ? 'bg-[#0f1117]' : ''
                      }`}
                    >
                      <div className="w-8 h-8 bg-[#2d323c] rounded-full flex items-center justify-center text-sm">
                        {member.username?.charAt(0).toUpperCase()}
                      </div>
                      <span className="flex-1">{member.username}</span>
                      {muteForm.targetUserId === member.userId && (
                        <CheckIcon size={18} className="text-black" />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm text-[#9ca3af] mb-2">禁言时长</label>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { value: '60', label: '1小时' },
                    { value: '1440', label: '1天' },
                    { value: '10080', label: '7天' },
                    { value: '0', label: '永久' },
                  ].map((option) => (
                    <button
                      key={option.value}
                      onClick={() => setMuteForm({ ...muteForm, duration: option.value })}
                      className={`py-2 rounded-lg text-sm font-medium ${
                        muteForm.duration === option.value
                          ? 'bg-black text-white'
                          : 'bg-[#23272f] text-[#9ca3af]'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm text-[#9ca3af] mb-2">禁言原因</label>
                <textarea
                  value={muteForm.reason}
                  onChange={(e) => setMuteForm({ ...muteForm, reason: e.target.value })}
                  placeholder="请输入禁言原因..."
                  className="w-full h-24 p-3 border border-[#2d323c] rounded-xl resize-none focus:outline-none focus:border-gray-400"
                />
              </div>
            </div>

            <button
              onClick={handleMute}
              disabled={submitting || !muteForm.targetUserId || !muteForm.reason.trim()}
              className="w-full py-3 bg-red-500 text-white rounded-xl font-medium mt-4 disabled:bg-gray-300"
            >
              {submitting ? '处理中...' : '确认禁言'}
            </button>
          </div>
        </div>
      )}

      <BottomNavigation />
    </div>
    </ResponsiveLayout>
  );
}
