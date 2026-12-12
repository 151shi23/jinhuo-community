'use client';

import { useState } from 'react';
import type { GenericLink } from '@/lib/link-parser';
import { LinkType, getLinkTypeIcon, getLinkTypeColor, getLinkTypeDescription, shortenUrl } from '@/lib/link-parser';

interface GenericLinkProps {
  link: GenericLink;
  onOpen?: (url: string) => void;
}

export default function GenericLink({ link, onOpen }: GenericLinkProps) {
  const [showOriginalLink, setShowOriginalLink] = useState(false);

  const handleOpenClick = () => {
    if (onOpen) {
      onOpen(link.url);
    } else {
      window.open(link.url, '_blank', 'noopener,noreferrer');
    }
  };

  const color = getLinkTypeColor(link.type);
  const icon = getLinkTypeIcon(link.type);
  const description = getLinkTypeDescription(link.type);

  // 根据类型决定是否显示内嵌预览
  const canPreview = link.type === LinkType.Image || link.type === LinkType.Video;

  return (
    <div className="my-3 bg-[#181b22] border border-[#2d323c] rounded-xl overflow-hidden shadow-sm">
      {/* 链接类型标识 */}
      <div className={`px-4 py-2.5 flex items-center justify-between ${color}`}>
        <div className="flex items-center gap-2">
          <span className="text-xl">{icon}</span>
          <span className="text-white font-semibold text-sm">{description}</span>
        </div>
        <button
          onClick={() => setShowOriginalLink(!showOriginalLink)}
          className="text-white/80 hover:text-white text-xs flex items-center gap-1"
        >
          {showOriginalLink ? '隐藏链接' : '查看链接'}
          <svg
            className={`w-3.5 h-3.5 transition-transform ${showOriginalLink ? 'rotate-180' : ''}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>
      </div>

      {/* 链接内容 */}
      <div className="p-3 space-y-2.5">
        {/* 原始链接 */}
        {showOriginalLink && (
          <div className="lg-input rounded-lg p-2.5">
            <div className="text-xs text-[#9ca3af] mb-1">原始链接:</div>
            <div className="text-xs text-[#e5e7eb] break-all font-mono">
              {link.url}
            </div>
          </div>
        )}

        {/* 预览区域（仅图片和视频） */}
        {canPreview && (
          <div className="lg-modal rounded-lg overflow-hidden">
            {link.type === LinkType.Image && (
              <img
                src={link.url}
                alt="图片预览"
                className="w-full h-auto max-h-64 object-contain"
                loading="lazy"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
            )}
            {link.type === LinkType.Video && (
              <video
                src={link.url}
                controls
                className="w-full h-auto max-h-64"
                preload="metadata"
              >
                您的浏览器不支持视频播放
              </video>
            )}
          </div>
        )}

        {/* 操作按钮 */}
        <button
          onClick={handleOpenClick}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-gray-700 to-gray-800 text-white text-sm font-medium rounded-lg hover:opacity-90 transition-opacity shadow-sm"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
          </svg>
          <span>打开链接</span>
        </button>
      </div>
    </div>
  );
}
