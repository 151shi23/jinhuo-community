'use client';

import { useState } from 'react';

interface AIActionButtonProps {
  postId?: string;
  postTitle?: string;
  variant?: 'summarize' | 'analyze' | 'ask';
  className?: string;
}

export default function AIActionButton({ postId, postTitle, variant = 'summarize', className = '' }: AIActionButtonProps) {
  const [isAnimating, setIsAnimating] = useState(false);

  const handleClick = () => {
    setIsAnimating(true);
    setTimeout(() => setIsAnimating(false), 600);

    let message = '';
    switch (variant) {
      case 'summarize':
        message = postId
          ? `请帮我总结这篇帖子的内容（帖子ID: ${postId}）`
          : '请帮我总结当前帖子的内容';
        break;
      case 'analyze':
        message = postId
          ? `帮我分析这篇帖子的评论区讨论（帖子ID: ${postId}）`
          : '帮我分析当前帖子的评论区讨论';
        break;
      case 'ask':
        message = postTitle
          ? `关于"${postTitle}"这篇帖子，你有什么见解？`
          : '你对当前帖子有什么见解？';
        break;
    }

    // 触发 AI 面板打开并发送消息
    window.dispatchEvent(new CustomEvent('ai-chat-open', {
      detail: { message },
    }));
  };

  const labels = {
    summarize: 'AI 总结',
    analyze: 'AI 分析',
    ask: '问问 AI',
  };

  return (
    <button
      onClick={handleClick}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-amber-500/10 text-amber-400 hover:bg-amber-500/20 border border-amber-500/20 hover:border-amber-500/30 transition-all duration-200 group ${isAnimating ? 'scale-95' : ''} ${className}`}
    >
      <svg className={`w-3.5 h-3.5 ${isAnimating ? 'animate-pulse' : 'group-hover:scale-110 transition-transform'}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3l1.912 5.813a2 2 0 001.275 1.275L21 12l-5.813 1.912a2 2 0 00-1.275 1.275L12 21l-1.912-5.813a2 2 0 00-1.275-1.275L3 12l5.813-1.912a2 2 0 001.275-1.275L12 3z" />
      </svg>
      <span>{labels[variant]}</span>
    </button>
  );
}
