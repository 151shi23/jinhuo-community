'use client';

import { useState, useEffect, useCallback } from 'react';

// ============ Types ============
interface RankingItem {
  item_id: string;
  item_name: string;
  rank: number;
  rank_change: number;
  sub_type: string;
  icon_url?: string;
  author?: string;
  download_count?: number;
  like_count?: number;
}

interface MCRankingProps {
  variant?: 'desktop' | 'mobile';
  maxItems?: number;
}

// ============ Constants ============
const RANKING_TABS = [
  { key: 'pe_download', label: '免费榜' },
  { key: 'pe_sell', label: '畅销榜' },
  { key: 'pe_hot', label: '热门飙升' },
  { key: 'pc_download', label: '端游下载' },
  { key: 'pc_like', label: '端游点赞' },
] as const;

const SUB_TYPES = [
  { key: '', label: '全部' },
  { key: 'add_ons', label: '模组' },
  { key: 'world', label: '地图' },
  { key: 'resource_pack', label: '材质' },
  { key: 'lobby', label: '大厅' },
] as const;

// ============ Helpers ============
function getRankStyle(rank: number): string {
  if (rank === 1) return 'text-[#d4a84a] font-bold';
  if (rank === 2) return 'text-[#a8a29e] font-semibold';
  if (rank === 3) return 'text-[#c8805a] font-semibold';
  return 'text-[#504a42] font-mono';
}

function RankChangeIndicator({ change }: { change: number }) {
  if (change === 0) {
    return <span className="text-[10px] text-[#504a42]">-</span>;
  }
  if (change > 0) {
    return (
      <span className="inline-flex items-center gap-0.5 text-[10px] text-[#22c55e]">
        <svg width="8" height="8" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M6 9V3M3 5l3-3 3 3" />
        </svg>
        {change}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-0.5 text-[10px] text-[#ef4444]">
      <svg width="8" height="8" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M6 3v6M3 7l3 3 3-3" />
      </svg>
      {Math.abs(change)}
    </span>
  );
}

function SubTypeBadge({ subType }: { subType: string }) {
  const labels: Record<string, string> = {
    add_ons: '模组',
    world: '地图',
    resource_pack: '材质',
    lobby: '大厅',
    skin: '皮肤',
  };
  const label = labels[subType] || subType;
  if (!label) return null;
  return (
    <span className="text-[9px] px-1.5 py-0.5 rounded bg-[#23272f] text-[#6b7280] flex-shrink-0">
      {label}
    </span>
  );
}

// ============ Component ============
export default function MCRanking({ variant = 'desktop', maxItems }: MCRankingProps) {
  const [activeTab, setActiveTab] = useState<string>('pe_download');
  const [subType, setSubType] = useState<string>('');
  const [items, setItems] = useState<RankingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [needAuth, setNeedAuth] = useState(false);

  const displayCount = maxItems || (variant === 'desktop' ? 10 : 15);

  const fetchRanking = useCallback(async () => {
    setLoading(true);
    setError(null);
    setNeedAuth(false);
    try {
      const params = new URLSearchParams({
        type: activeTab,
        span: '50',
      });
      if (subType) params.append('sub_type', subType);

      const response = await fetch(`/api/mc-ranking?${params.toString()}`);
      const json = await response.json();

      if (json.success && json.data?.items) {
        setItems(json.data.items.slice(0, displayCount));
      } else {
        setItems(json.items || []);
        if (json.needAuth) {
          setNeedAuth(true);
          setError(json.error || '需要配置 API Cookie');
        } else if (!json.success) {
          setError(json.error || '加载失败');
        }
      }
    } catch {
      setError('网络异常');
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [activeTab, subType, displayCount]);

  useEffect(() => {
    fetchRanking();
  }, [fetchRanking]);

  const isDesktop = variant === 'desktop';

  return (
    <div className={`bg-[#141210] border border-[#252218] rounded-xl ${isDesktop ? 'p-4' : 'p-4'}`}>
      {/* Header */}
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#c89b5c" strokeWidth="1.5">
            <path d="M8 21h8M12 17v4M7 4h10l-1 8H8L7 4z" />
            <path d="M5 4h2M17 4h2M5 4a2 2 0 012-2h10a2 2 0 012 2" />
          </svg>
          <span className={`font-medium text-[#e0dcd4] ${isDesktop ? 'text-[13px]' : 'text-sm'}`}>
            MC 模组排行榜
          </span>
        </div>
        <a
          href="https://mcdev.webapp.163.com"
          target="_blank"
          rel="noopener noreferrer"
          className="text-[11px] text-[#504a42] hover:text-[#8a8278] transition-colors"
        >
          网易MC ›
        </a>
      </div>

      {/* Ranking Type Tabs */}
      <div className={`flex gap-1 mb-3 ${isDesktop ? 'flex-wrap' : 'overflow-x-auto scrollbar-hide pb-1'}`}>
        {RANKING_TABS.map((tab) => (
          <button
            key={tab.key}
            onClick={() => { setActiveTab(tab.key); setSubType(''); }}
            className={`
              flex-shrink-0 px-2.5 py-1 rounded-lg text-[11px] font-medium transition-all duration-200
              ${activeTab === tab.key
                ? 'bg-[rgba(200,155,92,0.15)] text-[#c89b5c]'
                : 'bg-[#080706] text-[#504a42] hover:text-[#8a8278] border border-[#1e1c18]'
              }
            `}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Sub-type Filter */}
      <div className="flex gap-1.5 mb-3 overflow-x-auto scrollbar-hide">
        {SUB_TYPES.map((st) => (
          <button
            key={st.key}
            onClick={() => setSubType(st.key)}
            className={`
              flex-shrink-0 px-2 py-0.5 rounded text-[10px] transition-all duration-200
              ${subType === st.key
                ? 'bg-[#23272f] text-[#e0dcd4]'
                : 'text-[#504a42] hover:text-[#8a8278]'
              }
            `}
          >
            {st.label}
          </button>
        ))}
      </div>

      {/* Content */}
      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center gap-2 py-1.5 animate-pulse">
              <div className="w-4 h-3 bg-[#23272f] rounded" />
              <div className="flex-1 h-3 bg-[#23272f] rounded" />
              <div className="w-8 h-3 bg-[#23272f] rounded" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="text-center py-6">
          {needAuth ? (
            <>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#504a42" strokeWidth="1.5" className="mx-auto mb-2">
                <rect x="3" y="11" width="18" height="11" rx="2" />
                <path d="M7 11V7a5 5 0 0110 0v4" />
              </svg>
              <p className="text-xs text-[#504a42] mb-1">排行榜数据需要网易MC开发者认证</p>
              <p className="text-[10px] text-[#38342e]">请配置 MC_API_COOKIE 环境变量</p>
            </>
          ) : (
            <>
              <p className="text-xs text-[#504a42] mb-2">{error}</p>
              <button
                onClick={fetchRanking}
                className="text-[11px] text-[#c89b5c] hover:opacity-80 transition-opacity"
              >
                重试
              </button>
            </>
          )}
        </div>
      ) : items.length === 0 ? (
        <div className="text-center py-6">
          <p className="text-xs text-[#504a42]">暂无数据</p>
        </div>
      ) : (
        <div className="space-y-0">
          {items.map((item, idx) => (
            <a
              key={item.item_id}
              href={`https://mc.163.com/dev/mod/${item.item_id}`}
              target="_blank"
              rel="noopener noreferrer"
              className={`
                flex items-center gap-2 py-1.5 group cursor-pointer
                hover:bg-[rgba(200,155,92,0.04)] rounded-md px-1 -mx-1
                transition-colors duration-150
                ${idx > 0 ? 'border-t border-[#1e1c18]' : ''}
              `}
            >
              {/* Rank */}
              <span className={`w-5 text-center text-[11px] flex-shrink-0 ${getRankStyle(item.rank)}`}>
                {item.rank}
              </span>

              {/* Name */}
              <span className="flex-1 min-w-0 text-xs text-[#e0dcd4] truncate group-hover:text-[#c89b5c] transition-colors">
                {item.item_name}
              </span>

              {/* Sub-type badge */}
              <SubTypeBadge subType={item.sub_type} />

              {/* Rank change */}
              <RankChangeIndicator change={item.rank_change} />
            </a>
          ))}
        </div>
      )}

      {/* Footer */}
      {items.length > 0 && (
        <div className="mt-3 pt-2 border-t border-[#1e1c18] text-center">
          <span className="text-[10px] text-[#38342e]">
            数据来源：网易我的世界 · 实时更新
          </span>
        </div>
      )}
    </div>
  );
}
