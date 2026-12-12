'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import AIMarkdown from '@/components/ai/AIMarkdown';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';

// Types
interface ToolCall {
  id: string;
  name: string;
  status: 'running' | 'done' | 'error';
  args?: Record<string, unknown>;
  result?: string;
}

interface Message {
  role: 'user' | 'assistant';
  content: string;
  toolCalls?: ToolCall[];
  thinking?: string;
  timestamp: number;
}

interface Conversation {
  id: string;
  title: string;
  lastMessage: string;
  updatedAt: number;
  messageCount: number;
}

interface Document {
  id: number;
  name: string;
  size: number;
  createdAt: string;
}

// Models
const MODELS = [
  { id: 'gpt5.5', name: 'GPT 5.5', desc: '全能社区助手' },
  { id: 'claude-fable-5', name: 'Claude Fable 5', desc: '高阶推理旗舰' },
];

// Available skills
const AVAILABLE_SKILLS = [
  { id: 'forum', name: '论坛数据', desc: '查询帖子、用户、统计', icon: 'forum' },
  { id: 'wiki', name: 'MC Wiki', desc: '搜索我的世界百科', icon: 'book' },
  { id: 'klpbbs', name: '苦力怕论坛', desc: '搜索KLPBBS帖子', icon: 'search' },
  { id: 'icons', name: 'MC图标', desc: '搜索物品图标资源', icon: 'image' },
  { id: 'image', name: 'AI生图', desc: '生成图片', icon: 'image' },
  { id: 'layout', name: '布局控制', desc: '修改页面布局', icon: 'layout' },
];

// Tool name display mapping
const TOOL_DISPLAY_NAMES: Record<string, string> = {
  get_forum_posts: '获取论坛帖子',
  get_hot_posts: '获取热门帖子',
  get_post_detail: '获取帖子详情',
  get_forum_stats: '获取论坛统计',
  get_user_profile: '获取用户资料',
  get_online_count: '获取在线人数',
  get_user_posts: '获取用户帖子',
  search_users: '搜索用户',
  get_categories: '获取分类列表',
  get_recent_comments: '获取评论',
  get_top_users: '获取用户排行',
  get_my_info: '获取我的信息',
  create_post: '发布帖子',
  create_comment: '发表评论',
  like_post: '点赞帖子',
  generate_image: '生成图片',
  modify_layout: '修改布局',
  search_minecraft_wiki: '搜索MC Wiki',
  get_minecraft_wiki_page: '获取Wiki页面',
  search_klpbbs: '搜索苦力怕论坛',
  get_klpbbs_latest: '获取苦力怕最新帖',
  search_mc_icons: '搜索MC图标',
};

// Quick actions
const QUICK_ACTIONS = [
  { id: 'summarize', label: '总结当前页面', icon: 'summarize' },
  { id: 'translate', label: '翻译内容', icon: 'translate' },
  { id: 'search', label: '搜索相关资料', icon: 'search' },
  { id: 'image', label: '生成配图', icon: 'image' },
];

// SVG icons
const Icons = {
  send: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />,
  stop: <rect x="6" y="6" width="12" height="12" rx="2" />,
  plus: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />,
  menu: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />,
  close: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />,
  chevron: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />,
  back: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />,
  trash: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />,
  upload: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />,
  check: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />,
  user: <path d="M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z" />,
  ai: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />,
  search: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />,
  book: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />,
  image: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />,
  forum: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />,
  layout: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 13a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zM16 13a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z" />,
  summarize: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />,
  translate: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5h12M9 3v2m1.048 9.5A18.022 18.022 0 016.412 9m6.088 9h7M11 21l5-10 5 10M12.751 5C11.783 10.77 8.07 15.61 3 18.129" />,
  spinner: <><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" /></>,
  tool: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />,
  brain: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />,
};

function Icon({ name, className = "w-5 h-5" }: { name: string; className?: string }) {
  return (
    <svg className={className} fill={name === 'user' ? 'currentColor' : 'none'} stroke={name === 'user' ? 'none' : 'currentColor'} viewBox="0 0 24 24">
      {Icons[name as keyof typeof Icons] || Icons.ai}
    </svg>
  );
}

// Tool call display component
function ToolCallItem({ tc }: { tc: ToolCall }) {
  const [expanded, setExpanded] = useState(false);
  const statusColor = tc.status === 'done' ? 'text-green-400' : tc.status === 'error' ? 'text-red-400' : 'text-amber-400';
  const statusText = tc.status === 'done' ? '完成' : tc.status === 'error' ? '失败' : '执行中';
  const displayName = TOOL_DISPLAY_NAMES[tc.name] || tc.name;

  return (
    <div className="border border-[#23272f] rounded-lg overflow-hidden my-2 bg-[#0f1117]">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center gap-2 px-3 py-2.5 hover:bg-[#1a1f2b] transition-colors text-left"
      >
        {tc.status === 'running' ? (
          <svg className="w-4 h-4 text-amber-400 animate-spin flex-shrink-0" fill="none" viewBox="0 0 24 24">
            {Icons.spinner}
          </svg>
        ) : (
          <Icon name={tc.status === 'done' ? 'check' : 'close'} className={`w-4 h-4 flex-shrink-0 ${statusColor}`} />
        )}
        <Icon name="tool" className="w-4 h-4 text-[#6b7280] flex-shrink-0" />
        <span className="text-sm text-[#e5e7eb] flex-1 truncate">{displayName}</span>
        <span className={`text-xs ${statusColor} flex-shrink-0`}>{statusText}</span>
        <svg className={`w-4 h-4 text-[#6b7280] transition-transform flex-shrink-0 ${expanded ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          {Icons.chevron}
        </svg>
      </button>
      {expanded && (
        <div className="px-3 py-2 bg-[#181b22] border-t border-[#23272f] space-y-2">
          {tc.args && Object.keys(tc.args).length > 0 && (
            <div>
              <p className="text-xs text-[#6b7280] mb-1">参数:</p>
              <pre className="text-xs text-[#9ca3af] whitespace-pre-wrap break-words bg-[#0f1117] p-2 rounded">
                {JSON.stringify(tc.args, null, 2).slice(0, 300)}
              </pre>
            </div>
          )}
          {tc.result && (
            <div>
              <p className="text-xs text-[#6b7280] mb-1">结果:</p>
              <pre className="text-xs text-[#9ca3af] whitespace-pre-wrap break-words max-h-40 overflow-y-auto bg-[#0f1117] p-2 rounded">
                {tc.result.slice(0, 500)}{tc.result.length > 500 ? '...' : ''}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// Thinking display component
function ThinkingBlock({ thinking, isStreaming }: { thinking: string; isStreaming: boolean }) {
  const [expanded, setExpanded] = useState(false);

  if (!thinking && !isStreaming) return null;

  return (
    <div className="border border-[#23272f] rounded-lg overflow-hidden my-2 bg-[#0f1117]">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center gap-2 px-3 py-2.5 hover:bg-[#1a1f2b] transition-colors text-left"
      >
        {isStreaming && !thinking ? (
          <svg className="w-4 h-4 text-amber-400 animate-spin flex-shrink-0" fill="none" viewBox="0 0 24 24">
            {Icons.spinner}
          </svg>
        ) : (
          <Icon name="brain" className="w-4 h-4 text-amber-400 flex-shrink-0" />
        )}
        <span className="text-sm text-[#e5e7eb] flex-1">
          {isStreaming && !thinking ? '思考中...' : '思考过程'}
        </span>
        {thinking && (
          <span className="text-xs text-[#6b7280] flex-shrink-0">
            {thinking.length > 100 ? `${thinking.slice(0, 50)}...` : thinking}
          </span>
        )}
        <svg className={`w-4 h-4 text-[#6b7280] transition-transform flex-shrink-0 ${expanded ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
          {Icons.chevron}
        </svg>
      </button>
      {expanded && thinking && (
        <div className="px-3 py-2 bg-[#181b22] border-t border-[#23272f]">
          <p className="text-xs text-[#9ca3af] whitespace-pre-wrap break-words max-h-60 overflow-y-auto">
            {thinking}
          </p>
        </div>
      )}
    </div>
  );
}

export default function AIPage() {
  // State
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [currentConvId, setCurrentConvId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamingStatus, setStreamingStatus] = useState('');
  const [selectedModel, setSelectedModel] = useState('gpt5.5');
  const [documents, setDocuments] = useState<Document[]>([]);
  const [showSidebar, setShowSidebar] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadingDoc, setUploadingDoc] = useState(false);
  const [enabledSkills, setEnabledSkills] = useState<string[]>([]);
  const [showSkills, setShowSkills] = useState(false);

  // Refs
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Auth check
  const isLoggedIn = typeof window !== 'undefined' && !!localStorage.getItem('token');

  // Load data
  useEffect(() => {
    if (!isLoggedIn) return;
    fetchConversations();
    fetchDocuments();
  }, [isLoggedIn]);

  // Auto scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const fetchConversations = async () => {
    try {
      const res = await fetch('/api/ai/memory?action=conversations');
      if (res.ok) {
        const data = await res.json();
        setConversations(data.conversations || []);
      }
    } catch (e) {
      console.error('Failed to fetch conversations:', e);
    }
  };

  const fetchDocuments = async () => {
    try {
      const res = await fetch('/api/ai/memory?action=documents');
      if (res.ok) {
        const data = await res.json();
        setDocuments(data.documents || []);
      }
    } catch (e) {
      console.error('Failed to fetch documents:', e);
    }
  };

  const createNewConversation = () => {
    setCurrentConvId(null);
    setMessages([]);
    setShowSidebar(false);
  };

  const loadConversation = async (convId: string) => {
    try {
      const res = await fetch(`/api/ai/memory?action=conversation&id=${convId}`);
      if (res.ok) {
        const data = await res.json();
        setCurrentConvId(convId);
        setMessages(data.messages || []);
        setShowSidebar(false);
      }
    } catch (e) {
      console.error('Failed to load conversation:', e);
    }
  };

  const deleteConversation = async (convId: string) => {
    if (!confirm('确定删除此对话？')) return;
    try {
      await fetch(`/api/ai/memory?action=delete&id=${convId}`, { method: 'DELETE' });
      setConversations(prev => prev.filter(c => c.id !== convId));
      if (currentConvId === convId) {
        setCurrentConvId(null);
        setMessages([]);
      }
    } catch (e) {
      console.error('Failed to delete conversation:', e);
    }
  };

  const uploadDocument = async (file: File) => {
    setUploadingDoc(true);
    try {
      const text = await file.text();
      const res = await fetch('/api/ai/memory', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'upload_document', name: file.name, content: text }),
      });
      if (res.ok) {
        fetchDocuments();
      } else {
        const data = await res.json();
        setError(data.error || '上传失败');
      }
    } catch {
      setError('上传失败');
    } finally {
      setUploadingDoc(false);
    }
  };

  const deleteDocument = async (docId: number) => {
    try {
      await fetch(`/api/ai/memory?action=document&id=${docId}`, { method: 'DELETE' });
      setDocuments(prev => prev.filter(d => d.id !== docId));
    } catch (e) {
      console.error('Failed to delete document:', e);
    }
  };

  const stopStreaming = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsStreaming(false);
    setStreamingStatus('');
  };

  const toggleSkill = (skillId: string) => {
    setEnabledSkills(prev =>
      prev.includes(skillId)
        ? prev.filter(id => id !== skillId)
        : [...prev, skillId]
    );
  };

  // Helper to update the last assistant message
  const updateAssistantMessage = useCallback((updates: Partial<Message>) => {
    setMessages(prev => {
      const updated = [...prev];
      const lastIdx = updated.length - 1;
      if (lastIdx >= 0 && updated[lastIdx].role === 'assistant') {
        updated[lastIdx] = { ...updated[lastIdx], ...updates };
      }
      return updated;
    });
  }, []);

  const sendMessage = useCallback(async (text: string) => {
    if (!text.trim() || isStreaming) return;
    setError(null);

    const userMessage: Message = { role: 'user', content: text.trim(), timestamp: Date.now() };
    const newMessages = [...messages, userMessage];
    setMessages(newMessages);
    setInput('');
    setIsStreaming(true);
    setStreamingStatus('正在连接...');

    // Create empty assistant message
    const assistantMessage: Message = {
      role: 'assistant',
      content: '',
      toolCalls: [],
      thinking: '',
      timestamp: Date.now(),
    };
    setMessages([...newMessages, assistantMessage]);

    abortControllerRef.current = new AbortController();

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: newMessages.map(m => ({ role: m.role, content: m.content })),
          model: selectedModel,
          conversationId: currentConvId,
          enabledSkills: enabledSkills.length > 0 ? enabledSkills : undefined,
        }),
        signal: abortControllerRef.current.signal,
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({ error: '请求失败' }));
        throw new Error(errData.error || `请求失败 (${res.status})`);
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error('无法读取响应');

      const decoder = new TextDecoder();
      let buffer = '';
      let currentToolCalls: ToolCall[] = [];
      let accumulatedContent = '';
      let accumulatedThinking = '';

      setStreamingStatus('正在思考...');

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        // Process complete SSE events (separated by double newline)
        const events = buffer.split('\n\n');
        buffer = events.pop() || ''; // Keep incomplete event in buffer

        for (const eventBlock of events) {
          if (!eventBlock.trim()) continue;

          // Parse data line from event block
          const lines = eventBlock.split('\n');
          for (const line of lines) {
            if (!line.startsWith('data: ')) continue;

            try {
              const data = JSON.parse(line.slice(6));
              const eventType = data.type;

              switch (eventType) {
                case 'content':
                  if (data.content) {
                    accumulatedContent += data.content;
                    updateAssistantMessage({ content: accumulatedContent });
                  }
                  break;

                case 'thinking':
                  if (data.content) {
                    accumulatedThinking += data.content;
                    updateAssistantMessage({ thinking: accumulatedThinking });
                  }
                  break;

                case 'tool_start':
                  setStreamingStatus(`正在执行: ${TOOL_DISPLAY_NAMES[data.name] || data.name}`);
                  const newTc: ToolCall = {
                    id: `tc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
                    name: data.name,
                    status: 'running',
                    args: data.args,
                  };
                  currentToolCalls = [...currentToolCalls, newTc];
                  updateAssistantMessage({ toolCalls: [...currentToolCalls] });
                  break;

                case 'tool_end':
                  currentToolCalls = currentToolCalls.map(tc =>
                    tc.name === data.name && tc.status === 'running'
                      ? {
                          ...tc,
                          status: 'done' as const,
                          result: typeof data.result === 'string'
                            ? data.result
                            : JSON.stringify(data.result, null, 2),
                        }
                      : tc
                  );
                  updateAssistantMessage({ toolCalls: [...currentToolCalls] });
                  setStreamingStatus('正在思考...');
                  break;

                case 'status':
                  if (data.message) {
                    setStreamingStatus(data.message);
                  }
                  break;

                case 'queue':
                  setStreamingStatus(`排队中... (位置: ${data.position || '?'})`);
                  break;

                case 'error':
                  setError(data.message || '发生错误');
                  break;

                case 'conversation_id':
                  if (data.conversationId) {
                    setCurrentConvId(data.conversationId);
                  }
                  break;

                case 'done':
                  if (data.conversationId) {
                    setCurrentConvId(data.conversationId);
                  }
                  break;
              }
            } catch (parseErr) {
              console.warn('SSE parse error:', parseErr, 'Line:', line);
            }
          }
        }
      }

      // Refresh conversations
      fetchConversations();

    } catch (e: unknown) {
      if (e instanceof Error && e.name === 'AbortError') {
        // User cancelled - keep what we have
      } else {
        const errMsg = e instanceof Error ? e.message : '发生错误';
        setError(errMsg);
        // Show error in the message
        updateAssistantMessage({ content: `错误: ${errMsg}` });
      }
    } finally {
      setIsStreaming(false);
      setStreamingStatus('');
      abortControllerRef.current = null;
    }
  }, [messages, isStreaming, selectedModel, currentConvId, enabledSkills, updateAssistantMessage]);

  const handleQuickAction = (actionId: string) => {
    const prompts: Record<string, string> = {
      summarize: '请总结当前页面的主要内容',
      translate: '请翻译当前页面的主要内容为英文',
      search: '请搜索与当前内容相关的资料',
      image: '请为当前内容生成一张配图',
    };
    sendMessage(prompts[actionId] || '');
  };

  // Not logged in state
  if (!isLoggedIn) {
    return (
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center p-4">
        <div className="text-center">
          <div className="w-16 h-16 bg-amber-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
            <Icon name="ai" className="w-8 h-8 text-amber-400" />
          </div>
          <h1 className="text-xl font-bold text-white mb-2">AI 助手</h1>
          <p className="text-[#9ca3af] mb-6">登录后即可使用 AI 助手功能</p>
          <Link href="/login" className="lg-accent inline-block px-6 py-3 text-[#0f1117] font-medium">
            去登录
          </Link>
        </div>
      </div>
    );
  }

  return (
    <ResponsiveLayout title="AI 助手">
    <div className="min-h-screen bg-[#0f1117] flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-40 lg-topbar">
        <div className="flex items-center justify-between px-4 h-14">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowSidebar(true)}
              className="p-2 -ml-2 text-[#9ca3af] hover:text-white transition-colors"
            >
              <Icon name="menu" />
            </button>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-amber-500/20 rounded-lg flex items-center justify-center">
                <Icon name="ai" className="w-4 h-4 text-amber-400" />
              </div>
              <div>
                <h1 className="text-sm font-medium text-white">AI 助手</h1>
                <p className="text-xs text-[#6b7280]">{MODELS.find(m => m.id === selectedModel)?.name}</p>
              </div>
            </div>
          </div>
          <button
            onClick={createNewConversation}
            className="p-2 text-[#9ca3af] hover:text-white transition-colors"
            title="新建对话"
          >
            <Icon name="plus" />
          </button>
        </div>
      </header>

      {/* Messages */}
      <main className="flex-1 overflow-y-auto px-4 py-6">
        {messages.length === 0 ? (
          <div className="max-w-2xl mx-auto">
            <div className="text-center mb-8">
              <div className="w-20 h-20 bg-amber-500/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <Icon name="ai" className="w-10 h-10 text-amber-400" />
              </div>
              <h2 className="text-xl font-bold text-white mb-2">你好，我是 AI 助手</h2>
              <p className="text-[#9ca3af]">有什么我可以帮助你的吗？</p>
            </div>

            {/* Quick actions */}
            <div className="grid grid-cols-2 gap-3 mb-6">
              {QUICK_ACTIONS.map(action => (
                <button
                  key={action.id}
                  onClick={() => handleQuickAction(action.id)}
                  className="flex items-center gap-3 p-4 bg-[#181b22] hover:bg-[#1a1f2b] border border-[#23272f] rounded-xl transition-colors text-left"
                >
                  <div className="w-10 h-10 bg-amber-500/10 rounded-lg flex items-center justify-center flex-shrink-0">
                    <Icon name={action.icon} className="w-5 h-5 text-amber-400" />
                  </div>
                  <span className="text-sm text-[#e5e7eb]">{action.label}</span>
                </button>
              ))}
            </div>

            {/* Model selector */}
            <div className="lg-card rounded-xl p-4">
              <h3 className="text-sm font-medium text-white mb-3">选择模型</h3>
              <div className="space-y-2">
                {MODELS.map(model => (
                  <button
                    key={model.id}
                    onClick={() => setSelectedModel(model.id)}
                    className={`w-full flex items-center gap-3 p-3 rounded-lg transition-colors ${
                      selectedModel === model.id
                        ? 'bg-amber-500/10 border border-amber-500/30'
                        : 'bg-[#0f1117] border border-[#23272f] hover:border-[#2d323c]'
                    }`}
                  >
                    <div className={`w-2 h-2 rounded-full ${selectedModel === model.id ? 'bg-amber-400' : 'bg-[#6b7280]'}`} />
                    <div className="text-left">
                      <p className="text-sm text-white">{model.name}</p>
                      <p className="text-xs text-[#6b7280]">{model.desc}</p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="max-w-2xl mx-auto space-y-6">
            {messages.map((msg, idx) => (
              <div key={idx} className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : ''}`}>
                {msg.role === 'assistant' && (
                  <div className="w-8 h-8 bg-amber-500/20 rounded-lg flex items-center justify-center flex-shrink-0">
                    <Icon name="ai" className="w-4 h-4 text-amber-400" />
                  </div>
                )}
                <div className={`flex-1 max-w-[85%] ${msg.role === 'user' ? 'order-first' : ''}`}>
                  {/* Thinking block */}
                  {msg.role === 'assistant' && (msg.thinking || (isStreaming && idx === messages.length - 1 && !msg.content && !msg.toolCalls?.length)) && (
                    <ThinkingBlock
                      thinking={msg.thinking || ''}
                      isStreaming={isStreaming && idx === messages.length - 1 && !msg.thinking}
                    />
                  )}

                  {/* Tool calls */}
                  {msg.toolCalls && msg.toolCalls.length > 0 && (
                    <div className="mb-2">
                      {msg.toolCalls.map(tc => (
                        <ToolCallItem key={tc.id} tc={tc} />
                      ))}
                    </div>
                  )}

                  {/* Content */}
                  {msg.content && (
                    <div className={`rounded-2xl px-4 py-3 ${
                      msg.role === 'user'
                        ? 'bg-amber-500 text-[#0f1117]'
                        : 'bg-[#181b22] border border-[#23272f]'
                    }`}>
                      {msg.role === 'user' ? (
                        <p className="text-sm whitespace-pre-wrap">{msg.content}</p>
                      ) : (
                        <AIMarkdown content={msg.content} />
                      )}
                    </div>
                  )}

                  {/* Loading indicator - only show when no content, no tool calls, no thinking */}
                  {msg.role === 'assistant' && !msg.content && (!msg.toolCalls || msg.toolCalls.length === 0) && !msg.thinking && isStreaming && idx === messages.length - 1 && (
                    <div className="lg-card rounded-2xl px-4 py-3">
                      <div className="flex items-center gap-2 text-[#9ca3af]">
                        <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                          {Icons.spinner}
                        </svg>
                        <span className="text-sm">{streamingStatus || '思考中...'}</span>
                      </div>
                    </div>
                  )}
                </div>
                {msg.role === 'user' && (
                  <div className="w-8 h-8 bg-[#23272f] rounded-lg flex items-center justify-center flex-shrink-0">
                    <Icon name="user" className="w-4 h-4 text-[#9ca3af]" />
                  </div>
                )}
              </div>
            ))}
            <div ref={messagesEndRef} />
          </div>
        )}
      </main>

      {/* Error display */}
      {error && (
        <div className="px-4 py-2 bg-red-500/10 border-t border-red-500/20">
          <div className="max-w-2xl mx-auto flex items-center gap-2">
            <span className="text-sm text-red-400 flex-1">{error}</span>
            <button onClick={() => setError(null)} className="text-red-400 hover:text-red-300">
              <Icon name="close" className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Skills panel */}
      {showSkills && (
        <div className="px-4 py-3 bg-[#181b22] border-t border-[#23272f]">
          <div className="max-w-2xl mx-auto">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs text-[#9ca3af]">选择本轮启用的技能（不选则全部可用）</span>
              <button onClick={() => setShowSkills(false)} className="text-[#6b7280] hover:text-white">
                <Icon name="close" className="w-4 h-4" />
              </button>
            </div>
            <div className="flex flex-wrap gap-2">
              {AVAILABLE_SKILLS.map(skill => {
                const isEnabled = enabledSkills.includes(skill.id);
                return (
                  <button
                    key={skill.id}
                    onClick={() => toggleSkill(skill.id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs transition-colors ${
                      isEnabled
                        ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                        : 'bg-[#0f1117] text-[#9ca3af] border border-[#23272f] hover:border-[#2d323c]'
                    }`}
                  >
                    <Icon name={skill.icon} className="w-3.5 h-3.5" />
                    <span>{skill.name}</span>
                    {isEnabled && <Icon name="check" className="w-3 h-3" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Input area */}
      <div className="sticky bottom-0 bg-[#0f1117]/95 backdrop-blur-sm border-t border-[#23272f] px-4 py-3">
        <div className="max-w-2xl mx-auto">
          {/* Skills toggle button */}
          <div className="flex items-center gap-2 mb-2">
            <button
              onClick={() => setShowSkills(!showSkills)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs transition-colors ${
                showSkills || enabledSkills.length > 0
                  ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                  : 'bg-[#181b22] text-[#9ca3af] border border-[#23272f] hover:border-[#2d323c]'
              }`}
            >
              <Icon name="tool" className="w-3.5 h-3.5" />
              <span>技能</span>
              {enabledSkills.length > 0 && (
                <span className="bg-amber-500 text-[#0f1117] rounded-full w-4 h-4 flex items-center justify-center text-[10px] font-bold">
                  {enabledSkills.length}
                </span>
              )}
            </button>
            {enabledSkills.length > 0 && (
              <div className="flex items-center gap-1 flex-wrap">
                {enabledSkills.map(id => {
                  const skill = AVAILABLE_SKILLS.find(s => s.id === id);
                  return skill ? (
                    <span key={id} className="text-xs text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-full">
                      {skill.name}
                    </span>
                  ) : null;
                })}
              </div>
            )}
          </div>

          <div className="flex items-end gap-2">
            <div className="flex-1 bg-[#181b22] border border-[#23272f] rounded-xl focus-within:border-amber-500/50 transition-colors">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage(input);
                  }
                }}
                placeholder="输入消息... (Shift+Enter 换行)"
                rows={1}
                className="w-full bg-transparent text-white placeholder-[#6b7280] px-4 py-3 resize-none focus:outline-none text-sm"
                style={{ minHeight: '44px', maxHeight: '120px' }}
              />
            </div>
            {isStreaming ? (
              <button
                onClick={stopStreaming}
                className="w-11 h-11 bg-red-500 hover:bg-red-600 text-white rounded-xl flex items-center justify-center transition-colors flex-shrink-0"
              >
                <Icon name="stop" className="w-5 h-5" />
              </button>
            ) : (
              <button
                onClick={() => sendMessage(input)}
                disabled={!input.trim()}
                className="w-11 h-11 bg-amber-500 hover:bg-amber-600 disabled:bg-[#23272f] disabled:text-[#6b7280] text-[#0f1117] rounded-xl flex items-center justify-center transition-colors flex-shrink-0"
              >
                <Icon name="send" className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Sidebar overlay */}
      {showSidebar && (
        <div className="fixed inset-0 z-50 bg-black/50" onClick={() => setShowSidebar(false)}>
          <div className="absolute left-0 top-0 bottom-0 w-80 bg-[#0f1117] border-r border-[#23272f] flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between px-4 h-14 border-b border-[#23272f]">
              <h2 className="text-sm font-medium text-white">对话历史</h2>
              <button onClick={() => setShowSidebar(false)} className="p-2 text-[#9ca3af] hover:text-white">
                <Icon name="close" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {conversations.length === 0 ? (
                <p className="text-sm text-[#6b7280] text-center py-8">暂无对话历史</p>
              ) : (
                conversations.map(conv => (
                  <div
                    key={conv.id}
                    className={`p-3 rounded-lg cursor-pointer transition-colors ${
                      currentConvId === conv.id
                        ? 'bg-amber-500/10 border border-amber-500/30'
                        : 'bg-[#181b22] border border-[#23272f] hover:border-[#2d323c]'
                    }`}
                    onClick={() => loadConversation(conv.id)}
                  >
                    <div className="flex items-center justify-between">
                      <p className="text-sm text-white truncate flex-1">{conv.title}</p>
                      <button
                        onClick={(e) => { e.stopPropagation(); deleteConversation(conv.id); }}
                        className="p-1 text-[#6b7280] hover:text-red-400"
                      >
                        <Icon name="trash" className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-xs text-[#6b7280] mt-1">{conv.messageCount} 条消息</p>
                  </div>
                ))
              )}
            </div>

            {/* Documents section */}
            <div className="border-t border-[#23272f] p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-medium text-white">知识库文档</h3>
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingDoc}
                  className="p-1 text-[#9ca3af] hover:text-amber-400 disabled:opacity-50"
                >
                  <Icon name={uploadingDoc ? 'spinner' : 'upload'} className={uploadingDoc ? 'w-4 h-4 animate-spin' : 'w-4 h-4'} />
                </button>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.md,.json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) uploadDocument(file);
                  e.target.value = '';
                }}
              />
              {documents.length === 0 ? (
                <p className="text-xs text-[#6b7280]">暂无文档，点击上传</p>
              ) : (
                <div className="space-y-2 max-h-40 overflow-y-auto">
                  {documents.map(doc => (
                    <div key={doc.id} className="flex items-center justify-between text-xs">
                      <span className="text-[#9ca3af] truncate flex-1">{doc.name}</span>
                      <button
                        onClick={() => deleteDocument(doc.id)}
                        className="p-1 text-[#6b7280] hover:text-red-400"
                      >
                        <Icon name="close" className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
    </ResponsiveLayout>
  );
}
