'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import BottomNavigation from '@/components/navigation/BottomNavigation';
import { useIsDesktop } from '@/hooks/use-device';
import {
  ChevronLeftIcon,
  SendIcon,
  CopyIcon,
  CheckIcon,
  StarIcon,
  BookOpenIcon,
  CodeIcon,
  PlusIcon,
  TrashIcon,
  RefreshIcon,
} from '@/components/icons';

// 消息类型
interface Message {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  commands?: string[];
  searchResults?: SearchResult[];
  timestamp: number;
}

interface SearchResult {
  title: string;
  content: string;
  source: string;
}

// 预设需求模板
const TEMPLATES = [
  { label: '检测手持物品', desc: '检测玩家手持特定物品时触发效果', example: '手持弓箭时获得力量效果' },
  { label: '给予效果', desc: '给玩家添加状态效果', example: '给所有玩家速度效果' },
  { label: '召唤实体', desc: '在指定位置召唤生物', example: '在玩家位置召唤闪电' },
  { label: '计分板系统', desc: '创建和管理计分板', example: '击杀僵尸加分' },
  { label: '条件执行', desc: '满足条件时执行命令', example: '玩家血量低于5时给予治疗' },
  { label: '自定义物品', desc: '给予附魔或自定义物品', example: '给予锋利5钻石剑' },
];

export default function MCCommandsPage() {
  const router = useRouter();
  const isDesktop = useIsDesktop();
  
  const [user, setUser] = useState<any>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [showTemplates, setShowTemplates] = useState(true);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // 加载用户信息
  useEffect(() => {
    const userStr = localStorage.getItem('user');
    if (userStr) {
      setUser(JSON.parse(userStr));
    }
  }, []);
  const abortControllerRef = useRef<AbortController | null>(null);

  // 滚动到底部
  const scrollToBottom = useCallback(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  useEffect(() => {
    scrollToBottom();
  }, [messages, scrollToBottom]);

  // 添加系统欢迎消息
  useEffect(() => {
    if (messages.length === 0) {
      setMessages([{
        id: 'welcome',
        role: 'system',
        content: '欢迎使用网易我的世界指令编写助手！\n\n请描述你想要实现的功能，我会帮你搜索相关指令并生成完整的命令组合。\n\n例如：\n- "手持弓箭时获得力量效果"\n- "击杀僵尸加1分"\n- "玩家血量低于5时自动治疗"',
        timestamp: Date.now(),
      }]);
    }
  }, []);

  // 发送消息
  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    const userMessage: Message = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: input.trim(),
      timestamp: Date.now(),
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setIsLoading(true);
    setShowTemplates(false);

    // 创建助手消息占位
    const assistantId = `assistant-${Date.now()}`;
    setMessages(prev => [...prev, {
      id: assistantId,
      role: 'assistant',
      content: '',
      timestamp: Date.now(),
    }]);

    try {
      abortControllerRef.current = new AbortController();
      
      const response = await fetch('/api/ai/mc-commands', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [...messages, userMessage].map(m => ({
            role: m.role,
            content: m.content,
          })),
          userId: user?.id,
        }),
        signal: abortControllerRef.current.signal,
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const reader = response.body?.getReader();
      const decoder = new TextDecoder();
      let fullContent = '';
      let commands: string[] = [];
      let searchResults: SearchResult[] = [];

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split('\n');

          for (const line of lines) {
            if (!line.startsWith('data: ')) continue;
            try {
              const data = JSON.parse(line.slice(6));
              
              if (data.type === 'content') {
                fullContent += data.content;
                setMessages(prev => prev.map(m => 
                  m.id === assistantId 
                    ? { ...m, content: fullContent }
                    : m
                ));
              } else if (data.type === 'commands') {
                commands = data.commands;
                setMessages(prev => prev.map(m => 
                  m.id === assistantId 
                    ? { ...m, commands }
                    : m
                ));
              } else if (data.type === 'search') {
                searchResults = data.results;
                setMessages(prev => prev.map(m => 
                  m.id === assistantId 
                    ? { ...m, searchResults }
                    : m
                ));
              } else if (data.type === 'done') {
                // 完成
              }
            } catch {
              // 忽略解析错误
            }
          }
        }
      }
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        // 用户取消
      } else {
        setMessages(prev => prev.map(m => 
          m.id === assistantId 
            ? { ...m, content: '抱歉，生成指令时出现错误，请重试。' }
            : m
        ));
      }
    } finally {
      setIsLoading(false);
      abortControllerRef.current = null;
    }
  };

  // 复制指令
  const copyCommand = (command: string, index: number) => {
    navigator.clipboard.writeText(command);
    setCopiedIndex(index);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  // 复制所有指令
  const copyAllCommands = (commands: string[]) => {
    navigator.clipboard.writeText(commands.join('\n'));
    setCopiedIndex(-1);
    setTimeout(() => setCopiedIndex(null), 2000);
  };

  // 使用模板
  const useTemplate = (example: string) => {
    setInput(example);
    setShowTemplates(false);
    inputRef.current?.focus();
  };

  // 清空对话
  const clearChat = () => {
    setMessages([{
      id: 'welcome',
      role: 'system',
      content: '对话已清空。请描述你想要实现的功能，我会帮你生成指令。',
      timestamp: Date.now(),
    }]);
    setShowTemplates(true);
  };

  // 处理键盘事件
  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  return (
    <ResponsiveLayout user={user} title="MC 指令编写">
      <div className="min-h-screen bg-[#0f1117] flex flex-col">
        {/* 顶部导航 */}
        <div className="sticky top-0 z-10 lg-topbar">
          <div className="flex items-center justify-between px-4 py-3">
            <button
              onClick={() => router.back()}
              className="p-2 -ml-2 rounded-full hover:bg-[#181b22] transition-colors"
            >
              <ChevronLeftIcon size={20} className="text-[#e5e7eb]" />
            </button>
            <div className="flex items-center gap-2">
              <CodeIcon size={20} className="text-[#f59e0b]" />
              <h1 className="font-semibold text-[#f9fafb]">指令编写</h1>
            </div>
            <button
              onClick={clearChat}
              className="p-2 -mr-2 rounded-full hover:bg-[#181b22] transition-colors"
              title="清空对话"
            >
              <TrashIcon size={18} className="text-[#9ca3af]" />
            </button>
          </div>
        </div>

        {/* 消息区域 */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
          {messages.map((msg) => (
            <MessageBubble
              key={msg.id}
              message={msg}
              copiedIndex={copiedIndex}
              onCopyCommand={copyCommand}
              onCopyAll={copyAllCommands}
            />
          ))}
          
          {isLoading && (
            <div className="flex items-center gap-2 text-[#9ca3af] text-sm">
              <div className="flex gap-1">
                <span className="w-2 h-2 bg-[#f59e0b] rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                <span className="w-2 h-2 bg-[#f59e0b] rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                <span className="w-2 h-2 bg-[#f59e0b] rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
              </div>
              <span>正在搜索 Wiki 并生成指令...</span>
            </div>
          )}
          
          <div ref={messagesEndRef} />
        </div>

        {/* 模板区域 */}
        {showTemplates && messages.length <= 1 && (
          <div className="px-4 pb-4">
            <div className="flex items-center gap-2 mb-3">
              <StarIcon size={16} className="text-[#f59e0b]" />
              <span className="text-sm font-medium text-[#e5e7eb]">快速开始</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {TEMPLATES.map((template, i) => (
                <button
                  key={i}
                  onClick={() => useTemplate(template.example)}
                  className="p-3 bg-[#181b22] border border-[#23272f] rounded-xl text-left hover:border-[#f59e0b]/50 transition-colors"
                >
                  <div className="text-sm font-medium text-[#f9fafb]">{template.label}</div>
                  <div className="text-xs text-[#9ca3af] mt-1">{template.desc}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 输入区域 */}
        <div className="sticky bottom-0 bg-[#0f1117] border-t border-[#23272f] p-4">
          <div className="flex items-end gap-2">
            <div className="flex-1 bg-[#181b22] border border-[#23272f] rounded-2xl focus-within:border-[#f59e0b]/50 transition-colors">
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="描述你想要的指令功能..."
                rows={1}
                className="w-full px-4 py-3 bg-transparent text-[#f9fafb] placeholder-[#6b7280] resize-none focus:outline-none"
                style={{ minHeight: '44px', maxHeight: '120px' }}
              />
            </div>
            <button
              onClick={handleSend}
              disabled={!input.trim() || isLoading}
              className="p-3 bg-[#f59e0b] rounded-full text-[#0f1117] disabled:opacity-50 disabled:cursor-not-allowed hover:bg-[#d97706] transition-colors"
            >
              <SendIcon size={20} />
            </button>
          </div>
          <div className="flex items-center justify-between mt-2 px-2">
            <span className="text-xs text-[#6b7280]">
              适配网易我的世界基岩版
            </span>
            <button
              onClick={() => setShowTemplates(!showTemplates)}
              className="text-xs text-[#f59e0b] hover:underline"
            >
              {showTemplates ? '隐藏模板' : '显示模板'}
            </button>
          </div>
        </div>

        {!isDesktop && <BottomNavigation activeTab="home" />}
      </div>
    </ResponsiveLayout>
  );
}

// 消息气泡组件
function MessageBubble({ 
  message, 
  copiedIndex, 
  onCopyCommand,
  onCopyAll,
}: { 
  message: Message;
  copiedIndex: number | null;
  onCopyCommand: (cmd: string, index: number) => void;
  onCopyAll: (cmds: string[]) => void;
}) {
  if (message.role === 'system') {
    return (
      <div className="lg-card rounded-2xl p-4">
        <div className="flex items-center gap-2 mb-2">
          <StarIcon size={16} className="text-[#f59e0b]" />
          <span className="text-sm font-medium text-[#f59e0b]">指令助手</span>
        </div>
        <p className="text-sm text-[#e5e7eb] whitespace-pre-wrap">{message.content}</p>
      </div>
    );
  }

  if (message.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="lg-accent-bubble max-w-[80%] rounded-2xl rounded-br-md px-4 py-3 text-[#0f1117]">
          <p className="text-sm whitespace-pre-wrap">{message.content}</p>
        </div>
      </div>
    );
  }

  // 助手消息
  return (
    <div className="space-y-3">
      {/* 搜索结果 */}
      {message.searchResults && message.searchResults.length > 0 && (
        <div className="lg-soft rounded-xl p-3">
          <div className="flex items-center gap-2 mb-2">
            <BookOpenIcon size={14} className="text-[#9ca3af]" />
            <span className="text-xs font-medium text-[#9ca3af]">Wiki 搜索结果</span>
          </div>
          <div className="space-y-2">
            {message.searchResults.map((result, i) => (
              <div key={i} className="text-xs text-[#e5e7eb] bg-[#0f1117] rounded-lg p-2">
                <div className="font-medium text-[#f59e0b]">{result.title}</div>
                <div className="text-[#9ca3af] mt-1 line-clamp-2">{result.content}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 文字内容 */}
      {message.content && (
        <div className="lg-card rounded-2xl rounded-bl-md p-4">
          <p className="text-sm text-[#e5e7eb] whitespace-pre-wrap">{message.content}</p>
        </div>
      )}

      {/* 指令列表 */}
      {message.commands && message.commands.length > 0 && (
        <div className="lg-soft rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-2 lg-soft border-b border-[rgba(255,255,255,0.05)]">
            <div className="flex items-center gap-2">
              <CodeIcon size={14} className="text-[#f59e0b]" />
              <span className="text-xs font-medium text-[#f9fafb]">生成的指令</span>
            </div>
            <button
              onClick={() => onCopyAll(message.commands!)}
              className="flex items-center gap-1 text-xs text-[#9ca3af] hover:text-[#f59e0b] transition-colors"
            >
              {copiedIndex === -1 ? (
                <>
                  <CheckIcon size={12} />
                  <span>已复制</span>
                </>
              ) : (
                <>
                  <CopyIcon size={12} />
                  <span>复制全部</span>
                </>
              )}
            </button>
          </div>
          <div className="p-3 space-y-2">
            {message.commands.map((cmd, i) => (
              <div
                key={i}
                className="flex items-center gap-2 bg-[#181b22] rounded-lg px-3 py-2 group"
              >
                <code className="flex-1 text-sm text-[#22c55e] font-mono break-all">
                  {cmd}
                </code>
                <button
                  onClick={() => onCopyCommand(cmd, i)}
                  className="p-1.5 rounded-md opacity-0 group-hover:opacity-100 hover:bg-[#23272f] transition-all"
                >
                  {copiedIndex === i ? (
                    <CheckIcon size={14} className="text-[#22c55e]" />
                  ) : (
                    <CopyIcon size={14} className="text-[#9ca3af]" />
                  )}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
