'use client';

/**
 * 通用广告组件
 *
 * - 从 /api/ads/display 拉取指定广告位的广告并按类型渲染（image/video/text/card）
 * - IntersectionObserver 曝光上报 + 点击上报
 * - 可选占位（广告位招租）、定时轮换
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { AD_SLOT_MAP } from '@/lib/ads/slots';

interface AdItem {
  id: number;
  slot_id: string;
  name: string;
  description: string | null;
  type: string;
  media_url: string | null;
  cta_text?: string | null;
  link_url: string | null;
  weight: number;
}

interface AdBannerProps {
  slotId: string;
  className?: string;
  /** @deprecated 旧调用兼容字段，忽略 */
  type?: string;
  /** @deprecated 旧调用兼容字段，忽略 */
  position?: string;
  /** 展示形态：default 常规容器 / feed 信息流嵌入 / sidebar 侧边栏紧凑 */
  variant?: 'default' | 'feed' | 'sidebar';
  /** 无广告时是否显示"广告位招租"占位（默认 false） */
  showFallback?: boolean;
  /** 轮换间隔（毫秒），0 表示不轮换 */
  refreshInterval?: number;
  /** 请求的广告数量（信息流位可 >1，由外部自行排布） */
  count?: number;
  /** 外部受控模式：信息流插入用，传入已取好的广告数据 */
  ads?: AdItem[];
}

/** 已上报曝光的广告 id（会话内去重） */
const reportedImpressions = new Set<number>();

export function reportAdImpression(adId: number) {
  if (reportedImpressions.has(adId)) return;
  reportedImpressions.add(adId);
  fetch('/api/ads/impressions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ad_id: adId }),
  }).catch(() => {});
}

export function reportAdClick(adId: number) {
  fetch('/api/ads/clicks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ad_id: adId }),
  }).catch(() => {});
}

export default function AdBanner({
  slotId,
  className = '',
  variant = 'default',
  showFallback = false,
  refreshInterval = 0,
  count = 1,
  ads: controlledAds,
}: AdBannerProps) {
  const [ads, setAds] = useState<AdItem[]>(controlledAds ?? []);
  const [loaded, setLoaded] = useState(!!controlledAds);
  const [index, setIndex] = useState(0);
  const [visible, setVisible] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const slot = AD_SLOT_MAP.get(slotId);

  // 拉取广告
  useEffect(() => {
    if (controlledAds) {
      setAds(controlledAds);
      setLoaded(true);
      return;
    }
    const controller = new AbortController();
    (async () => {
      try {
        const res = await fetch(`/api/ads/display?slot_id=${encodeURIComponent(slotId)}&count=${count}`, {
          signal: controller.signal,
        });
        const data = await res.json();
        if (data.success) {
          setAds(data.ads || []);
          setLoaded(true);
        }
      } catch (e: unknown) {
        if ((e as Error)?.name !== 'AbortError') {
          // 广告为增强内容且有 UI 兜底；整页导航时浏览器会直接中止在途请求（AbortError 防不住），
          // 该场景与真实网络故障不可区分，降级为 warn 避免污染页面错误监控
          console.warn('[AdBanner] 加载广告失败（增强内容，不阻塞页面）:', e);
          setLoaded(true);
        }
      }
    })();
    return () => controller.abort();
  }, [slotId, count, controlledAds]);

  // 轮换
  useEffect(() => {
    if (refreshInterval <= 0 || ads.length <= 1) return;
    const timer = setInterval(() => {
      setIndex((i) => (i + 1) % ads.length);
    }, refreshInterval);
    return () => clearInterval(timer);
  }, [refreshInterval, ads.length]);

  // 曝光检测
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => setVisible(entries[0]?.isIntersecting ?? false),
      { threshold: 0.5 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const current = ads.length > 0 ? ads[index % ads.length] : null;

  useEffect(() => {
    if (visible && current) reportAdImpression(current.id);
  }, [visible, current]);

  const handleClick = useCallback((ad: AdItem) => {
    reportAdClick(ad.id);
    if (ad.link_url) {
      window.open(ad.link_url, '_blank', 'noopener,noreferrer');
    }
  }, []);

  if (!loaded && !controlledAds) return null;

  if (!current) {
    if (!showFallback) return null;
    return (
      <div ref={rootRef} className={`lg-soft border border-dashed border-[rgba(255,255,255,0.12)] rounded-xl px-4 py-3 flex items-center justify-between ${className}`}>
        <div>
          <p className="text-xs text-[#9ca3af] font-medium">广告位招租</p>
          <p className="text-[11px] text-[#6b7280] mt-0.5">{slot ? `${slot.name} · ${slot.page}` : slotId}</p>
        </div>
        <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#23272f] text-[#6b7280]">广告</span>
      </div>
    );
  }

  const adLabel = (
    <span className="absolute top-2 right-2 z-10 text-[10px] leading-none px-1.5 py-1 rounded bg-black/35 backdrop-blur-sm text-white/70 pointer-events-none">
      广告
    </span>
  );

  const isVideo = current.type === 'video' && current.media_url;

  // ===== 视频广告 =====
  if (isVideo) {
    return (
      <div ref={rootRef} onClick={() => handleClick(current)} data-testid="ad-banner" className={`relative ${variant === 'feed' ? '' : 'rounded-xl'} overflow-hidden cursor-pointer bg-black ${className}`}>
        {adLabel}
        <video
          src={current.media_url!}
          className="w-full max-h-[240px] object-cover"
          autoPlay
          muted
          loop
          playsInline
        />
        {(current.name || current.link_url) && (
          <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent px-3 py-2 flex items-center justify-between">
            <span className="text-xs text-white/90 truncate">{current.name}</span>
            {current.link_url && (
              <span className="text-[11px] px-2 py-1 rounded-lg bg-[#f59e0b] text-[#0f1117] font-medium flex-shrink-0 ml-2">查看详情</span>
            )}
          </div>
        )}
      </div>
    );
  }

  // ===== 图文卡片 =====
  if (current.type === 'card') {
    return (
      <div ref={rootRef} onClick={() => handleClick(current)} data-testid="ad-banner" className={`lg-card relative ${variant === 'feed' ? '' : 'rounded-xl'} p-3 flex items-center gap-3 cursor-pointer hover:border-[#2d323c] transition-colors ${className}`}>
        {adLabel}
        {current.media_url && (
          <img src={current.media_url} alt={current.name} className="w-16 h-16 rounded-lg object-cover flex-shrink-0 bg-[#23272f]" />
        )}
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-[#f9fafb] truncate">{current.name}</p>
          {current.description && <p className="text-xs text-[#9ca3af] mt-0.5 line-clamp-2">{current.description}</p>}
          {(current.cta_text || current.link_url) && (
            <span className="inline-block mt-1.5 text-[11px] px-2 py-1 rounded-lg bg-amber-500/15 text-amber-400 font-medium">
              {current.cta_text || '查看详情'}
            </span>
          )}
        </div>
      </div>
    );
  }

  // ===== 文字条 =====
  if (current.type === 'text' || (!current.media_url && current.type !== 'float' && current.type !== 'popup')) {
    return (
      <div ref={rootRef} onClick={() => handleClick(current)} data-testid="ad-banner" className={`lg-soft relative ${variant === 'feed' ? '' : 'rounded-xl'} px-4 py-2.5 flex items-center gap-3 cursor-pointer hover:bg-[#1a1f2b] transition-colors ${className}`}>
        <span className="text-[10px] leading-none px-1.5 py-0.5 rounded bg-[#23272f] text-[#9ca3af] flex-shrink-0">广告</span>
        <p className="text-sm text-[#e5e7eb] truncate flex-1">{current.name}</p>
        {current.description && <p className="text-xs text-[#9ca3af] truncate hidden sm:block">{current.description}</p>}
        {current.link_url && (
          <span className="text-xs text-amber-400 flex-shrink-0">{current.cta_text || '了解详情'} &rarr;</span>
        )}
      </div>
    );
  }

  // ===== 图片横幅（默认） =====
  return (
    <div ref={rootRef} onClick={() => handleClick(current)} data-testid="ad-banner" className={`relative ${variant === 'feed' ? '' : 'rounded-xl'} overflow-hidden cursor-pointer group bg-[#181b22] ${className}`}>
      {variant === 'sidebar' && <style>{`.ad-img-sidebar{max-height:160px}`}</style>}
      {adLabel}
      {current.media_url ? (
        <img
          src={current.media_url}
          alt={current.name}
          className={`w-full ${variant === 'sidebar' ? 'max-h-[160px]' : 'max-h-[260px]'} object-cover transition-transform duration-300 group-hover:scale-[1.01]`}
          loading="lazy"
          onError={(e) => {
            (e.target as HTMLImageElement).style.display = 'none';
          }}
        />
      ) : null}
      {(!current.media_url || current.name || current.description) && (
        <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/70 to-transparent px-3 py-2">
          <p className="text-xs text-white/90 truncate">{current.name}</p>
          {current.description && <p className="text-[11px] text-white/60 truncate">{current.description}</p>}
        </div>
      )}
      {!current.media_url && (
        <div className="h-20 flex items-center justify-center">
          <p className="text-sm text-[#9ca3af]">{current.name}</p>
        </div>
      )}
    </div>
  );
}
