'use client';

import { useState, useEffect, useRef } from 'react';

interface VideoAccount {
  id: number;
  platform: string;
  platform_uid: string;
  platform_username?: string;
  platform_avatar?: string;
  platform_bio?: string;
  platform_fans_count?: number;
  platform_follow_count?: number;
  platform_like_count?: number;
  profileUrl?: string;
}

interface VideoAccountBadgesProps {
  userId: number;
  size?: 'small' | 'medium';
  className?: string;
}

// 平台配置
const PLATFORM_CONFIG: Record<string, { name: string; color: string; urlTemplate: string }> = {
  bilibili: { name: 'B站', color: '#FB7299', urlTemplate: 'https://space.bilibili.com/{uid}' },
  douyin: { name: '抖音', color: '#000000', urlTemplate: 'https://www.douyin.com/user/{uid}' },
  kuaishou: { name: '快手', color: '#FF4906', urlTemplate: 'https://www.kuaishou.com/profile/{uid}' },
  xiaohongshu: { name: '小红书', color: '#FF2442', urlTemplate: 'https://www.xiaohongshu.com/user/profile/{uid}' },
};

// 平台SVG图标组件
function PlatformIcon({ platform, size = 14 }: { platform: string; size?: number }) {
  const config = PLATFORM_CONFIG[platform];
  const color = config?.color || '#666';
  
  if (platform === 'bilibili') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
        <path d="M17.813 4.653h.854c1.51.054 2.769.578 3.773 1.574 1.004.995 1.524 2.249 1.56 3.76v7.36c-.036 1.51-.556 2.769-1.56 3.773s-2.262 1.524-3.773 1.56H5.333c-1.51-.036-2.769-.556-3.773-1.56S.036 18.858 0 17.347v-7.36c.036-1.511.556-2.765 1.56-3.76 1.004-.996 2.262-1.52 3.773-1.574h.774l-1.174-1.12a1.234 1.234 0 0 1-.373-.906c0-.356.124-.658.373-.907l.027-.027c.267-.249.573-.373.92-.373.347 0 .653.124.92.373L9.653 4.44c.071.071.134.142.187.213h4.267a.836.836 0 0 1 .16-.213l2.853-2.747c.267-.249.573-.373.92-.373.347 0 .662.151.929.4.267.249.391.551.391.907 0 .355-.124.657-.373.906L17.813 4.653zM5.333 7.24c-.746.018-1.373.276-1.88.773-.506.498-.769 1.13-.786 1.894v7.52c.017.764.28 1.395.786 1.893.507.498 1.134.756 1.88.773h13.334c.746-.017 1.373-.275 1.88-.773.506-.498.769-1.129.786-1.893v-7.52c-.017-.765-.28-1.396-.786-1.894-.507-.497-1.134-.755-1.88-.773H5.333zM8 11.107c.373 0 .684.124.933.373.25.249.383.569.4.96v1.173c-.017.391-.15.711-.4.96-.249.25-.56.374-.933.374s-.684-.125-.933-.374c-.25-.249-.383-.569-.4-.96V12.44c.017-.391.15-.711.4-.96.249-.249.56-.373.933-.373zm8 0c.373 0 .684.124.933.373.25.249.383.569.4.96v1.173c-.017.391-.15.711-.4.96-.249.25-.56.374-.933.374s-.684-.125-.933-.374c-.25-.249-.383-.569-.4-.96V12.44c.017-.391.15-.711.4-.96.249-.249.56-.373.933-.373z"/>
      </svg>
    );
  }
  if (platform === 'douyin') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
        <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.16-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/>
      </svg>
    );
  }
  if (platform === 'kuaishou') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
        <path d="M12.027 2C6.5 2 2 6.5 2 12.027 2 17.5 6.5 22 12.027 22 17.5 22 22 17.5 22 12.027 22 6.5 17.5 2 12.027 2zm3.47 12.862l-4.833 3.068c-.826.523-1.907-.09-1.907-1.073V8.143c0-.983 1.081-1.596 1.907-1.073l4.833 3.068v-.003l1.596 1.012c.69.44.69 1.456 0 1.896l-1.596 1.012v-.193z"/>
      </svg>
    );
  }
  if (platform === 'xiaohongshu') {
    return (
      <svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
        <path d="M12 2C6.477 2 2 6.477 2 12s4.477 10 10 10 10-4.477 10-10S17.523 2 12 2zm4.5 14.5h-2l-1-3h-3l-1 3h-2l3.5-10h2l3.5 10zm-4.5-5l-1-3-1 3h2z"/>
      </svg>
    );
  }
  return null;
}

// 缓存
const accountCache = new Map<number, { accounts: VideoAccount[]; timestamp: number }>();
const CACHE_TTL = 5 * 60 * 1000; // 5分钟缓存

/**
 * 短视频账号徽章组件 - 用于帖子卡片和帖子详情页
 */
export function VideoAccountBadges({ userId, size = 'small', className = '' }: VideoAccountBadgesProps) {
  const [accounts, setAccounts] = useState<VideoAccount[]>([]);
  const [loaded, setLoaded] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!userId) return;

    // 检查缓存
    const cached = accountCache.get(userId);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      setAccounts(cached.accounts);
      setLoaded(true);
      return;
    }

    // 取消之前的请求
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    abortControllerRef.current = new AbortController();

    fetch(`/api/user/video-accounts?userId=${userId}`, {
      signal: abortControllerRef.current.signal,
    })
      .then(res => res.json())
      .then(data => {
        if (data.success && data.accounts) {
          setAccounts(data.accounts);
          accountCache.set(userId, { accounts: data.accounts, timestamp: Date.now() });
        }
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          console.error('Failed to load video accounts:', err);
        }
      })
      .finally(() => setLoaded(true));

    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [userId]);

  if (!loaded || accounts.length === 0) return null;

  const isSmall = size === 'small';

  return (
    <div className={`flex items-center gap-1 flex-wrap ${className}`}>
      {accounts.map((account) => {
        const config = PLATFORM_CONFIG[account.platform];
        if (!config) return null;

        const profileUrl = account.profileUrl || config.urlTemplate.replace('{uid}', account.platform_uid);

        return (
          <a
            key={account.id}
            href={profileUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className={`
              inline-flex items-center gap-1 rounded-full transition-all duration-200
              hover:scale-105 hover:shadow-sm
              ${isSmall ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-1 text-xs'}
            `}
            style={{
              backgroundColor: config.color + '12',
              color: config.color,
              border: `1px solid ${config.color}25`,
            }}
            title={`${config.name}: ${account.platform_username || account.platform_uid}`}
          >
            <PlatformIcon platform={account.platform} size={isSmall ? 10 : 12} />
            <span className="font-medium">
              {account.platform_username || account.platform_uid}
            </span>
            {account.platform_fans_count !== undefined && account.platform_fans_count > 0 && !isSmall && (
              <span className="opacity-60">
                {account.platform_fans_count >= 10000
                  ? `${(account.platform_fans_count / 10000).toFixed(1)}万粉`
                  : `${account.platform_fans_count}粉`}
              </span>
            )}
          </a>
        );
      })}
    </div>
  );
}

/**
 * 短视频账号详情卡片 - 用于个人主页和帖子详情的作者信息区域
 */
export function VideoAccountCard({ userId, className = '' }: { userId: number; className?: string }) {
  const [accounts, setAccounts] = useState<VideoAccount[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!userId) return;

    const cached = accountCache.get(userId);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      setAccounts(cached.accounts);
      setLoaded(true);
      return;
    }

    // 取消之前的请求
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    abortControllerRef.current = new AbortController();

    fetch(`/api/user/video-accounts?userId=${userId}`, {
      signal: abortControllerRef.current.signal,
    })
      .then(res => res.json())
      .then(data => {
        if (data.success && data.accounts) {
          setAccounts(data.accounts);
          accountCache.set(userId, { accounts: data.accounts, timestamp: Date.now() });
        }
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          console.error('Failed to load video accounts:', err);
        }
      })
      .finally(() => setLoaded(true));

    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [userId]);

  if (!loaded || accounts.length === 0) return null;

  return (
    <div className={`lg-card rounded-xl overflow-hidden ${className}`}>
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-[#0f1117] transition-colors"
      >
        <div className="flex items-center gap-2">
          <svg width={16} height={16} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
            <polygon points="23 7 16 12 23 17 23 7"/>
            <rect x="1" y="5" width="15" height="14" rx="2" ry="2"/>
          </svg>
          <span className="text-sm font-medium text-[#e5e7eb]">短视频平台</span>
          <span className="text-xs text-[#6b7280]">({accounts.length})</span>
        </div>
        <svg
          width={14}
          height={14}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          className={`transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`}
        >
          <polyline points="6 9 12 15 18 9"/>
        </svg>
      </button>

      {expanded && (
        <div className="px-4 pb-3 space-y-2">
          {accounts.map((account) => {
            const config = PLATFORM_CONFIG[account.platform];
            if (!config) return null;

            const profileUrl = account.profileUrl || config.urlTemplate.replace('{uid}', account.platform_uid);

            return (
              <a
                key={account.id}
                href={profileUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={(e) => e.stopPropagation()}
                className="flex items-center gap-3 p-3 rounded-xl border border-[#23272f] hover:border-[#2d323c] hover:bg-[#0f1117] transition-all duration-200 group"
              >
                {/* 头像 */}
                {account.platform_avatar ? (
                  <img
                    src={account.platform_avatar}
                    alt=""
                    className="w-10 h-10 rounded-full object-cover ring-2 ring-white shadow-sm"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div
                    className="w-10 h-10 rounded-full flex items-center justify-center"
                    style={{ backgroundColor: config.color + '15' }}
                  >
                    <PlatformIcon platform={account.platform} size={20} />
                  </div>
                )}

                {/* 信息 */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-[#f9fafb] truncate">
                      {account.platform_username || account.platform_uid}
                    </span>
                    <span
                      className="text-[10px] px-1.5 py-0.5 rounded-full font-medium"
                      style={{ backgroundColor: config.color + '12', color: config.color }}
                    >
                      {config.name}
                    </span>
                  </div>
                  {account.platform_bio && (
                    <p className="text-xs text-[#9ca3af] truncate mt-0.5">{account.platform_bio}</p>
                  )}
                  {/* 数据统计 */}
                  {(account.platform_fans_count || account.platform_like_count) ? (
                    <div className="flex items-center gap-3 mt-1">
                      {account.platform_fans_count !== undefined && (
                        <span className="text-[10px] text-[#6b7280]">
                          {account.platform_fans_count >= 10000
                            ? `${(account.platform_fans_count / 10000).toFixed(1)}万`
                            : account.platform_fans_count} 粉丝
                        </span>
                      )}
                      {account.platform_like_count !== undefined && account.platform_like_count > 0 && (
                        <span className="text-[10px] text-[#6b7280]">
                          {account.platform_like_count >= 10000
                            ? `${(account.platform_like_count / 10000).toFixed(1)}万`
                            : account.platform_like_count} 获赞
                        </span>
                      )}
                    </div>
                  ) : null}
                </div>

                {/* 跳转箭头 */}
                <svg
                  width={16}
                  height={16}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  className="text-[#6b7280] group-hover:text-[#9ca3af] transition-colors flex-shrink-0"
                >
                  <polyline points="9 18 15 12 9 6"/>
                </svg>
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
}

/**
 * 清除缓存（用于数据更新后）
 */
export function clearVideoAccountCache(userId?: number) {
  if (userId) {
    accountCache.delete(userId);
  } else {
    accountCache.clear();
  }
}
