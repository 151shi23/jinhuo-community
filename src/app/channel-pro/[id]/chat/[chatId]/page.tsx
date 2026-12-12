'use client';

import { useState, useEffect, use, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import { createChatWsConnection, type ChatEvent } from '@/lib/ws-client';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

// 图标组件
function ChevronLeftIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="m15 18-6-6 6-6"/>
    </svg>
  );
}

function SendIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <line x1="22" y1="2" x2="11" y2="13"/>
      <polygon points="22 2 15 22 11 13 2 9 22 2"/>
    </svg>
  );
}

function ImageIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/>
      <circle cx="8.5" cy="8.5" r="1.5"/>
      <polyline points="21 15 16 10 5 21"/>
    </svg>
  );
}

function UsersIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
      <circle cx="9" cy="7" r="4"/>
      <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
      <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
    </svg>
  );
}

function MoreIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <circle cx="12" cy="12" r="1"/>
      <circle cx="19" cy="12" r="1"/>
      <circle cx="5" cy="12" r="1"/>
    </svg>
  );
}

function RedPacketIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M12 2c0 4-3 5-3 9s3 7 3 11c0-4 3-7 3-11s-3-5-3-9z"/>
      <path d="M12 11c-3 0-5-2-5-5s2-3 5-3 5 2 5 3-2 3-5 3z"/>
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

interface Message {
  id: number;
  userId: number;
  username: string;
  avatar?: string;
  content: string;
  type: string;
  replyTo?: number;
  mentions?: number[];
  imageUrl?: string;
  isPinned: boolean;
  createdAt: string;
  isOnline?: boolean;
}

interface Member {
  userId: number;
  username: string;
  avatar?: string;
  isMember: boolean;
  memberTierName?: string;
  memberBadge?: string;
  memberLevel: number;
  isOnline: boolean;
  isMuted: boolean;
}

export default function ChatRoomPage({ params }: { params: Promise<{ id: string; chatId: string }> }) {
  const resolvedParams = use(params);
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [chatInfo, setChatInfo] = useState<any>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [pinnedMessages, setPinnedMessages] = useState<Message[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [onlineUsers, setOnlineUsers] = useState<number[]>([]);
  const [isMuted, setIsMuted] = useState(false);
  const [lastReadId, setLastReadId] = useState(0);
  const [isAdmin, setIsAdmin] = useState(false);
  const [isOwner, setIsOwner] = useState(false);

  // 消息输入
  const [inputValue, setInputValue] = useState('');
  const [replyingTo, setReplyingTo] = useState<Message | null>(null);
  const [sending, setSending] = useState(false);

  // 侧边栏
  const [showSidebar, setShowSidebar] = useState(false);
  const [sidebarTab, setSidebarTab] = useState<'members' | 'pinned'>('members');

  // 消息列表滚动
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);

  // 消息操作菜单
  const [showActionMenu, setShowActionMenu] = useState(false);
  const [selectedMessage, setSelectedMessage] = useState<Message | null>(null);

  // 加载更多消息
  const [hasMoreMessages, setHasMoreMessages] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);

  // 图片上传
  const [uploadingImage, setUploadingImage] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);

  // 长按计时器
  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressTriggeredRef = useRef(false);

  // 红包相关
  const [showRedPacketModal, setShowRedPacketModal] = useState(false);
  const [showRedPacketDetail, setShowRedPacketDetail] = useState(false);
  const [selectedRedPacket, setSelectedRedPacket] = useState<any>(null);
  const [redPacketForm, setRedPacketForm] = useState({
    type: 'normal' as 'normal' | 'fixed',
    totalAmount: 100,
    totalCount: 10,
    message: ''
  });

  // WebSocket连接
  const wsRef = useRef<ReturnType<typeof createChatWsConnection> | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      setUser(JSON.parse(userStr));
    }
  }, []);

  useEffect(() => {
    if (resolvedParams.id && resolvedParams.chatId && user?.id) {
      loadChat();
    }
  }, [resolvedParams.id, resolvedParams.chatId, user?.id]);

  useEffect(() => {
    // 只在新消息到来时自动滚动到底部（不是加载更多历史消息时）
    if (messages.length > 0 && !loadingMore) {
      const container = messagesContainerRef.current;
      if (container) {
        const isNearBottom = container.scrollHeight - container.scrollTop - container.clientHeight < 150;
        if (isNearBottom) {
          scrollToBottom();
        }
      }
    }
  }, [messages]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const loadChat = async () => {
    setLoading(true);
    try {
      const response = await fetch(
        `/api/channel-pro/${resolvedParams.id}/chat/${resolvedParams.chatId}/messages?userId=${user.id}`
      );
      const data = await response.json();

      if (data.success) {
        setChatInfo(data.chat);
        setMessages(data.messages);
        setPinnedMessages(data.pinnedMessages);
        setOnlineUsers(data.onlineUserIds);
        setIsMuted(data.isMuted);
        setLastReadId(data.lastReadId);
        setHasMoreMessages(data.messages.length >= 50);
      } else {
        alert(data.error || '加载失败');
        router.back();
      }

      // 获取频道信息检查权限
      const channelResponse = await fetch(`/api/channel-pro/${resolvedParams.id}?userId=${user.id}`);
      const channelData = await channelResponse.json();
      if (channelData.success) {
        const channel = channelData.channel;
        setIsOwner(Number(channel.owner_id) === Number(user.id) || Number(channel.ownerId) === Number(user.id));
        setIsAdmin(channel.userStatus?.isAdmin === true || channel.userStatus?.role === 'admin' || channel.userStatus?.role === 'super_admin');
      }

      // 加载成员
      loadMembers();
      
      // 初始化WebSocket连接
      initWebSocket();
    } catch (error) {
      console.error('加载群聊失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const initWebSocket = () => {
    if (wsRef.current) return; // 已连接
    
    const channelId = parseInt(resolvedParams.id);
    const chatId = parseInt(resolvedParams.chatId);
    
    const conn = createChatWsConnection(
      channelId,
      chatId,
      user.id,
      (event: ChatEvent) => {
        switch (event.type) {
          case 'connected':
            console.log('[WS] 已连接到群聊');
            setIsConnected(true);
            break;
            
          case 'chat':
            // 收到新消息
            const newMsg = event.payload as Message;
            setMessages(prev => {
              // 避免重复添加
              if (prev.some(m => m.id === newMsg.id)) return prev;
              return [...prev, newMsg];
            });
            break;
            
          case 'typing':
            // 打字状态
            // 可以添加打字提示UI
            break;
            
          case 'online':
            // 在线状态变化
            const { userId, isOnline } = event.payload;
            setOnlineUsers(prev => {
              if (isOnline && !prev.includes(userId)) {
                return [...prev, userId];
              } else if (!isOnline) {
                return prev.filter(id => id !== userId);
              }
              return prev;
            });
            setMembers(prev => prev.map(m => 
              m.userId === userId ? { ...m, isOnline } : m
            ));
            break;
            
          case 'recall':
            // 消息撤回
            const { messageId } = event.payload;
            setMessages(prev => prev.map(m => 
              m.id === messageId ? { ...m, content: '[消息已撤回]', type: 'recalled' } : m
            ));
            break;
            
          case 'error':
            console.error('[WS] 错误:', event.payload);
            break;
        }
      }
    );
    
    if (conn) {
      wsRef.current = conn;
    }
  };

  const loadMembers = async () => {
    try {
      const response = await fetch(
        `/api/channel-pro/${resolvedParams.id}/chat/${resolvedParams.chatId}/members?userId=${user.id}`
      );
      const data = await response.json();
      if (data.success) {
        setMembers(data.members);
      }
    } catch (error) {
      console.error('加载成员失败:', error);
    }
  };

  // 加载更多历史消息
  const loadMoreMessages = async () => {
    if (loadingMore || !hasMoreMessages || messages.length === 0) return;
    setLoadingMore(true);
    try {
      const oldestMsgId = messages[0]?.id;
      const response = await fetch(
        `/api/channel-pro/${resolvedParams.id}/chat/${resolvedParams.chatId}/messages?userId=${user.id}&before=${oldestMsgId}&limit=50`
      );
      const data = await response.json();
      if (data.success) {
        const olderMessages = data.messages || [];
        setMessages(prev => [...olderMessages, ...prev]);
        setHasMoreMessages(olderMessages.length >= 50);
      }
    } catch (error) {
      console.error('加载更多消息失败:', error);
    } finally {
      setLoadingMore(false);
    }
  };

  // 清理WebSocket连接
  useEffect(() => {
    return () => {
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, []);

  const handleSendMessage = async () => {
    if (!inputValue.trim() || sending || isMuted) return;

    const content = inputValue.trim();
    setSending(true);
    
    try {
      // 优先使用WebSocket发送
      if (wsRef.current && isConnected) {
        wsRef.current.send({
          type: 'chat',
          payload: {
            content,
            type: 'text',
            replyTo: replyingTo?.id
          }
        });
        setInputValue('');
        setReplyingTo(null);
      } else {
        // 退回到HTTP API
        const body: any = {
          userId: user.id,
          content,
          type: 'text'
        };

        if (replyingTo) {
          body.replyTo = replyingTo.id;
        }

        const response = await fetch(
          `/api/channel-pro/${resolvedParams.id}/chat/${resolvedParams.chatId}/messages`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
          }
        );

        const data = await response.json();
        if (data.success) {
          const newMessage: Message = {
            id: data.message.id,
            userId: user.id,
            username: user.username || '用户',
            content,
            type: 'text',
            replyTo: replyingTo?.id,
            isPinned: false,
            createdAt: data.message.createdAt
          };
          
          setMessages(prev => [...prev, newMessage]);
          setInputValue('');
          setReplyingTo(null);
        } else {
          alert(data.error || '发送失败');
        }
      }
    } catch (error) {
      console.error('发送消息失败:', error);
      alert('发送失败');
    } finally {
      setSending(false);
    }
  };

  // 图片上传处理
  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;

    // 校验文件类型和大小
    if (!file.type.startsWith('image/')) {
      alert('请选择图片文件');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      alert('图片大小不能超过5MB');
      return;
    }

    setUploadingImage(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('userId', String(user.id));

      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await response.json();
      if (data.success && data.fileUrl) {
        // 发送图片消息
        if (wsRef.current && isConnected) {
          wsRef.current.send({
            type: 'chat',
            payload: {
              content: '[图片]',
              type: 'image',
              imageUrl: data.fileUrl,
              replyTo: replyingTo?.id
            }
          });
          setReplyingTo(null);
        } else {
          const msgResponse = await fetch(
            `/api/channel-pro/${resolvedParams.id}/chat/${resolvedParams.chatId}/messages`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                userId: user.id,
                content: '[图片]',
                type: 'image',
                imageUrl: data.fileUrl,
                replyTo: replyingTo?.id
              })
            }
          );
          const msgData = await msgResponse.json();
          if (msgData.success) {
            setMessages(prev => [...prev, {
              id: msgData.message.id,
              userId: user.id,
              username: user.username || '用户',
              content: '[图片]',
              type: 'image',
              imageUrl: data.fileUrl,
              replyTo: replyingTo?.id,
              isPinned: false,
              createdAt: msgData.message.createdAt
            }]);
            setReplyingTo(null);
          } else {
            alert(msgData.error || '发送图片失败');
          }
        }
      } else {
        alert(data.error || '上传图片失败');
      }
    } catch (error) {
      console.error('上传图片失败:', error);
      alert('上传图片失败');
    } finally {
      setUploadingImage(false);
      // 重置 input 以允许重复选择同一文件
      if (imageInputRef.current) {
        imageInputRef.current.value = '';
      }
    }
  };

  const handleRecall = async (messageId: number) => {
    try {
      // 优先使用WebSocket撤回
      if (wsRef.current && isConnected) {
        wsRef.current.send({
          type: 'recall',
          payload: { messageId }
        });
        setShowActionMenu(false);
        return;
      }
      
      // 退回到HTTP API
      const response = await fetch(
        `/api/channel-pro/${resolvedParams.id}/chat/${resolvedParams.chatId}/messages`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: user.id,
            action: 'recall',
            messageId
          })
        }
      );

      const data = await response.json();
      if (data.success) {
        setMessages(messages.map(m => 
          m.id === messageId ? { ...m, content: '[消息已撤回]', type: 'recalled' } : m
        ));
        setShowActionMenu(false);
      } else {
        alert(data.error || '撤回失败');
      }
    } catch (error) {
      console.error('撤回失败:', error);
    }
  };

  const handleDelete = async (messageId: number) => {
    if (!confirm('确定要删除这条消息吗？')) return;

    try {
      const response = await fetch(
        `/api/channel-pro/${resolvedParams.id}/chat/${resolvedParams.chatId}/messages?userId=${user.id}&messageId=${messageId}`,
        { method: 'DELETE' }
      );

      const data = await response.json();
      if (data.success) {
        setMessages(messages.filter(m => m.id !== messageId));
        setShowActionMenu(false);
      } else {
        alert(data.error || '删除失败');
      }
    } catch (error) {
      console.error('删除失败:', error);
    }
  };

  const handlePin = async (messageId: number, isPinned: boolean) => {
    try {
      const response = await fetch(
        `/api/channel-pro/${resolvedParams.id}/chat/${resolvedParams.chatId}/messages`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: user.id,
            action: 'pin',
            messageId,
            isPinned: !isPinned
          })
        }
      );

      const data = await response.json();
      if (data.success) {
        setMessages(messages.map(m => 
          m.id === messageId ? { ...m, isPinned: !isPinned } : m
        ));
        
        if (!isPinned) {
          const msg = messages.find(m => m.id === messageId);
          if (msg) {
            setPinnedMessages([...pinnedMessages, { ...msg, isPinned: true }]);
          }
        } else {
          setPinnedMessages(pinnedMessages.filter(m => m.id !== messageId));
        }
        
        setShowActionMenu(false);
      } else {
        alert(data.error || '操作失败');
      }
    } catch (error) {
      console.error('操作失败:', error);
    }
  };

  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const isToday = date.toDateString() === now.toDateString();
    
    if (isToday) {
      return date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
    }
    
    return `${date.getMonth() + 1}/${date.getDate()} ${date.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}`;
  };

  const openMessageAction = (message: Message) => {
    setSelectedMessage(message);
    setShowActionMenu(true);
  };

  // 红包功能
  const handleCreateRedPacket = async () => {
    if (!redPacketForm.totalAmount || !redPacketForm.totalCount) {
      alert('请填写完整信息');
      return;
    }

    if (redPacketForm.totalAmount < redPacketForm.totalCount) {
      alert('总金额不能少于红包数量');
      return;
    }

    try {
      const response = await fetch(
        `/api/channel-pro/${resolvedParams.id}/chat/${resolvedParams.chatId}/red-packets`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            userId: user.id,
            packetType: redPacketForm.type,
            totalAmount: redPacketForm.totalAmount,
            totalCount: redPacketForm.totalCount,
            message: redPacketForm.message
          })
        }
      );

      const data = await response.json();
      if (data.success) {
        // 发送红包消息
        const packet = data.packet;
        const packetMessage: Message = {
          id: packet.id + 1000000, // 临时ID，避免冲突
          userId: user.id,
          username: user.username || '用户',
          content: packet.message || '恭喜发财，大吉大利',
          type: 'red_packet',
          isPinned: false,
          createdAt: packet.createdAt
        };
        
        setMessages(prev => [...prev, packetMessage]);
        setShowRedPacketModal(false);
        setRedPacketForm({ type: 'normal', totalAmount: 100, totalCount: 10, message: '' });
      } else {
        alert(data.error || '创建失败');
      }
    } catch (error) {
      console.error('创建红包失败:', error);
    }
  };

  const handleClaimRedPacket = async (packetId: number) => {
    try {
      const response = await fetch(
        `/api/channel-pro/${resolvedParams.id}/chat/${resolvedParams.chatId}/red-packets/${packetId}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: user.id })
        }
      );

      const data = await response.json();
      if (data.success) {
        alert(`领取成功！获得 ${data.claim.amount} 火币`);
        setShowRedPacketDetail(false);
        // 重新加载红包详情
        loadRedPacketDetail(packetId);
      } else {
        alert(data.error || '领取失败');
      }
    } catch (error) {
      console.error('领取红包失败:', error);
    }
  };

  const loadRedPacketDetail = async (packetId: number) => {
    try {
      const response = await fetch(
        `/api/channel-pro/${resolvedParams.id}/chat/${resolvedParams.chatId}/red-packets?packetId=${packetId}&userId=${user.id}`
      );
      const data = await response.json();
      if (data.success) {
        setSelectedRedPacket(data.packet);
        setShowRedPacketDetail(true);
      }
    } catch (error) {
      console.error('加载红包详情失败:', error);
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
    <ResponsiveLayout user={user} title="频道聊天" showRightPanel={false}>
    <div className="min-h-screen bg-[#0f1117] flex flex-col pb-16">
      {/* 头部 */}
      <div className="sticky top-0 z-20 lg-topbar">
        <div className="flex items-center justify-between px-4 h-12">
          <button
            onClick={() => router.back()}
            className="w-8 h-8 flex items-center justify-center"
          >
            <ChevronLeftIcon size={20} />
          </button>
          <div className="text-center">
            <h1 className="font-semibold text-[#f9fafb]">{chatInfo?.name || '群聊'}</h1>
            <p className="text-xs text-[#6b7280]">{onlineUsers.length} 人在线</p>
          </div>
          <button
            onClick={() => setShowSidebar(true)}
            className="w-8 h-8 flex items-center justify-center"
          >
            <UsersIcon size={18} />
          </button>
        </div>

        {/* 置顶消息 */}
        {pinnedMessages.length > 0 && (
          <div className="px-4 py-2 bg-[#0f1117] border-b border-[#23272f]">
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#6b7280]">📌 置顶</span>
              <p className="text-sm text-[#9ca3af] truncate">
                {pinnedMessages[0].username}: {pinnedMessages[0].content}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* 禁言提示 */}
      {isMuted && (
        <div className="mx-4 mt-2 p-2 bg-red-500/10 text-red-400 text-xs text-center rounded-lg">
          您已被禁言，无法发送消息
        </div>
      )}

      {/* 消息列表 */}
      <div 
        ref={messagesContainerRef}
        className="flex-1 overflow-y-auto p-4 space-y-4"
      >
        {/* 加载更多 */}
        {hasMoreMessages && (
          <div className="text-center py-2">
            <button
              onClick={loadMoreMessages}
              disabled={loadingMore}
              className="px-4 py-2 text-sm text-[#9ca3af] hover:text-[#e5e7eb] disabled:opacity-50"
            >
              {loadingMore ? '加载中...' : '加载更多消息'}
            </button>
          </div>
        )}
        {messages.map((message) => {
          const isOwn = message.userId === user?.id;
          const showAvatar = !isOwn;

          return (
            <div
              key={message.id}
              className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}
            >
              <div className={`flex gap-2 max-w-[75%] ${isOwn ? 'flex-row-reverse' : ''}`}>
                {showAvatar && (
                  <div className="w-8 h-8 bg-[#2d323c] rounded-full flex items-center justify-center text-sm font-medium text-[#9ca3af] flex-shrink-0">
                    {message.username?.charAt(0).toUpperCase()}
                  </div>
                )}
                
                <div>
                  {showAvatar && (
                    <p className="text-xs text-[#6b7280] mb-1 ml-1">{message.username}</p>
                  )}
                  
                  <div
                    className={`px-3 py-2 rounded-2xl ${
                      isOwn 
                        ? 'bg-gray-900 text-white rounded-tr-sm' 
                        : 'bg-[#181b22] text-[#e5e7eb] rounded-tl-sm'
                    } ${message.isPinned ? 'ring-2 ring-yellow-400' : ''}`}
                    onTouchStart={() => {
                      longPressTriggeredRef.current = false;
                      longPressTimerRef.current = setTimeout(() => {
                        longPressTriggeredRef.current = true;
                        openMessageAction(message);
                      }, 500);
                    }}
                    onTouchEnd={() => {
                      if (longPressTimerRef.current) {
                        clearTimeout(longPressTimerRef.current);
                        longPressTimerRef.current = null;
                      }
                    }}
                    onTouchMove={() => {
                      if (longPressTimerRef.current) {
                        clearTimeout(longPressTimerRef.current);
                        longPressTimerRef.current = null;
                      }
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      openMessageAction(message);
                    }}
                    onDoubleClick={() => {
                      if (!longPressTriggeredRef.current) {
                        openMessageAction(message);
                      }
                    }}
                  >
                    {/* 回复引用 */}
                    {message.replyTo && (
                      <div className={`text-xs mb-1 pb-1 border-b ${
                        isOwn ? 'border-gray-700 text-[#6b7280]' : 'border-[#23272f] text-[#6b7280]'
                      }`}>
                        {messages.find(m => m.id === message.replyTo)?.content || '消息已删除'}
                      </div>
                    )}
                    
                    {/* 消息内容 */}
                    {message.type === 'recalled' ? (
                      <p className="text-sm italic opacity-60">{message.content}</p>
                    ) : message.type === 'red_packet' ? (
                      // 红包消息
                      <div
                        className="bg-gradient-to-br from-red-500 to-red-600 text-white p-4 rounded-xl cursor-pointer"
                        onClick={() => {
                          const packetId = message.id - 1000000; // 从临时ID获取实际红包ID
                          loadRedPacketDetail(packetId);
                        }}
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-12 h-12 bg-[#181b22]/20 rounded-full flex items-center justify-center">
                            <span className="text-2xl">🧧</span>
                          </div>
                          <div className="flex-1">
                            <p className="text-sm font-medium">恭喜发财，大吉大利</p>
                            <p className="text-xs opacity-80">{message.content}</p>
                          </div>
                        </div>
                      </div>
                    ) : message.type === 'image' || message.imageUrl ? (
                      <div>
                        {message.content !== '[图片]' && (
                          <p className="text-sm break-words mb-1">{message.content}</p>
                        )}
                        {message.imageUrl && (
                          <img src={message.imageUrl} alt="" className="max-w-full rounded-lg cursor-pointer" onClick={() => window.open(message.imageUrl, '_blank')} />
                        )}
                      </div>
                    ) : (
                      <p className="text-sm break-words">{message.content}</p>
                    )}
                  </div>
                  
                  <div className={`flex items-center gap-2 mt-1 ${isOwn ? 'justify-end' : ''}`}>
                    <span className="text-xs text-[#6b7280]">{formatTime(message.createdAt)}</span>
                    {message.isPinned && <span className="text-xs text-yellow-500">📌</span>}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* 回复提示 */}
      {replyingTo && (
        <div className="px-4 py-2 bg-[#23272f] border-t border-[#2d323c] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xs text-[#6b7280]">回复 {replyingTo.username}:</span>
            <p className="text-sm text-[#9ca3af] truncate">{replyingTo.content}</p>
          </div>
          <button onClick={() => setReplyingTo(null)}>
            <XIcon size={16} />
          </button>
        </div>
      )}

      {/* 输入框 */}
      <div className="sticky bottom-16 bg-[#181b22] border-t border-[#23272f] p-3">
        <input
          ref={imageInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleImageUpload}
        />
        <div className="flex items-center gap-2">
          <button 
            onClick={() => imageInputRef.current?.click()}
            disabled={uploadingImage}
            className="w-10 h-10 flex items-center justify-center text-[#6b7280] disabled:opacity-50"
            title="发送图片"
          >
            {uploadingImage ? (
              <div className="w-5 h-5 border-2 border-gray-400 border-t-transparent rounded-full animate-spin" />
            ) : (
              <ImageIcon size={20} />
            )}
          </button>
          <button
            onClick={() => setShowRedPacketModal(true)}
            className="w-10 h-10 flex items-center justify-center text-red-500"
            title="发红包"
          >
            <RedPacketIcon size={20} />
          </button>
          <input
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSendMessage();
              }
            }}
            placeholder={isMuted ? '您已被禁言' : '输入消息...'}
            disabled={isMuted}
            className="flex-1 px-4 py-2 bg-[#23272f] rounded-full text-sm focus:outline-none focus:ring-2 focus:ring-gray-300 disabled:opacity-50"
          />
          <button
            onClick={handleSendMessage}
            disabled={sending || !inputValue.trim() || isMuted}
            className="w-10 h-10 bg-gray-900 text-white rounded-full flex items-center justify-center disabled:bg-gray-300"
          >
            <SendIcon size={18} />
          </button>
        </div>
      </div>

      {/* 侧边栏 */}
      {showSidebar && (
        <div className="fixed inset-0 z-50 bg-black/50 flex">
          <div className="ml-auto w-72 bg-[#181b22] h-full flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-4 border-b border-[#23272f]">
              <div className="flex gap-4">
                <button
                  onClick={() => setSidebarTab('members')}
                  className={`text-sm font-medium ${sidebarTab === 'members' ? 'text-[#f9fafb]' : 'text-[#6b7280]'}`}
                >
                  成员
                </button>
                <button
                  onClick={() => setSidebarTab('pinned')}
                  className={`text-sm font-medium ${sidebarTab === 'pinned' ? 'text-[#f9fafb]' : 'text-[#6b7280]'}`}
                >
                  置顶
                </button>
              </div>
              <button onClick={() => setShowSidebar(false)}>
                <XIcon size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto">
              {sidebarTab === 'members' ? (
                <div className="p-4 space-y-3">
                  {members.map((member) => (
                    <div key={member.userId} className="flex items-center gap-3">
                      <div className="relative">
                        <div className="w-10 h-10 bg-[#2d323c] rounded-full flex items-center justify-center text-sm font-medium">
                          {member.username?.charAt(0).toUpperCase()}
                        </div>
                        {member.isOnline && (
                          <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-green-500 rounded-full border-2 border-white" />
                        )}
                      </div>
                      <div className="flex-1">
                        <p className="text-sm font-medium">{member.username}</p>
                        {member.memberTierName && (
                          <p className="text-xs text-[#6b7280]">{member.memberBadge} {member.memberTierName}</p>
                        )}
                      </div>
                      {member.isMuted && (
                        <span className="text-xs text-red-500">禁言</span>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 space-y-3">
                  {pinnedMessages.length === 0 ? (
                    <p className="text-center text-[#6b7280] text-sm py-10">暂无置顶消息</p>
                  ) : (
                    pinnedMessages.map((msg) => (
                      <div key={msg.id} className="p-3 bg-[#0f1117] rounded-lg">
                        <p className="text-xs text-[#6b7280] mb-1">{msg.username}</p>
                        <p className="text-sm">{msg.content}</p>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
          <div className="flex-1" onClick={() => setShowSidebar(false)} />
        </div>
      )}

      {/* 消息操作菜单 */}
      {showActionMenu && selectedMessage && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end" onClick={() => setShowActionMenu(false)}>
          <div className="lg-modal w-full rounded-t-2xl p-4" onClick={(e) => e.stopPropagation()}>
            <div className="space-y-2">
              {/* 复制 */}
              {selectedMessage.type !== 'recalled' && (
                <button
                  onClick={() => {
                    navigator.clipboard.writeText(selectedMessage.content);
                    setShowActionMenu(false);
                  }}
                  className="w-full py-3 text-[#e5e7eb] font-medium text-center hover:bg-[#0f1117] rounded-lg"
                >
                  复制
                </button>
              )}

              {/* 回复 */}
              <button
                onClick={() => {
                  setReplyingTo(selectedMessage);
                  setShowActionMenu(false);
                }}
                className="w-full py-3 text-[#e5e7eb] font-medium text-center hover:bg-[#0f1117] rounded-lg"
              >
                回复
              </button>

              {/* 自己的消息：撤回 */}
              {selectedMessage.userId === user?.id && selectedMessage.type !== 'recalled' && (
                <button
                  onClick={() => handleRecall(selectedMessage.id)}
                  className="w-full py-3 text-[#e5e7eb] font-medium text-center hover:bg-[#0f1117] rounded-lg"
                >
                  撤回
                </button>
              )}

              {/* 管理员/频道主：置顶/删除 */}
              {(isAdmin || isOwner) && (
                <>
                  <button
                    onClick={() => handlePin(selectedMessage.id, selectedMessage.isPinned)}
                    className="w-full py-3 text-[#e5e7eb] font-medium text-center hover:bg-[#0f1117] rounded-lg"
                  >
                    {selectedMessage.isPinned ? '取消置顶' : '置顶'}
                  </button>
                  <button
                    onClick={() => handleDelete(selectedMessage.id)}
                    className="w-full py-3 text-red-500 font-medium text-center hover:bg-[#0f1117] rounded-lg"
                  >
                    删除
                  </button>
                </>
              )}

              <button
                onClick={() => setShowActionMenu(false)}
                className="w-full py-3 text-[#6b7280] text-center hover:bg-[#0f1117] rounded-lg"
              >
                取消
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 发红包弹窗 */}
      {showRedPacketModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setShowRedPacketModal(false)}>
          <div className="lg-modal w-full max-w-md p-6" onClick={(e) => e.stopPropagation()}>
            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-red-500/15 rounded-full flex items-center justify-center mx-auto mb-3">
                <span className="text-4xl">🧧</span>
              </div>
              <h2 className="text-xl font-bold">发红包</h2>
            </div>

            <div className="space-y-4">
              {/* 红包类型 */}
              <div>
                <label className="block text-sm text-[#9ca3af] mb-2">红包类型</label>
                <div className="flex gap-2">
                  <button
                    onClick={() => setRedPacketForm({ ...redPacketForm, type: 'normal' })}
                    className={`flex-1 py-3 rounded-xl font-medium ${
                      redPacketForm.type === 'normal' ? 'bg-red-500 text-white' : 'bg-[#23272f] text-[#9ca3af]'
                    }`}
                  >
                    随机红包
                  </button>
                  <button
                    onClick={() => setRedPacketForm({ ...redPacketForm, type: 'fixed' })}
                    className={`flex-1 py-3 rounded-xl font-medium ${
                      redPacketForm.type === 'fixed' ? 'bg-red-500 text-white' : 'bg-[#23272f] text-[#9ca3af]'
                    }`}
                  >
                    定额红包
                  </button>
                </div>
              </div>

              {/* 总金额 */}
              <div>
                <label className="block text-sm text-[#9ca3af] mb-2">总金额（火币）</label>
                <input
                  type="number"
                  value={redPacketForm.totalAmount}
                  onChange={(e) => setRedPacketForm({ ...redPacketForm, totalAmount: parseInt(e.target.value) || 0 })}
                  className="w-full px-4 py-3 lg-input rounded-xl text-lg font-medium focus:outline-none focus:ring-2 focus:ring-red-500"
                  placeholder="0"
                />
              </div>

              {/* 红包数量 */}
              <div>
                <label className="block text-sm text-[#9ca3af] mb-2">红包个数</label>
                <input
                  type="number"
                  value={redPacketForm.totalCount}
                  onChange={(e) => setRedPacketForm({ ...redPacketForm, totalCount: parseInt(e.target.value) || 0 })}
                  className="w-full px-4 py-3 lg-input rounded-xl text-lg font-medium focus:outline-none focus:ring-2 focus:ring-red-500"
                  placeholder="0"
                />
              </div>

              {/* 祝福语 */}
              <div>
                <label className="block text-sm text-[#9ca3af] mb-2">祝福语</label>
                <input
                  type="text"
                  value={redPacketForm.message}
                  onChange={(e) => setRedPacketForm({ ...redPacketForm, message: e.target.value })}
                  className="w-full px-4 py-3 lg-input rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500"
                  placeholder="恭喜发财，大吉大利"
                  maxLength={50}
                />
              </div>
            </div>

            <button
              onClick={handleCreateRedPacket}
              className="w-full mt-6 py-3 bg-red-500 text-white rounded-xl font-medium hover:bg-red-600 transition-colors"
            >
              塞钱进红包
            </button>

            <button
              onClick={() => setShowRedPacketModal(false)}
              className="w-full mt-2 py-3 text-[#6b7280]"
            >
              取消
            </button>
          </div>
        </div>
      )}

      {/* 红包详情弹窗 */}
      {showRedPacketDetail && selectedRedPacket && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={() => setShowRedPacketDetail(false)}>
          <div className="lg-modal w-full max-w-md overflow-hidden" onClick={(e) => e.stopPropagation()}>
            {/* 红包头部 */}
            <div className="bg-gradient-to-br from-red-500 to-red-600 text-white p-6 text-center">
              <div className="w-20 h-20 bg-[#181b22]/20 rounded-full flex items-center justify-center mx-auto mb-3">
                <span className="text-5xl">🧧</span>
              </div>
              <p className="text-2xl font-bold">恭喜发财，大吉大利</p>
              <p className="text-sm opacity-80 mt-1">{selectedRedPacket.message}</p>
            </div>

            {/* 红包信息 */}
            <div className="p-6">
              <div className="text-center mb-6">
                <p className="text-4xl font-bold text-[#f9fafb]">
                  {selectedRedPacket.userClaim ? selectedRedPacket.userClaim.amount : selectedRedPacket.remainAmount}
                </p>
                <p className="text-sm text-[#9ca3af]">
                  {selectedRedPacket.userClaim ? '个火币' : '个火币可抢'}
                </p>
              </div>

              {/* 领取按钮 */}
              {!selectedRedPacket.userClaim && selectedRedPacket.status === 'active' && (
                <button
                  onClick={() => handleClaimRedPacket(selectedRedPacket.id)}
                  className="w-full py-3 bg-red-500 text-white rounded-xl font-medium hover:bg-red-600 transition-colors mb-4"
                >
                  抢红包
                </button>
              )}

              {/* 统计信息 */}
              <div className="flex justify-around text-center mb-6">
                <div>
                  <p className="text-lg font-bold text-[#f9fafb]">{selectedRedPacket.totalCount}</p>
                  <p className="text-xs text-[#9ca3af]">总个数</p>
                </div>
                <div>
                  <p className="text-lg font-bold text-[#f9fafb]">{selectedRedPacket.totalAmount}</p>
                  <p className="text-xs text-[#9ca3af]">总金额</p>
                </div>
                <div>
                  <p className="text-lg font-bold text-[#f9fafb]">{selectedRedPacket.remainCount}</p>
                  <p className="text-xs text-[#9ca3af]">剩余</p>
                </div>
              </div>

              {/* 领取记录 */}
              <div>
                <h3 className="text-sm font-medium text-[#9ca3af] mb-3">领取记录</h3>
                {selectedRedPacket.claims && selectedRedPacket.claims.length > 0 ? (
                  <div className="space-y-2 max-h-48 overflow-y-auto">
                    {selectedRedPacket.claims.map((claim: any, index: number) => (
                      <div key={claim.userId} className="flex items-center justify-between py-2">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-[#2d323c] rounded-full flex items-center justify-center text-sm font-medium">
                            {claim.username?.charAt(0).toUpperCase()}
                          </div>
                          <span className="text-sm">{claim.username}</span>
                          {index === 0 && <span className="text-xs text-orange-500">手气最佳</span>}
                        </div>
                        <span className="text-sm font-medium text-orange-500">{claim.amount} 火币</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-center text-[#6b7280] text-sm py-4">还没有人领取</p>
                )}
              </div>
            </div>

            <button
              onClick={() => setShowRedPacketDetail(false)}
              className="w-full py-3 border-t border-[#23272f] text-[#9ca3af]"
            >
              关闭
            </button>
          </div>
        </div>
      )}

      <BottomNavigation />
    </div>
    </ResponsiveLayout>
  );
}
