'use client';

import { useState, useEffect, useMemo } from 'react';
import { useZhongkaoTheme } from '@/hooks/use-zhongkao-theme';
import { useIsDesktop } from '@/hooks/use-device';

/**
 * 中考主题 — "破晓"
 * 每年 6 月 9 日 00:00 ~ 6 月 28 日 00:00 自动启用
 * 设计理念：黎明前天际线的沉静与温暖，蒲公英种子承载期许
 */

// 每日鼓励语（不鸡汤，不口号化）
const DAILY_QUOTES = [
  '你已经走了很远，剩下的路也在脚下。',
  '深呼吸，你比想象中更有力量。',
  '每一道题都是你与未来的对话。',
  '不必完美，只需真实地面对每一刻。',
  '星光不问赶路人，时光不负有心人。',
  '把紧张变成专注，把焦虑变成行动。',
  '你付出的每一分钟，都在悄悄生长。',
  '今天的你，正在书写明天的故事。',
  '保持节奏，你已经在最好的状态。',
  '所有的努力，都会在某个时刻开花。',
  '沉着冷静，你值得所有美好。',
  '每一步都算数，每一刻都值得。',
  '相信自己，你已经准备好了。',
  '愿你合上笔盖的那一刻，有战士收刀入鞘的骄傲。',
  '去发光吧，不必等候炬火。',
  '你的坚持，终将美好。',
  '把每一天都当作一次温柔的冲刺。',
  '前路浩浩荡荡，万事尽可期待。',
  '你比昨天的自己更强了。',
  '世界很大，而你正在变得更好。',
];

function getDailyQuote(): string {
  const today = new Date();
  const dayOfYear = Math.floor(
    (today.getTime() - new Date(today.getFullYear(), 0, 0).getTime()) / (1000 * 60 * 60 * 24)
  );
  return DAILY_QUOTES[dayOfYear % DAILY_QUOTES.length];
}

// ====== 确定性伪随机数生成器（避免 hydration mismatch） ======
function seededRandom(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

// ====== CSS 注入组件 ======
function ZhongkaoThemeCSS() {
  useEffect(() => {
    const styleId = 'zhongkao-theme-css';
    let style = document.getElementById(styleId) as HTMLStyleElement | null;
    if (!style) {
      style = document.createElement('style');
      style.id = styleId;
      document.head.appendChild(style);
    }

    style.textContent = `
      /* ====== 中考主题 "破晓" 全局样式 ====== */

      /* 页面暖色滤镜 */
      body.zhongkao-theme {
        position: relative;
      }
      body.zhongkao-theme::before {
        content: '';
        position: fixed;
        inset: 0;
        background: linear-gradient(
          180deg,
          rgba(30, 58, 95, 0.018) 0%,
          rgba(245, 158, 11, 0.025) 40%,
          rgba(251, 113, 133, 0.012) 100%
        );
        pointer-events: none;
        z-index: 0;
      }

      /* 移动端顶部破晓渐变条 */
      .zhongkao-dawn-bar {
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        height: 3px;
        background: linear-gradient(
          90deg,
          #1e3a5f 0%,
          #3b6fa0 25%,
          #6b9dc7 45%,
          #f59e0b 75%,
          #fb7185 100%
        );
        z-index: 9999;
        opacity: 0.95;
      }

      /* 蒲公英种子动画 */
      @keyframes zhongkao-float {
        0% {
          transform: translateY(0) translateX(0) rotate(0deg);
          opacity: 0;
        }
        8% {
          opacity: var(--seed-opacity, 0.2);
        }
        88% {
          opacity: var(--seed-opacity, 0.2);
        }
        100% {
          transform: translateY(-100vh) translateX(var(--drift-x, 30px)) rotate(var(--rotate-end, 180deg));
          opacity: 0;
        }
      }

      /* 星点闪烁 */
      @keyframes zhongkao-twinkle {
        0%, 100% { opacity: 0.08; transform: scale(0.8); }
        50% { opacity: 0.55; transform: scale(1.2); }
      }

      /* 倒计时数字翻转 */
      @keyframes zhongkao-flip {
        0% { transform: rotateX(0deg); }
        50% { transform: rotateX(-90deg); opacity: 0.4; }
        100% { transform: rotateX(0deg); opacity: 1; }
      }

      .zhongkao-flip-enter {
        animation: zhongkao-flip 0.4s ease-out;
      }

      /* 天际线缓慢移动 */
      @keyframes zhongkao-skyline-drift {
        0% { transform: translateX(0); }
        100% { transform: translateX(-50%); }
      }

      /* 脉冲光晕 */
      @keyframes zhongkao-pulse-glow {
        0%, 100% { opacity: 0.4; transform: scale(1); }
        50% { opacity: 0.8; transform: scale(1.3); }
      }

      /* Reduced motion */
      @media (prefers-reduced-motion: reduce) {
        .zhongkao-dandelion-seed,
        .zhongkao-star,
        .zhongkao-skyline-bg,
        .zhongkao-pulse {
          animation: none !important;
          opacity: 0.15 !important;
        }
      }
    `;

    return () => {
      const el = document.getElementById(styleId);
      if (el) el.remove();
    };
  }, []);

  return null;
}

// ====== 蒲公英种子组件 ======
function DandelionSeeds({ count = 6 }: { count?: number }) {
  const seeds = useMemo(() => {
    const rng = seededRandom(42);
    return Array.from({ length: count }, (_, i) => ({
      id: i,
      left: `${8 + rng() * 84}%`,
      delay: `${rng() * 18}s`,
      duration: `${20 + rng() * 14}s`,
      driftX: `${-50 + rng() * 100}px`,
      rotateEnd: `${60 + rng() * 300}deg`,
      opacity: 0.1 + rng() * 0.2,
      size: 14 + rng() * 10,
    }));
  }, [count]);

  return (
    <>
      {seeds.map((seed) => (
        <div
          key={seed.id}
          className="zhongkao-dandelion-seed"
          suppressHydrationWarning
          style={{
            position: 'fixed',
            bottom: '-30px',
            left: seed.left,
            width: `${seed.size}px`,
            height: `${seed.size}px`,
            pointerEvents: 'none',
            zIndex: 45,
            ['--drift-x' as string]: seed.driftX,
            ['--rotate-end' as string]: seed.rotateEnd,
            ['--seed-opacity' as string]: seed.opacity,
            animation: `zhongkao-float ${seed.duration} ${seed.delay} infinite linear`,
          }}
        >
          <svg
            width={seed.size}
            height={seed.size}
            viewBox="0 0 24 24"
            fill="none"
            style={{ filter: 'drop-shadow(0 0 1px rgba(245, 158, 11, 0.15))' }}
          >
            {/* 蒲公英种子 — 更精致的伞状结构 */}
            <circle cx="12" cy="18" r="1" fill="rgba(30, 58, 95, 0.25)" />
            <line x1="12" y1="17" x2="12" y2="8" stroke="rgba(30, 58, 95, 0.2)" strokeWidth="0.6" />
            {/* 伞状丝 */}
            <line x1="12" y1="8" x2="7" y2="3" stroke="rgba(30, 58, 95, 0.18)" strokeWidth="0.4" />
            <line x1="12" y1="8" x2="17" y2="3" stroke="rgba(30, 58, 95, 0.18)" strokeWidth="0.4" />
            <line x1="12" y1="8" x2="9" y2="2" stroke="rgba(30, 58, 95, 0.15)" strokeWidth="0.35" />
            <line x1="12" y1="8" x2="15" y2="2" stroke="rgba(30, 58, 95, 0.15)" strokeWidth="0.35" />
            <line x1="12" y1="8" x2="12" y2="1.5" stroke="rgba(30, 58, 95, 0.15)" strokeWidth="0.35" />
            <line x1="12" y1="8" x2="6" y2="5" stroke="rgba(30, 58, 95, 0.12)" strokeWidth="0.3" />
            <line x1="12" y1="8" x2="18" y2="5" stroke="rgba(30, 58, 95, 0.12)" strokeWidth="0.3" />
            {/* 末端小圆点 */}
            <circle cx="7" cy="3" r="0.6" fill="rgba(245, 158, 11, 0.2)" />
            <circle cx="17" cy="3" r="0.6" fill="rgba(245, 158, 11, 0.2)" />
            <circle cx="9" cy="2" r="0.5" fill="rgba(245, 158, 11, 0.15)" />
            <circle cx="15" cy="2" r="0.5" fill="rgba(245, 158, 11, 0.15)" />
            <circle cx="12" cy="1.5" r="0.5" fill="rgba(245, 158, 11, 0.15)" />
          </svg>
        </div>
      ))}
    </>
  );
}

// ====== 星点闪烁组件 ======
function TwinklingStars({ count = 5 }: { count?: number }) {
  const stars = useMemo(() => {
    const rng = seededRandom(123);
    return Array.from({ length: count }, (_, i) => ({
      id: i,
      top: `${3 + rng() * 25}%`,
      left: `${3 + rng() * 94}%`,
      size: 2 + rng() * 3,
      delay: `${rng() * 5}s`,
      duration: `${3 + rng() * 4}s`,
      hue: rng() > 0.5 ? 'amber' : 'blue',
    }));
  }, [count]);

  return (
    <>
      {stars.map((star) => (
        <div
          key={star.id}
          className="zhongkao-star"
          suppressHydrationWarning
          style={{
            position: 'fixed',
            top: star.top,
            left: star.left,
            width: `${star.size}px`,
            height: `${star.size}px`,
            borderRadius: '50%',
            background: star.hue === 'amber'
              ? 'radial-gradient(circle, rgba(245, 158, 11, 0.7) 0%, transparent 70%)'
              : 'radial-gradient(circle, rgba(59, 111, 160, 0.6) 0%, transparent 70%)',
            boxShadow: star.hue === 'amber'
              ? `0 0 ${star.size * 3}px rgba(245, 158, 11, 0.2)`
              : `0 0 ${star.size * 3}px rgba(59, 111, 160, 0.15)`,
            pointerEvents: 'none',
            zIndex: 45,
            animation: `zhongkao-twinkle ${star.duration} ${star.delay} infinite ease-in-out`,
          }}
        />
      ))}
    </>
  );
}

// ====== 移动端天际线 SVG ======
function MobileSkyline() {
  return (
    <div
      className="zhongkao-skyline-bg"
      style={{
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        height: '60px',
        pointerEvents: 'none',
        zIndex: 1,
        opacity: 0.06,
        overflow: 'hidden',
      }}
    >
      <svg
        width="200%"
        height="60"
        viewBox="0 0 1600 60"
        preserveAspectRatio="none"
        style={{
          animation: 'zhongkao-skyline-drift 120s linear infinite',
        }}
      >
        <defs>
          <linearGradient id="sky-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1e3a5f" />
            <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.3" />
          </linearGradient>
        </defs>
        {/* 城市轮廓 — 简约的几何建筑剪影 */}
        <path
          d="M0,60 L0,35 L40,35 L40,25 L55,25 L55,15 L65,15 L65,25 L80,25 L80,35 L120,35 L120,20 L135,20 L135,10 L145,10 L145,20 L160,20 L160,35 L200,35 L200,28 L220,28 L220,18 L230,18 L230,12 L238,12 L238,18 L250,18 L250,28 L280,28 L280,35 L320,35 L320,22 L340,22 L340,8 L355,8 L355,22 L370,22 L370,35 L400,35 L400,28 L420,28 L420,15 L435,15 L435,5 L445,5 L445,15 L460,15 L460,28 L500,28 L500,35 L540,35 L540,25 L560,25 L560,18 L572,18 L572,25 L590,25 L590,35 L620,35 L620,20 L640,20 L640,10 L655,10 L655,20 L670,20 L670,35 L700,35 L700,30 L720,30 L720,15 L735,15 L735,8 L745,8 L745,15 L760,15 L760,30 L800,30 Z"
          fill="url(#sky-grad)"
        />
        {/* 重复一遍以支持无缝滚动 */}
        <path
          d="M800,60 L800,35 L840,35 L840,25 L855,25 L855,15 L865,15 L865,25 L880,25 L880,35 L920,35 L920,20 L935,20 L935,10 L945,10 L945,20 L960,20 L960,35 L1000,35 L1000,28 L1020,28 L1020,18 L1030,18 L1030,12 L1038,12 L1038,18 L1050,18 L1050,28 L1080,28 L1080,35 L1120,35 L1120,22 L1140,22 L1140,8 L1155,8 L1155,22 L1170,22 L1170,35 L1200,35 L1200,28 L1220,28 L1220,15 L1235,15 L1235,5 L1245,5 L1245,15 L1260,15 L1260,28 L1300,28 L1300,35 L1340,35 L1340,25 L1360,25 L1360,18 L1372,18 L1372,25 L1390,25 L1390,35 L1420,35 L1420,20 L1440,20 L1440,10 L1455,10 L1455,20 L1470,20 L1470,35 L1500,35 L1500,30 L1520,30 L1520,15 L1535,15 L1535,8 L1545,8 L1545,15 L1560,15 L1560,30 L1600,30 Z"
          fill="url(#sky-grad)"
        />
        {/* 少数窗户灯光 */}
        {[
          [50, 28], [135, 16], [230, 14], [340, 12], [435, 8], [560, 20], [640, 14], [735, 10],
          [850, 28], [935, 16], [1030, 14], [1140, 12], [1235, 8], [1360, 20], [1440, 14], [1535, 10],
        ].map(([x, y], i) => (
          <rect key={i} x={x} y={y} width="2" height="2" fill="rgba(245, 158, 11, 0.5)" />
        ))}
      </svg>
    </div>
  );
}

// ====== 倒计时单位组件 ======
function CountdownUnit({ value, label, flipKey }: { value: number; label: string; flipKey?: number }) {
  return (
    <div className="flex flex-col items-center">
      <span
        key={flipKey}
        className={`text-xl font-bold tabular-nums ${flipKey ? 'zhongkao-flip-enter' : ''}`}
        style={{ color: '#1e3a5f', perspective: '100px' }}
      >
        {String(value).padStart(2, '0')}
      </span>
      <span className="text-[10px] text-[#6b7280] mt-0.5">{label}</span>
    </div>
  );
}

// ====== 移动端倒计时卡片（供首页内嵌使用） ======
function CountdownCardMobile({
  days,
  hours,
  minutes,
  isInProgress,
  isPost,
}: {
  days: number;
  hours: number;
  minutes: number;
  isInProgress: boolean;
  isPost: boolean;
}) {
  const quote = useMemo(getDailyQuote, []);

  // 计算进度百分比（假设6/1~6/17为备考期，共17天）
  const progressPercent = useMemo(() => {
    if (isPost || isInProgress) return 100;
    const now = new Date();
    const year = now.getFullYear();
    const startDate = new Date(year, 5, 1); // 6/1
    const examDate = new Date(year, 5, 15); // 6/15
    const total = examDate.getTime() - startDate.getTime();
    const elapsed = now.getTime() - startDate.getTime();
    if (elapsed <= 0) return 0;
    return Math.min(100, Math.round((elapsed / total) * 100));
  }, [isPost, isInProgress]);

  return (
    <div
      className="mx-4 mt-3 rounded-xl overflow-hidden"
      style={{
        background: 'linear-gradient(135deg, rgba(30, 58, 95, 0.04) 0%, rgba(245, 158, 11, 0.05) 100%)',
        border: '1px solid rgba(30, 58, 95, 0.06)',
      }}
    >
      {/* 顶部破晓色条 */}
      <div
        style={{
          height: '2px',
          background: 'linear-gradient(90deg, #1e3a5f, #3b6fa0, #6b9dc7, #f59e0b, #fb7185)',
          opacity: 0.7,
        }}
      />

      <div className="p-4">
        {isPost ? (
          <div className="flex items-center gap-2.5">
            <div
              className="w-7 h-7 rounded-full flex items-center justify-center"
              style={{ background: 'rgba(59, 111, 160, 0.08)' }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#3b6fa0" strokeWidth="2" strokeLinecap="round">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
            </div>
            <div>
              <p className="text-sm font-medium text-[#e5e7eb]">中考已结束</p>
              <p className="text-xs text-[#6b7280] mt-0.5">愿你收获满满，前程似锦</p>
            </div>
          </div>
        ) : isInProgress ? (
          <div className="flex items-center gap-2.5">
            <div
              className="w-7 h-7 rounded-full flex items-center justify-center zhongkao-pulse"
              style={{ background: 'rgba(245, 158, 11, 0.1)', animation: 'zhongkao-pulse-glow 2s infinite ease-in-out' }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            </div>
            <div>
              <p className="text-sm font-medium text-[#e5e7eb]">中考进行中</p>
              <p className="text-xs text-[#6b7280] mt-0.5">沉着应战，你一定行</p>
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div
                  className="w-6 h-6 rounded-full flex items-center justify-center"
                  style={{ background: 'rgba(30, 58, 95, 0.06)' }}
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#1e3a5f" strokeWidth="1.5" strokeLinecap="round">
                    <path d="M12 2L2 7l10 5 10-5-10-5z" />
                    <path d="M2 17l10 5 10-5" />
                    <path d="M2 12l10 5 10-5" />
                  </svg>
                </div>
                <span className="text-xs font-medium text-[#9ca3af]">距离中考</span>
              </div>
              <span className="text-[11px] text-[#6b7280] italic max-w-[180px] truncate">{quote}</span>
            </div>
            <div className="flex items-center gap-3 mt-3">
              <CountdownUnit value={days} label="天" />
              <span className="text-[#6b7280] text-lg font-light">:</span>
              <CountdownUnit value={hours} label="时" />
              <span className="text-[#6b7280] text-lg font-light">:</span>
              <CountdownUnit value={minutes} label="分" flipKey={minutes} />
            </div>
            {/* 进度条 */}
            <div className="mt-3 flex items-center gap-2">
              <div className="flex-1 h-1 rounded-full bg-[#23272f] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-1000"
                  style={{
                    width: `${progressPercent}%`,
                    background: 'linear-gradient(90deg, #1e3a5f, #3b6fa0, #f59e0b)',
                  }}
                />
              </div>
              <span className="text-[10px] text-[#6b7280] tabular-nums">{progressPercent}%</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ====== 桌面端侧边栏顶部渐变（作为 React 组件导出，由 Sidebar 自己渲染） ======
export function ZhongkaoSidebarGlow() {
  return (
    <div
      style={{
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        height: '80px',
        background: 'linear-gradient(180deg, rgba(30, 58, 95, 0.1) 0%, rgba(59, 111, 160, 0.04) 50%, transparent 100%)',
        pointerEvents: 'none',
        borderRadius: '0 0 16px 16px',
        overflow: 'hidden',
      }}
    >
      {/* 微光星 */}
      <div
        className="zhongkao-star"
        style={{
          position: 'absolute',
          top: '20px',
          right: '18px',
          width: '6px',
          height: '6px',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(245, 158, 11, 0.9) 0%, transparent 70%)',
          boxShadow: '0 0 10px rgba(245, 158, 11, 0.35)',
          animation: 'zhongkao-twinkle 4s 0.5s infinite ease-in-out',
        }}
      />
      <div
        className="zhongkao-star"
        style={{
          position: 'absolute',
          top: '32px',
          right: '40px',
          width: '4px',
          height: '4px',
          borderRadius: '50%',
          background: 'radial-gradient(circle, rgba(59, 111, 160, 0.7) 0%, transparent 70%)',
          boxShadow: '0 0 8px rgba(59, 111, 160, 0.2)',
          animation: 'zhongkao-twinkle 5s 1.5s infinite ease-in-out',
        }}
      />
    </div>
  );
}

// ====== 桌面端顶栏光晕（由 ResponsiveLayout 渲染） ======
export function ZhongkaoHeaderGlow() {
  return (
    <div
      style={{
        position: 'absolute',
        top: 0,
        right: 0,
        width: '240px',
        height: '100%',
        background: 'radial-gradient(ellipse at right center, rgba(245, 158, 11, 0.06) 0%, transparent 70%)',
        pointerEvents: 'none',
      }}
    />
  );
}

// ====== 桌面端右侧面板每日一言（由 DesktopRightPanel 渲染） ======
export function ZhongkaoDesktopQuote({
  days,
  isInProgress,
  isPost,
}: {
  days: number;
  isInProgress: boolean;
  isPost: boolean;
}) {
  const quote = useMemo(getDailyQuote, []);

  let statusText = '';
  if (isPost) {
    statusText = '中考已结束，愿你收获满满';
  } else if (isInProgress) {
    statusText = '中考进行中，沉着应战';
  } else {
    statusText = `距离中考还有 ${days} 天`;
  }

  return (
    <div
      className="rounded-xl overflow-hidden"
      style={{
        background: 'linear-gradient(135deg, rgba(30, 58, 95, 0.025) 0%, rgba(245, 158, 11, 0.035) 100%)',
        border: '1px solid rgba(30, 58, 95, 0.05)',
      }}
    >
      <div
        style={{
          height: '2px',
          background: 'linear-gradient(90deg, #1e3a5f, #3b6fa0, #f59e0b, #fb7185)',
          opacity: 0.5,
        }}
      />
      <div className="p-3.5">
        <div className="flex items-center gap-2 mb-2">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#1e3a5f" strokeWidth="1.5" strokeLinecap="round">
            <path d="M12 2L2 7l10 5 10-5-10-5z" />
            <path d="M2 17l10 5 10-5" />
            <path d="M2 12l10 5 10-5" />
          </svg>
          <span className="text-xs font-medium text-[#9ca3af]">{statusText}</span>
        </div>
        <p className="text-[13px] text-[#9ca3af] leading-relaxed italic pl-3">
          &ldquo;{quote}&rdquo;
        </p>
      </div>
    </div>
  );
}

// ====== 桌面端首页倒计时卡片（由 DesktopHome 渲染） ======
export function ZhongkaoDesktopCountdown({
  days,
  hours,
  minutes,
  isInProgress,
  isPost,
}: {
  days: number;
  hours: number;
  minutes: number;
  isInProgress: boolean;
  isPost: boolean;
}) {
  const quote = useMemo(getDailyQuote, []);

  const progressPercent = useMemo(() => {
    if (isPost || isInProgress) return 100;
    const now = new Date();
    const year = now.getFullYear();
    const startDate = new Date(year, 5, 1);
    const examDate = new Date(year, 5, 15);
    const total = examDate.getTime() - startDate.getTime();
    const elapsed = now.getTime() - startDate.getTime();
    if (elapsed <= 0) return 0;
    return Math.min(100, Math.round((elapsed / total) * 100));
  }, [isPost, isInProgress]);

  return (
    <div
      className="mb-5 rounded-xl overflow-hidden"
      style={{
        background: 'linear-gradient(135deg, rgba(30, 58, 95, 0.03) 0%, rgba(245, 158, 11, 0.04) 100%)',
        border: '1px solid rgba(30, 58, 95, 0.06)',
      }}
    >
      {/* 顶部色条 */}
      <div
        style={{
          height: '2px',
          background: 'linear-gradient(90deg, #1e3a5f, #3b6fa0, #6b9dc7, #f59e0b, #fb7185)',
          opacity: 0.6,
        }}
      />

      <div className="p-5">
        {isPost ? (
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full flex items-center justify-center" style={{ background: 'rgba(59, 111, 160, 0.08)' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#3b6fa0" strokeWidth="2" strokeLinecap="round">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
            </div>
            <div>
              <p className="text-sm font-medium text-[#e5e7eb]">中考已结束</p>
              <p className="text-xs text-[#6b7280] mt-0.5">愿你收获满满，前程似锦</p>
            </div>
          </div>
        ) : isInProgress ? (
          <div className="flex items-center gap-3">
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center"
              style={{ background: 'rgba(245, 158, 11, 0.1)', animation: 'zhongkao-pulse-glow 2s infinite ease-in-out' }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            </div>
            <div>
              <p className="text-sm font-medium text-[#e5e7eb]">中考进行中</p>
              <p className="text-xs text-[#6b7280] mt-0.5">沉着应战，你一定行</p>
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-full flex items-center justify-center" style={{ background: 'rgba(30, 58, 95, 0.06)' }}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#1e3a5f" strokeWidth="1.5" strokeLinecap="round">
                    <path d="M12 2L2 7l10 5 10-5-10-5z" />
                    <path d="M2 17l10 5 10-5" />
                    <path d="M2 12l10 5 10-5" />
                  </svg>
                </div>
                <span className="text-sm font-medium text-[#9ca3af]">距离中考</span>
              </div>
              <span className="text-xs text-[#6b7280] italic max-w-[280px] truncate">&ldquo;{quote}&rdquo;</span>
            </div>
            <div className="flex items-center gap-4 mt-3">
              <div className="flex flex-col items-center">
                <span className="text-[28px] font-bold tabular-nums" style={{ color: '#1e3a5f' }}>
                  {String(days).padStart(2, '0')}
                </span>
                <span className="text-[11px] text-[#6b7280] mt-1">天</span>
              </div>
              <span className="text-xl text-[#6b7280] font-light">:</span>
              <div className="flex flex-col items-center">
                <span className="text-[28px] font-bold tabular-nums" style={{ color: '#3b6fa0' }}>
                  {String(hours).padStart(2, '0')}
                </span>
                <span className="text-[11px] text-[#6b7280] mt-1">时</span>
              </div>
              <span className="text-xl text-[#6b7280] font-light">:</span>
              <div className="flex flex-col items-center">
                <span className="text-[28px] font-bold tabular-nums" style={{ color: '#d97706' }}>
                  {String(minutes).padStart(2, '0')}
                </span>
                <span className="text-[11px] text-[#6b7280] mt-1">分</span>
              </div>
            </div>
            {/* 进度条 */}
            <div className="mt-3 flex items-center gap-2">
              <div className="flex-1 h-1 rounded-full bg-[#23272f] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-1000"
                  style={{
                    width: `${progressPercent}%`,
                    background: 'linear-gradient(90deg, #1e3a5f, #3b6fa0, #f59e0b)',
                  }}
                />
              </div>
              <span className="text-[10px] text-[#6b7280] tabular-nums">{progressPercent}%</span>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ====== 底部导航微光线（由 BottomNavigation 渲染） ======
export function ZhongkaoBottomNavGlow() {
  return (
    <div
      style={{
        position: 'absolute',
        top: '-1px',
        left: '10%',
        right: '10%',
        height: '1px',
        background: 'linear-gradient(90deg, transparent 0%, rgba(245, 158, 11, 0.35) 30%, rgba(59, 111, 160, 0.25) 70%, transparent 100%)',
        pointerEvents: 'none',
      }}
    />
  );
}

// ====== 移动端倒计时卡片 — 供首页直接渲染 ======
export function ZhongkaoMobileCountdownCard() {
  const theme = useZhongkaoTheme();
  if (!theme.isActive) return null;
  return (
    <CountdownCardMobile
      days={theme.daysUntilExam}
      hours={theme.hoursUntilExam}
      minutes={theme.minutesUntilExam}
      isInProgress={theme.isExamInProgress}
      isPost={theme.isPostExam}
    />
  );
}

// ====== 主组件 — 只负责全局装饰（CSS + 动画元素 + body class） ======
export default function ZhongkaoTheme() {
  const theme = useZhongkaoTheme();
  const isDesktop = useIsDesktop();

  // 添加/移除 body class
  useEffect(() => {
    if (theme.isActive) {
      document.body.classList.add('zhongkao-theme');
    } else {
      document.body.classList.remove('zhongkao-theme');
    }

    return () => {
      document.body.classList.remove('zhongkao-theme');
    };
  }, [theme.isActive]);

  if (!theme.isActive) {
    return null;
  }

  return (
    <>
      {/* 全局 CSS */}
      <ZhongkaoThemeCSS />

      {/* 移动端顶部破晓渐变条 */}
      {!isDesktop && <div className="zhongkao-dawn-bar" />}

      {/* 蒲公英种子（移动端 6 颗，桌面端 4 颗更克制） */}
      <DandelionSeeds count={isDesktop ? 4 : 6} />

      {/* 星点闪烁（移动端 5 颗，桌面端 4 颗） */}
      <TwinklingStars count={isDesktop ? 4 : 5} />

      {/* 移动端天际线 */}
      {!isDesktop && <MobileSkyline />}

      {/* 移动端底部渐变光晕 */}
      {!isDesktop && (
        <div
          style={{
            position: 'fixed',
            bottom: 0,
            left: 0,
            right: 0,
            height: '80px',
            background: 'linear-gradient(0deg, rgba(245, 158, 11, 0.04) 0%, transparent 100%)',
            pointerEvents: 'none',
            zIndex: 1,
          }}
        />
      )}
    </>
  );
}
