'use client';

import { useState, useCallback, useRef, useEffect } from 'react';

interface AIImageGenButtonProps {
  onGenerated?: (imageUrl: string) => void;
  variant?: 'default' | 'toolbar';
}

export default function AIImageGenButton({ onGenerated, variant = 'default' }: AIImageGenButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [size, setSize] = useState('1024x1024');
  const [isGenerating, setIsGenerating] = useState(false);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  // 点击外部关闭
  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setImageUrl(null);
        setError(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const handleGenerate = useCallback(async () => {
    if (!prompt.trim() || isGenerating) return;

    setIsGenerating(true);
    setError(null);
    setImageUrl(null);

    try {
      const token = localStorage.getItem('token');
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const response = await fetch('/api/ai/image', {
        method: 'POST',
        headers,
        body: JSON.stringify({ prompt: prompt.trim(), size }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || '生成失败');
        return;
      }

      if (data.success && data.imageUrl) {
        setImageUrl(data.imageUrl);
        onGenerated?.(data.imageUrl);
      } else {
        setError(data.error || '生成失败');
      }
    } catch {
      setError('网络错误，请稍后重试');
    } finally {
      setIsGenerating(false);
    }
  }, [prompt, size, isGenerating, onGenerated]);

  return (
    <div className="relative" ref={panelRef}>
      {/* Trigger Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={variant === 'toolbar'
          ? `p-2 rounded-full transition-all active:scale-90 ${isOpen ? 'bg-amber-500/20 text-amber-400' : 'text-[#9ca3af] hover:text-amber-400 hover:bg-[#23272f]'}`
          : `p-2 rounded-lg transition-colors text-xs font-medium flex items-center gap-1 ${isOpen ? 'bg-amber-500/20 text-amber-400' : 'text-[#6b7280] hover:text-amber-400 hover:bg-[#0f1117]'}`
        }
        title="AI 生图"
      >
        <svg className={variant === 'toolbar' ? 'w-[22px] h-[22px]' : 'w-4 h-4'} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
        {variant !== 'toolbar' && <span className="hidden sm:inline">AI 生图</span>}
      </button>

      {/* Popover Panel */}
      {isOpen && (
        <div className="absolute right-0 bottom-full mb-2 w-80 rounded-xl border border-[#23272f] bg-[#181b22] shadow-xl shadow-black/30 z-50 overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-[#23272f]">
            <div className="flex items-center gap-2">
              <div className="w-5 h-5 rounded-full bg-amber-500/20 flex items-center justify-center">
                <svg className="w-3 h-3 text-amber-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              <span className="text-sm font-medium text-[#f9fafb]">AI 生图</span>
            </div>
            <button
              onClick={() => { setIsOpen(false); setImageUrl(null); setError(null); }}
              className="text-[#6b7280] hover:text-white transition-colors"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Content */}
          <div className="p-4 space-y-3">
            {/* Prompt Input */}
            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="描述你想生成的图片...（英文效果更佳）"
              className="w-full bg-[#0f1117] border border-[#23272f] rounded-lg px-3 py-2 text-sm text-[#e5e7eb] placeholder-[#6b7280] focus:outline-none focus:border-amber-500/50 resize-none"
              rows={3}
              disabled={isGenerating}
            />

            {/* Size Selector */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#6b7280]">尺寸:</span>
              {['1024x1024', '1024x1792', '1792x1024'].map((s) => (
                <button
                  key={s}
                  onClick={() => setSize(s)}
                  disabled={isGenerating}
                  className={`px-2 py-1 rounded text-xs transition-colors ${
                    size === s
                      ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                      : 'bg-[#23272f] text-[#9ca3af] hover:text-white border border-transparent'
                  }`}
                >
                  {s === '1024x1024' ? '正方形' : s === '1024x1792' ? '竖版' : '横版'}
                </button>
              ))}
            </div>

            {/* Generate Button */}
            <button
              onClick={handleGenerate}
              disabled={!prompt.trim() || isGenerating}
              className="w-full py-2 rounded-lg text-sm font-medium transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed bg-amber-500 text-[#0f1117] hover:bg-amber-400"
            >
              {isGenerating ? (
                <span className="flex items-center justify-center gap-2">
                  <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  生成中...
                </span>
              ) : '生成图片'}
            </button>

            {/* Error */}
            {error && (
              <div className="text-xs text-red-400 bg-red-500/10 rounded-lg px-3 py-2">
                {error}
              </div>
            )}

            {/* Result */}
            {imageUrl && (
              <div className="space-y-2">
                <div className="rounded-lg overflow-hidden border border-[#23272f]">
                  <img
                    src={imageUrl}
                    alt={prompt}
                    className="w-full h-auto"
                    loading="lazy"
                  />
                </div>
                <p className="text-xs text-[#22c55e] text-center">
                  图片已插入到内容中
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
