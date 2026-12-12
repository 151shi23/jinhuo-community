'use client';

/**
 * 公共聊天室（全站唯一聊天入口）
 * 已删除私信/群聊/好友申请/拉黑等 v2 功能，仅保留全员公共聊天室
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import { useFeatureRestriction } from '@/components/aegis/AegisProvider';
import AdBanner from '@/components/AdBanner';
import {
  SendIcon,
  ChevronLeftIcon,
  UsersIcon,
  LoaderIcon,
  RefreshIcon,
  MessageCircleIcon,
  XIcon,
} from '@/components/icons';

interface ChatMessage {
  id: number;
  userId: number;
  content: string;
  voiceUrl: string | null;
  replyToId: number | null;
  replyToContent: string | null;
  createdAt: string;
  user: {
    id: number;
    username: string;
    avatar: string | null;
  };
  isRead?: boolean;
}

interface CurrentUser {
  id: number;
  token: string;
  username?: string;
}

function formatTime(dateStr: string): string {
  const d = new Date(dateStr.includes('T') ? dateStr : dateStr.replace(' ', 'T'));
  if (isNaN(d.getTime())) return '';
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  if (isToday) return `${hh}:${mm}`;
  return `${d.getMonth() + 1}/${d.getDate()} ${hh}:${mm}`;
}

export default function ChatPage() {
  const router = useRouter();
  const { restriction: chatRestrictionInfo } = useFeatureRestriction('chat_send');
  const chatRestriction = chatRestrictionInfo && !chatRestrictionInfo.allowed ? chatRestrictionInfo.remainingTimeFormatted || chatRestrictionInfo.reason || '该功能已被限制' : null;
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [onlineCount, setOnlineCount] = useState<number>(0);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);

  const listRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const stickToBottomRef = useRef(true);
  const lastIdRef = useRef<number>(0);
  const initialLoadedRef = useRef(false);

  const scrollToBottom = useCallback((smooth = false) => {
    bottomRef.current?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto' });
  }, []);

  // 登录态（兼容旧缓存：user 内未嵌 token 时回退独立 token 键）
  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (!userStr) {
      router.push('/login');
      return;
    }
    try {
      const parsed = JSON.parse(userStr);
      if (!parsed.token) parsed.token = localStorage.getItem('token') || '';
      setUser(parsed);
    } catch {
      router.push('/login');
    }
  }, [router]);

  const loadMessages = useCallback(
    async (isRefresh = false) => {
      try {
        const res = await fetch('/api/chat/messages?limit=100', {
          cache: 'no-store',
        });
        const data = await res.json();
        if (data.success && Array.isArray(data.messages)) {
          const list: ChatMessage[] = data.messages;
          if (!initialLoadedRef.current || isRefresh) {
            setMessages(list);
            initialLoadedRef.current = true;
            requestAnimationFrame(() => scrollToBottom(false));
          } else {
            const maxId = list.length ? list[list.length - 1].id : 0;
            if (maxId !== lastIdRef.current) {
              const isNewer = maxId > lastIdRef.current;
              lastIdRef.current = maxId;
              setMessages((prev) => {
                const seen = new Set(prev.map((m) => m.id));
                const merged = [...prev, ...list.filter((m) => !seen.has(m.id))];
                merged.sort((a, b) => a.id - b.id);
                return merged.slice(-300);
              });
              if (isNewer && stickToBottomRef.current) {
                requestAnimationFrame(() => scrollToBottom(true));
              }
            }
          }
          if (list.length) lastIdRef.current = list[list.length - 1].id;
        }
      } catch {
        /* 网络抖动忽略，下轮轮询重试 */
      } finally {
        setLoading(false);
      }
    },
    [scrollToBottom]
  );

  // 在线人数
  const loadOnline = useCallback(async () => {
    try {
      const res = await fetch('/api/online-users', { cache: 'no-store' });
      const data = await res.json();
      if (data.success) setOnlineCount(data.onlineCount ?? 0);
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    loadMessages(true);
    loadOnline();
    const msgTimer = setInterval(() => {
      if (document.visibilityState === 'visible') loadMessages();
    }, 3000);
    const onlineTimer = setInterval(() => {
      if (document.visibilityState === 'visible') loadOnline();
    }, 15000);
    return () => {
      clearInterval(msgTimer);
      clearInterval(onlineTimer);
    };
  }, [loadMessages, loadOnline]);

  const handleSend = async () => {
    const content = input.trim();
    if (!content || !user?.token || sending) return;
    setSending(true);
    try {
      const res = await fetch('/api/chat/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${user.token}`,
        },
        body: JSON.stringify({
          content,
          replyToId: replyTo?.id ?? null,
          replyToContent: replyTo ? `${replyTo.user.username}：${replyTo.content}`.slice(0, 120) : null,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setInput('');
        setReplyTo(null);
        stickToBottomRef.current = true;
        await loadMessages(true);
        requestAnimationFrame(() => scrollToBottom(true));
      } else {
        alert(data.error || '发送失败');
      }
    } catch {
      alert('发送失败，请检查网络');
    } finally {
      setSending(false);
    }
  };

  const isMine = (m: ChatMessage) => user && m.userId === user.id;

  return (
    <ResponsiveLayout title="聊天室">
      <div className="pb-20 lg:pb-0">
        {/* 顶栏 */}
        <div className="sticky top-0 z-30 lg-topbar">
          <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <button
                onClick={() => router.back()}
                className="lg:hidden p-2 -ml-2 rounded-lg text-[#9ca3af] hover:text-white transition-colors"
                aria-label="返回"
              >
                <ChevronLeftIcon size={20} />
              </button>
              <MessageCircleIcon size={20} className="text-[#f59e0b] shrink-0" />
              <div className="min-w-0">
                <h1 className="font-bold text-[#f9fafb] text-sm leading-tight truncate">公共聊天室</h1>
                <p className="text-[11px] text-[#9ca3af] flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#22c55e] inline-block" />
                  {onlineCount} 人在线
                </p>
              </div>
            </div>
            <button
              onClick={() => {
                loadMessages(true);
                loadOnline();
              }}
              className="lg-icon-btn"
              aria-label="刷新"
            >
              <RefreshIcon size={16} />
            </button>
          </div>
        </div>

        {/* 聊天室顶部广告 */}
        <div className="max-w-3xl mx-auto px-3 pt-3">
          <AdBanner slotId="chat_top" showFallback={false} />
        </div>

        {/* 消息区 */}
        <div className="max-w-3xl mx-auto px-3">
          <div
            ref={listRef}
            onScroll={(e) => {
              const el = e.currentTarget;
              stickToBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
            }}
            className="lg-card mt-3 rounded-xl px-3 py-4 h-[calc(100vh-220px)] min-h-[360px] overflow-y-auto"
          >
            {loading ? (
              <div className="h-full flex flex-col items-center justify-center gap-2 text-[#6b7280]">
                <LoaderIcon size={22} className="animate-spin" />
                <span className="text-xs">正在加载聊天记录...</span>
              </div>
            ) : messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center gap-2 text-[#6b7280]">
                <MessageCircleIcon size={36} className="opacity-40" />
                <p className="text-sm">还没有人发言，来说第一句吧</p>
              </div>
            ) : (
              <div className="space-y-4">
                {messages.map((m) => {
                  const mine = isMine(m);
                  return (
                    <div key={m.id} className={`flex gap-2.5 ${mine ? 'flex-row-reverse' : ''}`}>
                      {/* 头像 */}
                      <div className="shrink-0">
                        {m.user.avatar ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={m.user.avatar}
                            alt={m.user.username}
                            className="w-9 h-9 rounded-full object-cover"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-[#2d323c] flex items-center justify-center text-xs font-bold text-[#9ca3af]">
                            {(m.user.username || '?').charAt(0).toUpperCase()}
                          </div>
                        )}
                      </div>
                      {/* 气泡 */}
                      <div className={`min-w-0 max-w-[78%] ${mine ? 'items-end text-right' : 'items-start'} flex flex-col`}>
                        <div className={`flex items-center gap-2 mb-1 ${mine ? 'flex-row-reverse' : ''}`}>
                          <span className="text-xs font-medium text-[#9ca3af] truncate max-w-[140px]">
                            {mine ? '我' : m.user.username || '用户'}
                          </span>
                          <span className="text-[10px] text-[#6b7280]">{formatTime(m.createdAt)}</span>
                        </div>
                        {m.replyToContent && (
                          <div className={`text-[11px] text-[#6b7280] border-l-2 border-[#2d323c] pl-2 mb-1 truncate max-w-full ${mine ? 'text-left' : ''}`}>
                            {m.replyToContent}
                          </div>
                        )}
                        <div
                          className={`px-3 py-2 rounded-xl text-sm leading-relaxed break-words text-left ${
                            mine
                              ? 'lg-accent-bubble rounded-tr-sm text-[#0f1117]'
                              : 'lg-soft rounded-tl-sm text-[#e5e7eb]'
                          }`}
                        >
                          {m.content}
                        </div>
                        {!mine && (
                          <button
                            onClick={() => setReplyTo(m)}
                            className="mt-1 text-[10px] text-[#6b7280] hover:text-[#f59e0b] transition-colors opacity-0 group-hover:opacity-100 md:opacity-60"
                          >
                            回复
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        </div>

        {/* 回复条 */}
        {replyTo && (
          <div className="max-w-3xl mx-auto px-3">
            <div className="lg-soft rounded-t-xl px-3 py-2 flex items-center justify-between gap-2 text-xs">
              <span className="text-[#9ca3af] truncate">
                回复 <span className="text-[#f59e0b]">{replyTo.user.username}</span>：{replyTo.content}
              </span>
              <button onClick={() => setReplyTo(null)} className="text-[#6b7280] hover:text-white" aria-label="取消回复">
                <XIcon size={14} />
              </button>
            </div>
          </div>
        )}

        {/* 输入区 */}
        <div className="max-w-3xl mx-auto px-3 pb-4">
          <div className="lg-card rounded-xl p-2 flex items-center gap-2">
            <UsersIcon size={16} className="text-[#6b7280] ml-2 shrink-0 hidden sm:block" />
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder={chatRestriction ? `聊天功能已被限制：${chatRestriction}` : user ? '和大家聊点什么...' : '登录后即可发言'}
              disabled={!user || !!chatRestriction}
              maxLength={500}
              className="flex-1 bg-transparent text-sm text-[#f9fafb] placeholder-[#6b7280] focus:outline-none px-2 py-2"
            />
            <button
              onClick={handleSend}
              disabled={!input.trim() || !user || sending || !!chatRestriction}
              className="lg-accent !p-2.5 rounded-xl disabled:opacity-40"
              aria-label="发送"
            >
              {sending ? <LoaderIcon size={16} className="animate-spin" /> : <SendIcon size={16} />}
            </button>
          </div>
          <p className="text-center text-[10px] text-[#6b7280] mt-2">
            文明发言，共建友好社区
          </p>
        </div>
      </div>
    </ResponsiveLayout>
  );
}
