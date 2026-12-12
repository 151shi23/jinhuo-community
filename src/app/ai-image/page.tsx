'use client';

import { useState, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import ResponsiveLayout from '@/components/desktop/ResponsiveLayout';
import AdBanner from '@/components/AdBanner';

function AIImagePageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialPrompt = searchParams.get('prompt') || '';

  const [prompt, setPrompt] = useState(initialPrompt);
  const [size, setSize] = useState('1024x1024');
  const [loading, setLoading] = useState(false);
  const [imageUrl, setImageUrl] = useState('');
  const [error, setError] = useState('');

  const generateImage = useCallback(async () => {
    if (!prompt.trim()) {
      setError('请输入图片描述');
      return;
    }

    setLoading(true);
    setError('');
    setImageUrl('');

    try {
      const token = localStorage.getItem('token');
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const res = await fetch('/api/ai/image', {
        method: 'POST',
        headers,
        body: JSON.stringify({ prompt: prompt.trim(), size }),
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || '生成失败');
        return;
      }

      setImageUrl(data.imageUrl);
    } catch {
      setError('网络错误，请稍后重试');
    } finally {
      setLoading(false);
    }
  }, [prompt, size]);

  const insertToPost = useCallback(() => {
    if (!imageUrl) return;
    // Store the image URL in sessionStorage for the publish page to pick up
    const existingImages = JSON.parse(sessionStorage.getItem('ai_generated_images') || '[]');
    existingImages.push(imageUrl);
    sessionStorage.setItem('ai_generated_images', JSON.stringify(existingImages));
    router.back();
  }, [imageUrl, router]);

  const downloadImage = useCallback(async () => {
    if (!imageUrl) return;
    try {
      const response = await fetch(imageUrl);
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = `ai-image-${Date.now()}.png`;
      link.click();
      window.URL.revokeObjectURL(blobUrl);
    } catch {
      window.open(imageUrl, '_blank');
    }
  }, [imageUrl]);

  return (
    <div className="min-h-screen bg-[#0f1117] text-[#e5e7eb]">
      {/* Header */}
      <div className="sticky top-0 z-10 lg-topbar px-4 py-3 flex items-center gap-3">
        <button
          onClick={() => router.back()}
          className="p-2 -ml-2 text-[#9ca3af] hover:text-white transition-colors"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        <h1 className="text-lg font-bold text-[#f9fafb]">AI 图片生成</h1>
      </div>

      <div className="p-4 space-y-4">
        {/* AI 生图页顶部广告 */}
        <AdBanner slotId="ai_image_top" showFallback={false} />

        {/* Prompt Input */}
        <div>
          <label className="block text-sm text-[#9ca3af] mb-2">图片描述</label>
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="描述你想生成的图片，如：一只可爱的苦力怕坐在草地上"
            className="w-full h-24 bg-[#181b22] border border-[#23272f] rounded-xl px-4 py-3 text-sm text-[#e5e7eb] placeholder-[#6b7280] focus:outline-none focus:border-[#f59e0b] resize-none transition-colors"
          />
        </div>

        {/* Size Selection */}
        <div>
          <label className="block text-sm text-[#9ca3af] mb-2">图片尺寸</label>
          <div className="flex gap-2">
            {[
              { value: '1024x1024', label: '正方形' },
              { value: '1024x1792', label: '竖版' },
              { value: '1792x1024', label: '横版' },
            ].map((opt) => (
              <button
                key={opt.value}
                onClick={() => setSize(opt.value)}
                className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-colors ${
                  size === opt.value
                    ? 'bg-[#f59e0b] text-[#0f1117]'
                    : 'bg-[#181b22] text-[#9ca3af] border border-[#23272f] hover:border-[#2d323c]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Generate Button */}
        <button
          onClick={generateImage}
          disabled={loading || !prompt.trim()}
          className="w-full py-3 rounded-xl font-bold text-sm transition-all disabled:opacity-50 disabled:cursor-not-allowed bg-[#f59e0b] text-[#0f1117] hover:bg-[#d97706] active:scale-[0.98]"
        >
          {loading ? (
            <span className="flex items-center justify-center gap-2">
              <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              生成中...
            </span>
          ) : (
            '生成图片'
          )}
        </button>

        {/* Error */}
        {error && (
          <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
            {error}
          </div>
        )}

        {/* Result */}
        {imageUrl && (
          <div className="space-y-3">
            <div className="rounded-xl overflow-hidden border border-[#23272f]">
              <img
                src={imageUrl}
                alt="AI生成的图片"
                className="w-full h-auto"
              />
            </div>

            <div className="flex gap-2">
              <button
                onClick={insertToPost}
                className="lg-accent flex-1 py-3 font-bold text-sm"
              >
                插入到帖子
              </button>
              <button
                onClick={downloadImage}
                className="flex-1 py-3 rounded-xl font-bold text-sm bg-[#181b22] text-[#e5e7eb] border border-[#23272f] hover:border-[#2d323c] transition-colors"
              >
                下载图片
              </button>
            </div>

            <p className="text-xs text-[#6b7280] text-center">
              点击"插入到帖子"将返回发布页并自动添加图片
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default function AIImagePage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-[#0f1117] flex items-center justify-center">
        <div className="text-[#9ca3af]">加载中...</div>
      </div>
    }>
      <ResponsiveLayout title="AI 生图">
        <AIImagePageContent />
      </ResponsiveLayout>
    </Suspense>
  );
}
