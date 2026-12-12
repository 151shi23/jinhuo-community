'use client';

import React, { useState } from 'react';
import {
  SearchIcon,
  PlusIcon,
  ImageIcon,
  XIcon,
  CheckIcon,
  BookOpenIcon,
  LinkIcon,
} from '@/components/icons';
import { DotsLoader } from '@/components/loading';
import AIImageGenButton from '@/components/ai/AIImageGenButton';

interface Channel {
  id: number;
  name: string;
}

interface DesktopPublishProps {
  user: any;
  title: string;
  onTitleChange: (v: string) => void;
  content: string;
  onContentChange: (v: string) => void;
  category: string;
  onCategoryChange: (v: string) => void;
  categories: { id: string | number; name: string; icon?: string }[];
  channels: Channel[];
  channelId: number | null;
  onChannelChange: (v: number | null) => void;
  imagePreviews: string[];
  onRemoveImage: (i: number) => void;
  onImageUpload: () => void;
  isPublishing: boolean;
  onPublish: () => void;
  videoPreview: string | null;
  onRemoveVideo: () => void;
}

export default function DesktopPublish({
  user,
  title,
  onTitleChange,
  content,
  onContentChange,
  category,
  onCategoryChange,
  categories,
  channels,
  channelId,
  onChannelChange,
  imagePreviews,
  onRemoveImage,
  onImageUpload,
  isPublishing,
  onPublish,
  videoPreview,
  onRemoveVideo,
}: DesktopPublishProps) {
  const [activeTab, setActiveTab] = useState<'edit' | 'preview'>('edit');
  const selectedCategory = categories.find(c => String(c.id) === String(category));

  // 简单的 Markdown 预览
  const renderPreview = (text: string) => {
    return text
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/```([\s\S]*?)```/g, '<pre class="bg-[#0f1117] p-3 rounded-lg my-2 text-sm overflow-x-auto"><code>$1</code></pre>')
      .replace(/`([^`]+)`/g, '<code class="bg-[#23272f] px-1.5 py-0.5 rounded text-sm text-orange-400">$1</code>')
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/\*([^*]+)\*/g, '<em>$1</em>')
      .replace(/^### (.+)$/gm, '<h3 class="text-base font-bold mt-3 mb-1">$1</h3>')
      .replace(/^## (.+)$/gm, '<h2 class="text-lg font-bold mt-4 mb-1">$1</h2>')
      .replace(/^# (.+)$/gm, '<h1 class="text-xl font-bold mt-4 mb-2">$1</h1>')
      .replace(/^- (.+)$/gm, '<li class="ml-4 list-disc">$1</li>')
      .replace(/^> (.+)$/gm, '<blockquote class="border-l-3 border-[#2d323c] pl-3 text-[#9ca3af] my-1">$1</blockquote>')
      .replace(/@(\S+)/g, '<span class="text-orange-500 font-medium">@$1</span>')
      .replace(/#(\S+)/g, '<span class="text-blue-500 font-medium">#$1</span>')
      .replace(/\n/g, '<br/>');
  };

  return (
    <div className="max-w-3xl mx-auto">
      {/* 顶部操作栏 */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          {/* 编辑/预览切换 */}
          <div className="flex bg-[#23272f] rounded-xl p-1">
            <button
              onClick={() => setActiveTab('edit')}
              className={`px-4 py-1.5 text-sm font-medium rounded-lg transition-all ${
                activeTab === 'edit' ? 'bg-[#181b22] text-[#f9fafb] shadow-sm' : 'text-[#9ca3af] hover:text-[#e5e7eb]'
              }`}
            >
              编辑
            </button>
            <button
              onClick={() => setActiveTab('preview')}
              className={`px-4 py-1.5 text-sm font-medium rounded-lg transition-all ${
                activeTab === 'preview' ? 'bg-[#181b22] text-[#f9fafb] shadow-sm' : 'text-[#9ca3af] hover:text-[#e5e7eb]'
              }`}
            >
              预览
            </button>
          </div>
        </div>

        {/* 发布按钮 */}
        <button
          onClick={onPublish}
          disabled={!title.trim() || !content.trim() || isPublishing}
          className="px-6 py-2.5 bg-gray-900 text-white text-sm font-medium rounded-xl hover:bg-gray-800 disabled:opacity-40 disabled:cursor-not-allowed transition-all flex items-center gap-2 active:scale-[0.97]"
        >
          {isPublishing ? (
            <>
              <DotsLoader size="sm" color="white" />
              发布中...
            </>
          ) : (
            <>
              <CheckIcon size={14} />
              发布
            </>
          )}
        </button>
      </div>

      <div className="lg-card rounded-2xl overflow-hidden">
        {activeTab === 'edit' ? (
          <>
            {/* 分类和频道选择栏 */}
            <div className="px-6 pt-5 pb-3 flex items-center gap-3 flex-wrap">
              {/* 分类选择 - 胶囊按钮 */}
              <div className="flex gap-1.5 flex-wrap">
                {categories.slice(0, 6).map((cat) => (
                  <button
                    key={cat.id}
                    onClick={() => onCategoryChange(String(cat.id))}
                    className={`px-3 py-1.5 text-xs font-medium rounded-full transition-all ${
                      String(category) === String(cat.id)
                        ? 'bg-gray-900 text-white'
                        : 'bg-[#0f1117] text-[#9ca3af] hover:bg-[#23272f]'
                    }`}
                  >
                    {cat.icon} {cat.name}
                  </button>
                ))}
                {categories.length > 6 && (
                  <select
                    value={category}
                    onChange={(e) => onCategoryChange(e.target.value)}
                    className="px-3 py-1.5 text-xs font-medium rounded-full bg-[#0f1117] text-[#9ca3af] border-0 focus:outline-none cursor-pointer"
                  >
                    {categories.slice(6).map((cat) => (
                      <option key={cat.id} value={String(cat.id)}>{cat.icon} {cat.name}</option>
                    ))}
                  </select>
                )}
              </div>

              {/* 频道选择 */}
              {channels.length > 0 && (
                <select
                  value={channelId || ''}
                  onChange={(e) => onChannelChange(e.target.value ? parseInt(e.target.value) : null)}
                  className="px-3 py-1.5 text-xs font-medium rounded-full bg-orange-500/10 text-orange-400 border-0 focus:outline-none cursor-pointer ml-auto"
                >
                  <option value="">选择频道</option>
                  {channels.map((ch) => (
                    <option key={ch.id} value={String(ch.id)}>{ch.name}</option>
                  ))}
                </select>
              )}
            </div>

            {/* 标题输入 */}
            <div className="px-6 py-2">
              <input
                type="text"
                value={title}
                onChange={(e) => onTitleChange(e.target.value)}
                placeholder="输入标题..."
                className="w-full text-xl font-semibold text-[#f9fafb] placeholder-[#6b7280] focus:outline-none"
                maxLength={100}
              />
              <div className="flex justify-end mt-1">
                <span className="text-[10px] text-[#6b7280]">{title.length}/100</span>
              </div>
            </div>

            {/* 分割线 */}
            <div className="mx-6 border-t border-[#23272f]" />

            {/* 内容输入 */}
            <div className="px-6 py-4">
              <textarea
                value={content}
                onChange={(e) => onContentChange(e.target.value)}
                placeholder="分享你的想法...&#10;&#10;支持 Markdown 语法：&#10;  **粗体**  *斜体*  `代码`  # 标题&#10;  @用户名  #话题名"
                className="w-full min-h-[300px] text-sm text-[#e5e7eb] leading-relaxed placeholder-[#6b7280] focus:outline-none resize-none"
                maxLength={50000}
              />
              <div className="flex justify-end mt-1">
                <span className="text-[10px] text-[#6b7280]">{content.length}/50000</span>
              </div>
            </div>

            {/* 媒体预览 */}
            {(imagePreviews.length > 0 || videoPreview) && (
              <div className="px-6 pb-4">
                <div className="flex gap-2 flex-wrap">
                  {imagePreviews.map((preview, i) => (
                    <div key={i} className="relative w-24 h-24 rounded-xl overflow-hidden bg-[#23272f] group">
                      <img src={preview} alt="" className="w-full h-full object-cover" />
                      <button
                        onClick={() => onRemoveImage(i)}
                        className="absolute top-1 right-1 w-5 h-5 bg-black/50 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <XIcon size={10} className="text-white" />
                      </button>
                    </div>
                  ))}
                  {videoPreview && (
                    <div className="relative w-24 h-24 rounded-xl overflow-hidden bg-[#23272f] group">
                      <video src={videoPreview} className="w-full h-full object-cover" />
                      <button
                        onClick={onRemoveVideo}
                        className="absolute top-1 right-1 w-5 h-5 bg-black/50 rounded-full flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <XIcon size={10} className="text-white" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 快捷工具栏 */}
            <div className="border-t border-[#23272f] px-6 py-3 flex items-center gap-1">
              <button
                onClick={onImageUpload}
                className="p-2 rounded-lg text-[#6b7280] hover:text-[#9ca3af] hover:bg-[#0f1117] transition-colors"
                title="添加图片"
              >
                <ImageIcon size={18} />
              </button>
              <button
                onClick={() => onContentChange(content + '**粗体**')}
                className="p-2 rounded-lg text-[#6b7280] hover:text-[#9ca3af] hover:bg-[#0f1117] transition-colors text-xs font-bold"
                title="粗体"
              >
                B
              </button>
              <button
                onClick={() => onContentChange(content + '*斜体*')}
                className="p-2 rounded-lg text-[#6b7280] hover:text-[#9ca3af] hover:bg-[#0f1117] transition-colors text-xs italic"
                title="斜体"
              >
                I
              </button>
              <button
                onClick={() => onContentChange(content + '`代码`')}
                className="p-2 rounded-lg text-[#6b7280] hover:text-[#9ca3af] hover:bg-[#0f1117] transition-colors text-xs font-mono"
                title="行内代码"
              >
                &lt;/&gt;
              </button>
              <button
                onClick={() => onContentChange(content + '\n```\n代码块\n```')}
                className="p-2 rounded-lg text-[#6b7280] hover:text-[#9ca3af] hover:bg-[#0f1117] transition-colors text-xs"
                title="代码块"
              >
                { }
              </button>
              <button
                onClick={() => onContentChange(content + '\n- ')}
                className="p-2 rounded-lg text-[#6b7280] hover:text-[#9ca3af] hover:bg-[#0f1117] transition-colors text-xs"
                title="列表"
              >
                •
              </button>
              <button
                onClick={() => onContentChange(content + '\n> ')}
                className="p-2 rounded-lg text-[#6b7280] hover:text-[#9ca3af] hover:bg-[#0f1117] transition-colors text-xs"
                title="引用"
              >
                &ldquo;
              </button>
              <button
                onClick={() => onContentChange(content + '@')}
                className="p-2 rounded-lg text-[#6b7280] hover:text-[#9ca3af] hover:bg-[#0f1117] transition-colors text-xs"
                title="@用户"
              >
                @
              </button>
              <button
                onClick={() => onContentChange(content + '#')}
                className="p-2 rounded-lg text-[#6b7280] hover:text-[#9ca3af] hover:bg-[#0f1117] transition-colors text-xs"
                title="#话题"
              >
                #
              </button>
              <div className="ml-auto">
                <AIImageGenButton onGenerated={(url) => onContentChange(content + `\n![AI生成图片](${url})\n`)} />
              </div>
            </div>
          </>
        ) : (
          /* 预览模式 */
          <div className="p-6">
            {/* 标签 */}
            <div className="flex items-center gap-2 mb-3 flex-wrap">
              {selectedCategory && (
                <span className="text-xs px-2.5 py-1 bg-[#23272f] text-[#9ca3af] rounded-full">
                  {selectedCategory.icon} {selectedCategory.name}
                </span>
              )}
              {channelId && channels.find(c => c.id === channelId) && (
                <span className="text-xs px-2.5 py-1 bg-orange-500/10 text-orange-400 rounded-full">
                  {channels.find(c => c.id === channelId)?.name}
                </span>
              )}
            </div>

            {/* 标题 */}
            {title ? (
              <h1 className="text-2xl font-bold text-[#f9fafb] mb-4">{title}</h1>
            ) : (
              <div className="h-8 bg-[#0f1117] rounded-lg mb-4 flex items-center px-3">
                <span className="text-sm text-[#6b7280]">未输入标题</span>
              </div>
            )}

            {/* 媒体预览 */}
            {(imagePreviews.length > 0 || videoPreview) && (
              <div className="flex gap-2 flex-wrap mb-4">
                {imagePreviews.map((preview, i) => (
                  <div key={i} className="w-48 h-32 rounded-xl overflow-hidden bg-[#23272f]">
                    <img src={preview} alt="" className="w-full h-full object-cover" />
                  </div>
                ))}
                {videoPreview && (
                  <div className="w-48 h-32 rounded-xl overflow-hidden bg-[#23272f]">
                    <video src={videoPreview} className="w-full h-full object-cover" />
                  </div>
                )}
              </div>
            )}

            {/* 内容 */}
            {content ? (
              <div
                className="prose prose-sm max-w-none text-[#e5e7eb] leading-relaxed"
                dangerouslySetInnerHTML={{ __html: renderPreview(content) }}
              />
            ) : (
              <div className="h-32 bg-[#0f1117] rounded-lg flex items-center justify-center">
                <span className="text-sm text-[#6b7280]">未输入内容</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
