'use client';

import { useState, useRef, useEffect } from 'react';
import html2canvas from 'html2canvas';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { 
  ShareIcon as Share2,
  DownloadIcon as Download,
  CopyIcon as Copy,
  CheckIcon as Check,
} from '@/components/icons';

interface Chapter {
  id: number;
  chapter_number: number;
  title: string;
  content: string;
  word_count: number;
}

interface NovelShareModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  novelTitle: string;
  chapters: Chapter[];
  selectedChapterIndices?: number[];
  onChapterToggle?: (index: number) => void;
  authorName?: string;
  shareUrl?: string;
}

export default function NovelShareModal({
  open,
  onOpenChange,
  novelTitle,
  chapters,
  selectedChapterIndices = [],
  onChapterToggle,
  authorName = '匿名作者',
  shareUrl
}: NovelShareModalProps) {
  const siteUrl = shareUrl || 'https://example.com/';
  const [isGenerating, setIsGenerating] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [copied, setCopied] = useState(false);
  const [localSelectedIndices, setLocalSelectedIndices] = useState<number[]>(selectedChapterIndices);
  const shareRef = useRef<HTMLDivElement>(null);

  // 当 selectedChapterIndices 变化时更新本地状态
  useEffect(() => {
    setLocalSelectedIndices(selectedChapterIndices);
  }, [selectedChapterIndices]);

  // 获取选中的章节
  const selectedChapters = localSelectedIndices
    .sort((a, b) => a - b)
    .map(index => chapters[index])
    .filter(Boolean);

  // 切换章节选择
  const handleToggleChapter = (index: number) => {
    const newIndices = localSelectedIndices.includes(index)
      ? localSelectedIndices.filter(i => i !== index)
      : [...localSelectedIndices, index];
    setLocalSelectedIndices(newIndices);
    if (onChapterToggle) {
      onChapterToggle(index);
    }
  };

  // 全选/取消全选
  const handleToggleAll = () => {
    if (localSelectedIndices.length === chapters.length) {
      // 取消全选
      setLocalSelectedIndices([]);
    } else {
      // 全选
      setLocalSelectedIndices(chapters.map((_, i) => i));
    }
  };

  const firstChapter = chapters[0];
  const displayChapter = selectedChapters.length > 0 ? selectedChapters[0] : firstChapter;

  const handleDownload = async () => {
    if (!shareRef.current) return;

    setIsGenerating(true);
    try {
      const canvas = await html2canvas(shareRef.current, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
        windowWidth: 375,
      });

      const link = document.createElement('a');
      if (selectedChapters.length === 1) {
        link.download = `${novelTitle}_第${displayChapter.chapter_number}章_${displayChapter.title}.png`;
      } else {
        link.download = `${novelTitle}_选中${selectedChapters.length}章.png`;
      }
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch (error) {
      console.error('生成截图失败:', error);
      alert('生成截图失败，请重试');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopyImage = async () => {
    if (!shareRef.current) return;

    setIsGenerating(true);
    try {
      const canvas = await html2canvas(shareRef.current, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
        windowWidth: 375,
      });

      canvas.toBlob(async (blob) => {
        if (blob) {
          try {
            await navigator.clipboard.write([
              new ClipboardItem({ 'image/png': blob })
            ]);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          } catch (err) {
            console.error('复制失败:', err);
            alert('复制失败，请尝试下载图片');
          }
        }
      }, 'image/png');
    } catch (error) {
      console.error('生成截图失败:', error);
      alert('生成截图失败，请重试');
    } finally {
      setIsGenerating(false);
    }
  };

  const formatContent = (content: string) => {
    // 不限制字数，直接返回完整内容
    return content;
  };

  const formatWordCount = (count: number) => {
    if (count >= 10000) return `${(count / 10000).toFixed(1)}万字`;
    if (count >= 1000) return `${(count / 1000).toFixed(1)}千字`;
    return `${count}字`;
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Share2 size={20} className="text-orange-500" />
            分享小说
          </DialogTitle>
          <DialogDescription>
            生成包含小说内容和品牌标识的分享图片
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-4">
          {/* 章节选择 */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <Label className="text-sm font-medium">选择分享的章节</Label>
              <button
                type="button"
                onClick={handleToggleAll}
                className="text-xs text-orange-400 hover:text-orange-300"
              >
                {localSelectedIndices.length === chapters.length ? '取消全选' : '全选'}
              </button>
            </div>
            <div className="mt-1.5 max-h-48 overflow-y-auto border border-[#2d323c] rounded-md">
              {chapters.map((chapter, index) => (
                <label
                  key={chapter.id}
                  className={`flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-[#0f1117] border-b border-[#2d323c] last:border-b-0 ${
                    localSelectedIndices.includes(index) ? 'bg-orange-500/10' : ''
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={localSelectedIndices.includes(index)}
                    onChange={() => handleToggleChapter(index)}
                    className="w-4 h-4 text-orange-400 rounded focus:ring-orange-500"
                  />
                  <span className="flex-1 text-sm">
                    第{chapter.chapter_number}章 {chapter.title}
                  </span>
                  <span className="text-xs text-[#9ca3af]">
                    {formatWordCount(chapter.word_count)}
                  </span>
                </label>
              ))}
            </div>
            {localSelectedIndices.length > 0 && (
              <p className="text-xs text-[#9ca3af] mt-1">
                已选择 {localSelectedIndices.length} 章
              </p>
            )}
          </div>

          {/* 提示信息 */}
          <div className="bg-orange-500/10 border border-orange-500/20 p-3 rounded-lg">
            <p className="text-xs text-orange-300">
              💡 提示：生成的截图将包含完整的章节内容和品牌标识，适合分享到社交媒体
            </p>
          </div>

          {/* 分享预览区域（实际截图内容） */}
          <div className="border rounded-lg p-4 bg-[#0f1117]">
            <p className="text-xs text-[#9ca3af] mb-2">分享预览（实际效果）：</p>
            <div 
              ref={shareRef}
              className="lg-card rounded-lg overflow-hidden"
              style={{ width: '375px', margin: '0 auto' }}
            >
              {/* 顶部品牌区域 */}
              <div style={{ backgroundColor: '#f97316', padding: '12px 16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <img
                    src="/assets/logo.webp"
                    alt="Logo"
                    style={{ width: '32px', height: '32px', objectFit: 'contain' }}
                  />
                  <div>
                    <p style={{ color: 'white', fontWeight: 'bold', fontSize: '14px', margin: 0 }}>烬火社区</p>
                    <p style={{ color: 'rgba(255, 255, 255, 0.8)', fontSize: '12px', margin: 0 }}>优质小说创作平台</p>
                  </div>
                </div>
              </div>

              {/* 小说信息 */}
              <div style={{ padding: '12px 16px', borderBottom: '1px solid #f3f4f6', backgroundColor: '#fff7ed' }}>
                <p style={{ color: '#ea580c', fontSize: '12px', fontWeight: '500', margin: '0 0 4px 0' }}>{novelTitle}</p>
                {selectedChapters.length === 1 ? (
                  <h1 style={{ fontSize: '16px', fontWeight: 'bold', color: '#111827', margin: '4px 0' }}>
                    第{displayChapter.chapter_number}章 {displayChapter.title}
                  </h1>
                ) : selectedChapters.length > 1 ? (
                  <h1 style={{ fontSize: '16px', fontWeight: 'bold', color: '#111827', margin: '4px 0' }}>
                    第{selectedChapters[0].chapter_number}章-{selectedChapters[selectedChapters.length - 1].chapter_number}章（共{selectedChapters.length}章）
                  </h1>
                ) : (
                  <h1 style={{ fontSize: '16px', fontWeight: 'bold', color: '#111827', margin: '4px 0' }}>
                    选择章节
                  </h1>
                )}
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '8px', fontSize: '12px', color: '#6b7280' }}>
                  <span>👤 {authorName}</span>
                  <span>•</span>
                  <span>📝 {selectedChapters.reduce((sum, c) => sum + c.word_count, 0)}字</span>
                </div>
              </div>

              {/* 章节内容 */}
              <div style={{ padding: '16px', backgroundColor: 'white' }}>
                {selectedChapters.length > 0 ? (
                  selectedChapters.map((chapter, idx) => (
                    <div key={chapter.id} style={{ marginBottom: idx < selectedChapters.length - 1 ? '24px' : '0' }}>
                      {selectedChapters.length > 1 && (
                        <h3 style={{ fontSize: '15px', fontWeight: 'bold', color: '#111827', margin: '0 0 12px 0', paddingBottom: '8px', borderBottom: '1px dashed #e5e7eb' }}>
                          第{chapter.chapter_number}章 {chapter.title}
                        </h3>
                      )}
                      <div style={{ whiteSpace: 'pre-wrap', fontSize: '14px', color: '#374151', lineHeight: '1.6' }}>
                        {formatContent(chapter.content)}
                      </div>
                    </div>
                  ))
                ) : (
                  <p style={{ textAlign: 'center', fontSize: '14px', color: '#9ca3af' }}>请选择要分享的章节</p>
                )}
              </div>

              {/* 底部品牌标识 */}
              <div style={{ padding: '16px', borderTop: '1px solid #f3f4f6', backgroundColor: '#f9fafb' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <img
                      src="/assets/logo.webp"
                      alt="Logo"
                      style={{ width: '20px', height: '20px', objectFit: 'contain' }}
                    />
                    <p style={{ fontSize: '12px', color: '#4b5563', margin: 0 }}>烬火社区</p>
                  </div>
                  <p style={{ fontSize: '12px', color: '#9ca3af', margin: 0 }}>
                    来烬火社区，发现更多精彩小说
                  </p>
                </div>
                {/* 访问链接 */}
                <div style={{ backgroundColor: 'white', border: '1px solid #e5e7eb', borderRadius: '8px', padding: '8px 12px' }}>
                  <p style={{ fontSize: '12px', color: '#6b7280', margin: '0 0 4px 0' }}>📱 访问链接</p>
                  <p style={{ fontSize: '12px', color: '#ea580c', fontWeight: '500', wordBreak: 'break-all', margin: 0 }}>
                    {siteUrl}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 操作按钮 */}
          <div className="flex gap-3 pt-4 border-t">
            <Button
              variant="outline"
              onClick={handleCopyImage}
              disabled={isGenerating}
              className="flex-1"
            >
              {copied ? (
                <>
                  <Check size={16} className="mr-2 text-green-400" />
                  已复制
                </>
              ) : (
                <>
                  <Copy size={16} className="mr-2" />
                  复制图片
                </>
              )}
            </Button>
            <Button
              onClick={handleDownload}
              disabled={isGenerating}
              className="flex-1 bg-orange-500 hover:bg-orange-600"
            >
              {isGenerating ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                  生成中...
                </>
              ) : (
                <>
                  <Download size={16} className="mr-2" />
                  下载图片
                </>
              )}
            </Button>
          </div>

          <div className="text-xs text-[#9ca3af] text-center">
            💡 生成的图片可直接分享到社交媒体，包含完整的品牌标识
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
