'use client';

import React, { useState, useEffect } from 'react';
import { XIcon } from '@/components/icons';

interface AdData {
  id: number;
  name: string;
  description?: string;
  type: string;
  media_url?: string;
  link_url?: string;
  slot_name?: string;
  stats?: { total_impressions: number; total_clicks: number };
}

interface AdFeedProps {
  index?: number;
  slotId?: string;
  type?: 'feed' | 'banner';
  className?: string;
}

export default function AdFeed({ index = 0, slotId, type, className = '' }: AdFeedProps) {
  const [dismissed, setDismissed] = useState(false);
  const [adData, setAdData] = useState<AdData | null>(null);
  const [fallbackIndex, setFallbackIndex] = useState(0);

  useEffect(() => {
    const key = `ad_feed_dismissed_${index}`;
    const dismissedAt = localStorage.getItem(key);
    if (dismissedAt) {
      const hoursSince = (Date.now() - parseInt(dismissedAt)) / (1000 * 60 * 60);
      if (hoursSince < 4) {
        setDismissed(true);
        return;
      }
    }

    setFallbackIndex(index);

    // 尝试从后端 API 获取广告
    const fetchAd = async () => {
      try {
        const params = new URLSearchParams({ is_active: 'true' });
        if (slotId) params.set('slot_id', slotId);
        const res = await fetch(`/api/ads?${params}`);
        const data = await res.json();
        if (data.success && data.ads && data.ads.length > 0) {
          // 按 index 轮播选择
          const ad = data.ads[index % data.ads.length];
          setAdData(ad);
          // 上报曝光
          fetch('/api/ads/impressions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ad_id: ad.id }),
          }).catch(() => {});
        }
      } catch {
        // API 失败时使用 fallback
      }
    };

    fetchAd();
  }, [index, slotId]);

  const handleDismiss = () => {
    setDismissed(true);
    localStorage.setItem(`ad_feed_dismissed_${index}`, String(Date.now()));
  };

  const handleClick = () => {
    if (adData?.link_url) {
      fetch('/api/ads/clicks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ad_id: adData.id }),
      }).catch(() => {});
    }
  };

  if (dismissed) return null;

  // 真实广告数据
  if (adData) {
    const Wrapper = adData.link_url ? 'a' : 'div';
    const wrapperProps = adData.link_url
      ? { href: adData.link_url, target: '_blank', rel: 'noopener noreferrer', onClick: handleClick }
      : {};

    return (
      <Wrapper {...(wrapperProps as any)} className={`relative group block bg-[#181b22] rounded-xl border border-[#23272f]/80 overflow-hidden hover:shadow-md transition-all duration-300 hover:-translate-y-0.5 ${className}`}>
        {/* 顶部彩条 */}
        <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-orange-400/0 via-orange-400/60 to-orange-400/0 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
        {/* 关闭按钮 */}
        <button
          onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleDismiss(); }}
          className="absolute top-3 right-3 p-1 rounded-md text-[#6b7280] hover:text-[#9ca3af] hover:bg-[#0f1117] transition-colors z-10"
          title="关闭"
        >
          <XIcon size={12} />
        </button>

        {/* 图片区域 */}
        {adData.media_url && adData.type === 'image' && (
          <div className="relative h-32 overflow-hidden">
            <img src={adData.media_url} alt={adData.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
            <div className="absolute inset-0 bg-gradient-to-t from-white/80 to-transparent" />
          </div>
        )}

        {/* 内容 */}
        <div className="p-4">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-[10px] font-medium px-1.5 py-0.5 bg-orange-500/10 text-orange-400 rounded">
              广告
            </span>
            {adData.slot_name && (
              <span className="text-[10px] text-[#6b7280]">{adData.slot_name}</span>
            )}
          </div>
          <h4 className="text-sm font-medium text-[#f9fafb] mb-1.5 pr-6 group-hover:text-orange-400 transition-colors">{adData.name}</h4>
          {adData.description && <p className="text-xs text-[#9ca3af] leading-relaxed mb-3">{adData.description}</p>}
          {adData.link_url && (
            <span className="inline-block px-4 py-1.5 text-xs font-medium bg-gray-900 text-white rounded-lg group-hover:bg-orange-500 transition-colors duration-300">
              查看详情
            </span>
          )}
        </div>
      </Wrapper>
    );
  }

  // Fallback 信息流广告
  const ads = [
    {
      title: '烬火 Pro 会员',
      description: '升级 Pro 会员，享受无广告浏览、专属身份标识、高级搜索等特权',
      badge: '推荐',
      cta: '立即升级',
      link: '/membership',
      gradient: 'from-orange-500/5 via-transparent to-amber-500/5',
      accent: 'bg-gradient-to-r from-orange-500 to-red-500',
    },
    {
      title: 'MC 联动任务',
      description: '在 Minecraft 中完成任务赢取火币奖励，游戏社区双端联动',
      badge: '热门',
      cta: '参与任务',
      link: '/mc-tasks',
      gradient: 'from-emerald-500/5 via-transparent to-teal-500/5',
      accent: 'bg-gradient-to-r from-emerald-500 to-teal-500',
    },
    {
      title: '频道入驻开放',
      description: '创建你的专属频道，聚集同好，打造社区子文化圈',
      badge: '新',
      cta: '创建频道',
      link: '/channel-pro',
      gradient: 'from-blue-500/5 via-transparent to-violet-500/5',
      accent: 'bg-gradient-to-r from-blue-500 to-violet-500',
    },
  ];

  const ad = ads[fallbackIndex % ads.length];

  return (
    <a href={ad.link} className={`relative group block bg-[#181b22] rounded-xl border border-[#23272f]/80 overflow-hidden hover:shadow-md transition-all duration-300 hover:-translate-y-0.5 ${className}`}>
      {/* 左侧彩色边条 */}
      <div className={`absolute left-0 top-0 bottom-0 w-[3px] ${ad.accent} opacity-0 group-hover:opacity-100 transition-opacity duration-300`} />
      {/* 顶部彩条 */}
      <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-orange-400/0 via-orange-400/60 to-orange-400/0 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
      {/* 渐变背景 */}
      <div className={`absolute inset-0 bg-gradient-to-br ${ad.gradient} opacity-0 group-hover:opacity-100 transition-opacity duration-500`} />

      {/* 关闭按钮 */}
      <button
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleDismiss(); }}
        className="absolute top-3 right-3 p-1 rounded-md text-[#6b7280] hover:text-[#9ca3af] hover:bg-[#0f1117] transition-colors z-10"
        title="关闭"
      >
        <XIcon size={12} />
      </button>

      {/* 内容 */}
      <div className="relative p-4">
        <div className="flex items-center gap-2 mb-2">
          <span className="text-[10px] font-medium px-1.5 py-0.5 bg-orange-500/10 text-orange-400 rounded">
            {ad.badge}
          </span>
          <span className="text-[10px] text-[#6b7280]">广告</span>
        </div>
        <h4 className="text-sm font-medium text-[#f9fafb] mb-1.5 pr-6 group-hover:text-orange-400 transition-colors">{ad.title}</h4>
        <p className="text-xs text-[#9ca3af] leading-relaxed mb-3">{ad.description}</p>
        <span className="inline-block px-4 py-1.5 text-xs font-medium bg-gray-900 text-white rounded-lg group-hover:bg-orange-500 transition-colors duration-300">
          {ad.cta}
        </span>
      </div>
    </a>
  );
}
