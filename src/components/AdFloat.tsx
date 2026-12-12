'use client';

/**
 * 全站悬浮广告（float_global 广告位）
 *
 * - 挂载于 layout，全站底部悬浮展示
 * - 用户关闭后 4 小时内不再展示（localStorage 频控）
 * - 曝光/点击上报与 AdBanner 共用
 */

import { useEffect, useState } from 'react';
import { reportAdClick, reportAdImpression } from '@/components/AdBanner';

const DISMISS_KEY = 'ad_float_dismissed_until';
const DISMISS_HOURS = 4;

interface AdItem {
  id: number;
  name: string;
  description: string | null;
  type: string;
  media_url: string | null;
  cta_text?: string | null;
  link_url: string | null;
}

export default function AdFloat() {
  const [ad, setAd] = useState<AdItem | null>(null);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    // 频控检查
    try {
      const until = Number(localStorage.getItem(DISMISS_KEY) || 0);
      if (until > Date.now()) return;
    } catch { /* localStorage 不可用时正常展示 */ }

    (async () => {
      try {
        const res = await fetch('/api/ads/display?slot_id=float_global&count=1');
        const data = await res.json();
        if (data.success && data.ads?.length > 0) {
          setAd(data.ads[0]);
          setHidden(false);
        }
      } catch { /* 静默失败 */ }
    })();
  }, []);

  useEffect(() => {
    if (ad && !hidden) reportAdImpression(ad.id);
  }, [ad, hidden]);

  const dismiss = () => {
    setHidden(true);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now() + DISMISS_HOURS * 60 * 60 * 1000));
    } catch { /* ignore */ }
  };

  if (!ad || hidden) return null;

  const handleClick = () => {
    reportAdClick(ad.id);
    if (ad.link_url) window.open(ad.link_url, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="fixed z-40 bottom-20 lg:bottom-6 right-3 lg:right-6 w-[calc(100vw-24px)] max-w-[340px]">
      <div className="lg-card rounded-xl overflow-hidden shadow-lg shadow-black/30">
        <div className="flex items-center gap-3 p-3">
          {ad.media_url && (
            <img
              src={ad.media_url}
              alt={ad.name}
              className="w-14 h-14 rounded-lg object-cover flex-shrink-0 bg-[#23272f]"
              onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
            />
          )}
          <button onClick={handleClick} className="flex-1 min-w-0 text-left">
            <p className="text-[13px] font-medium text-[#f9fafb] truncate">{ad.name}</p>
            {ad.description && <p className="text-[11px] text-[#9ca3af] mt-0.5 line-clamp-2">{ad.description}</p>}
            {ad.link_url && (
              <span className="inline-block mt-1 text-[11px] px-2 py-0.5 rounded-lg bg-amber-500/15 text-amber-400 font-medium">
                {ad.cta_text || '查看详情'} &rarr;
              </span>
            )}
          </button>
          <button
            onClick={dismiss}
            aria-label="关闭广告"
            className="self-start p-1 -m-1 rounded-lg text-[#6b7280] hover:text-[#e5e7eb] hover:bg-[#23272f] transition-colors"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="px-3 pb-1.5 flex justify-between items-center">
          <span className="text-[9px] text-[#6b7280]">广告</span>
        </div>
      </div>
    </div>
  );
}
