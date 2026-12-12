'use client';

import { useState } from 'react';
import type { CloudDriveLink } from '@/lib/cloud-drive-parser';
import { CloudDrivePlatform, getCloudDriveConfig } from '@/lib/cloud-drive-parser';

interface CloudDriveLinkProps {
  link: CloudDriveLink;
  onInlineOpen?: (url: string) => void;
}

export default function CloudDriveLink({ link, onInlineOpen }: CloudDriveLinkProps) {
  const [showOriginalLink, setShowOriginalLink] = useState(false);
  const config = getCloudDriveConfig(link.platform);

  const handleOriginalLinkClick = () => {
    window.open(link.url, '_blank', 'noopener,noreferrer');
  };

  const handleInlineOpenClick = () => {
    if (onInlineOpen) {
      onInlineOpen(link.url);
    } else {
      // 默认行为：新标签页打开
      window.open(link.url, '_blank', 'noopener,noreferrer');
    }
  };

  const getPlatformDescription = () => {
    switch (link.platform) {
      case CloudDrivePlatform.BaiduPan:
        return '百度网盘 - 国内最大的云存储服务';
      case CloudDrivePlatform.AliYunPan:
        return '阿里云盘 - 阿里巴巴旗下云盘服务';
      case CloudDrivePlatform.TencentWeiyun:
        return '腾讯微云 - 腾讯旗下云盘服务';
      case CloudDrivePlatform.QuarkPan:
        return '夸克网盘 - 阿里智能云盘';
      case CloudDrivePlatform.Lanzou:
        return '蓝奏云 - 专注于小文件分享';
      case CloudDrivePlatform.TianyiCloud:
        return '天翼云盘 - 中国电信云盘服务';
      case CloudDrivePlatform.Pan115:
        return '115网盘 - 国内老牌网盘';
      case CloudDrivePlatform.Pan123:
        return '123网盘 - 国内新兴云盘服务';
      case CloudDrivePlatform.OneDrive:
        return 'OneDrive - 微软云存储服务';
      case CloudDrivePlatform.GoogleDrive:
        return 'Google Drive - 谷歌云盘';
      case CloudDrivePlatform.Dropbox:
        return 'Dropbox - 国际知名云存储';
      case CloudDrivePlatform.MEGA:
        return 'MEGA - 加密云存储服务';
      default:
        return '云盘链接';
    }
  };

  const canInlineOpen = () => {
    // 某些云盘可能不支持内嵌打开
    return link.platform !== CloudDrivePlatform.BaiduPan &&
           link.platform !== CloudDrivePlatform.QuarkPan &&
           link.platform !== CloudDrivePlatform.Lanzou &&
           link.platform !== CloudDrivePlatform.Pan123;
  };

  return (
    <div className="my-4 bg-[#181b22] border border-[#2d323c] rounded-xl overflow-hidden shadow-sm">
      {/* 平台标识 */}
      <div className={`px-4 py-3 flex items-center justify-between ${config?.color || 'bg-[#0f1117]0'}`}>
        <div className="flex items-center gap-2">
          <span className="text-2xl">{config?.icon || '☁️'}</span>
          <span className="text-white font-semibold text-base">{link.platform}</span>
        </div>
        <button
          onClick={() => setShowOriginalLink(!showOriginalLink)}
          className="text-white/80 hover:text-white text-xs flex items-center gap-1"
        >
          {showOriginalLink ? '隐藏链接' : '查看链接'}
          <svg
            className={`w-4 h-4 transition-transform ${showOriginalLink ? 'rotate-180' : ''}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
          </svg>
        </button>
      </div>

      {/* 链接详情 */}
      <div className="p-4 space-y-3">
        {/* 描述 */}
        <p className="text-sm text-[#9ca3af]">{getPlatformDescription()}</p>

        {/* 提取码 */}
        {link.extractionCode && (
          <div className="flex items-center gap-2 bg-blue-500/10 border border-blue-500/25 rounded-lg px-3 py-2">
            <span className="text-xs text-blue-300 font-medium">提取码:</span>
            <span className="text-sm font-mono text-blue-300 bg-[#181b22] px-2 py-1 rounded select-all">
              {link.extractionCode}
            </span>
          </div>
        )}

        {/* 原始链接 */}
        {showOriginalLink && (
          <div className="lg-input rounded-lg p-3">
            <div className="text-xs text-[#9ca3af] mb-1">原始链接:</div>
            <div className="text-xs text-[#e5e7eb] break-all font-mono">
              {link.url}
            </div>
          </div>
        )}

        {/* 操作按钮 */}
        <div className="flex gap-2 pt-2">
          <button
            onClick={handleOriginalLinkClick}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-500 to-purple-500 text-white text-sm font-medium rounded-lg hover:opacity-90 transition-opacity shadow-sm"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
            </svg>
            <span>打开链接</span>
          </button>
          
          {canInlineOpen() && (
            <button
              onClick={handleInlineOpenClick}
              className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-[#181b22] border-2 border-blue-500 text-blue-400 text-sm font-medium rounded-lg hover:bg-blue-500/10 transition-colors"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 5a1 1 0 011-1h14a1 1 0 011 1v2a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM4 13a1 1 0 011-1h6a1 1 0 011 1v6a1 1 0 01-1 1H5a1 1 0 01-1-1v-6zM16 13a1 1 0 011-1h2a1 1 0 011 1v6a1 1 0 01-1 1h-2a1 1 0 01-1-1v-6z" />
              </svg>
              <span>站内下载</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
