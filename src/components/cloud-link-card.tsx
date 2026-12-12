'use client';

import { CloudIcons, CloudNames, type CloudPlatformType } from './cloud-icons';
import { type ParsedCloudLink } from '@/lib/cloud-link-parser';

interface CloudLinkCardProps {
  link: ParsedCloudLink;
  onCopy?: (text: string) => void;
}

export default function CloudLinkCard({ link, onCopy }: CloudLinkCardProps) {
  const IconComponent = CloudIcons[link.platform];
  const platformName = CloudNames[link.platform];

  const handleCopy = () => {
    const textToCopy = link.extractionCode
      ? `${link.url} 提取码:${link.extractionCode}`
      : link.url;

    navigator.clipboard.writeText(textToCopy).then(() => {
      if (onCopy) {
        onCopy('链接已复制');
      } else {
        alert('链接已复制');
      }
    });
  };

  return (
    <div className="lg-card lg-hover rounded-xl overflow-hidden">
      {/* 平台信息头部 */}
      <div className="flex items-center gap-3 px-4 py-3 bg-gradient-to-r from-blue-50 to-purple-50 border-b border-[#23272f]">
        <div className="flex-shrink-0">
          <IconComponent className="w-6 h-6" />
        </div>
        <span className="font-semibold text-[#e5e7eb] text-sm">{platformName}</span>
      </div>

      {/* 链接内容 */}
      <div className="p-4">
        <div className="space-y-2">
          {/* URL 显示 */}
          <div className="flex items-center gap-2">
            <div className="flex-1 min-w-0">
              <a
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-400 hover:text-blue-300 text-sm truncate block"
              >
                {link.url}
              </a>
            </div>
          </div>

          {/* 提取码显示 */}
          {link.extractionCode && (
            <div className="flex items-center gap-2 bg-yellow-500/10 border border-yellow-500/25 rounded-lg px-3 py-2">
              <span className="text-xs text-[#9ca3af] whitespace-nowrap">提取码:</span>
              <span className="text-sm font-mono font-bold text-yellow-300">
                {link.extractionCode}
              </span>
              <button
                onClick={handleCopy}
                className="ml-auto text-xs px-3 py-1 bg-yellow-600 text-white rounded hover:bg-yellow-700 transition-colors whitespace-nowrap"
              >
                复制
              </button>
            </div>
          )}

          {/* 没有提取码时显示复制按钮 */}
          {!link.extractionCode && (
            <div className="flex justify-end">
              <button
                onClick={handleCopy}
                className="text-xs px-3 py-1 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
              >
                复制链接
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// 云盘链接列表组件
interface CloudLinkListProps {
  links: ParsedCloudLink[];
  onCopy?: (message: string) => void;
}

export function CloudLinkList({ links, onCopy }: CloudLinkListProps) {
  if (links.length === 0) {
    return null;
  }

  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-[#e5e7eb] mb-2">云盘资源</h3>
      {links.map((link, index) => (
        <CloudLinkCard key={index} link={link} onCopy={onCopy} />
      ))}
    </div>
  );
}
