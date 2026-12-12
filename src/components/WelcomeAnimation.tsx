'use client';

import { useState, useEffect, useCallback } from 'react';

// iOS风格的苹果Logo SVG
function AppleLogo({ size = 60, className = '' }: { size?: number; className?: string }) {
  return (
    <svg 
      width={size} 
      height={size} 
      viewBox="0 0 170 170" 
      fill="currentColor" 
      className={className}
    >
      <path d="M150.37 130.25c-2.45 5.66-5.35 10.87-8.71 15.66-4.58 6.53-8.33 11.05-11.22 13.56-4.48 4.12-9.28 6.23-14.42 6.35-3.69 0-8.14-1.05-13.32-3.18-5.197-2.12-9.973-3.17-14.34-3.17-4.58 0-9.492 1.05-14.746 3.17-5.262 2.13-9.501 3.24-12.742 3.35-4.929.21-9.842-1.96-14.746-6.52-3.13-2.73-7.045-7.41-11.735-14.04-5.032-7.08-9.169-15.29-12.41-24.65-3.471-10.11-5.211-19.9-5.211-29.378 0-10.857 2.346-20.221 7.045-28.068 3.693-6.303 8.606-11.275 14.755-14.925s12.793-5.51 19.948-5.629c3.915 0 9.049 1.211 15.429 3.591 6.362 2.388 10.447 3.599 12.238 3.599 1.339 0 5.877-1.416 13.57-4.239 7.275-2.618 13.415-3.702 18.445-3.275 13.63 1.1 23.87 6.473 30.68 16.153-12.19 7.386-18.22 17.731-18.1 31.002.11 10.337 3.86 18.939 11.23 25.769 3.34 3.17 7.07 5.62 11.22 7.36-.9 2.61-1.85 5.11-2.85 7.51zM119.11 7.24c0 8.102-2.96 15.667-8.86 22.669-7.12 8.324-15.732 13.134-25.071 12.375-.119-.972-.188-1.995-.188-3.07 0-7.778 3.386-16.102 9.399-22.908 3.002-3.446 6.82-6.311 11.45-8.597 4.62-2.252 8.99-3.497 13.1-3.71.12 1.083.17 2.166.17 3.24z"/>
    </svg>
  );
}

// 火焰Logo SVG
function FlameLogo({ size = 80, className = '' }: { size?: number; className?: string }) {
  return (
    <svg 
      width={size} 
      height={size} 
      viewBox="0 0 100 100" 
      className={className}
    >
      <defs>
        <linearGradient id="flameGradient" x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stopColor="#FF6B35"/>
          <stop offset="50%" stopColor="#FF8E53"/>
          <stop offset="100%" stopColor="#FFB347"/>
        </linearGradient>
        <filter id="glow">
          <feGaussianBlur stdDeviation="2" result="coloredBlur"/>
          <feMerge>
            <feMergeNode in="coloredBlur"/>
            <feMergeNode in="SourceGraphic"/>
          </feMerge>
        </filter>
      </defs>
      <path 
        d="M50 5 C30 25, 15 45, 20 65 C23 78, 35 95, 50 95 C65 95, 77 78, 80 65 C85 45, 70 25, 50 5 M50 25 C40 40, 35 55, 40 70 C42 78, 50 85, 50 85 C50 85, 58 78, 60 70 C65 55, 60 40, 50 25"
        fill="url(#flameGradient)"
        filter="url(#glow)"
      />
      <ellipse cx="50" cy="60" rx="12" ry="15" fill="#FFB347" opacity="0.6"/>
    </svg>
  );
}

// 星星SVG
function StarIcon({ size = 24, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
    </svg>
  );
}

// 视频SVG
function VideoIcon({ size = 24, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <polygon points="23 7 16 12 23 17 23 7"/>
      <rect x="1" y="5" width="15" height="14" rx="2" ry="2"/>
    </svg>
  );
}

// 音乐SVG
function MusicIcon({ size = 24, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <path d="M9 18V5l12-2v13"/>
      <circle cx="6" cy="18" r="3"/>
      <circle cx="18" cy="16" r="3"/>
    </svg>
  );
}

// 投票SVG
function VoteIcon({ size = 24, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <path d="M18 20V10"/>
      <path d="M12 20V4"/>
      <path d="M6 20v-6"/>
    </svg>
  );
}

// 位置SVG
function LocationIcon({ size = 24, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/>
      <circle cx="12" cy="10" r="3"/>
    </svg>
  );
}

// AI SVG
function AIIcon({ size = 24, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className={className}>
      <path d="M12 2a2 2 0 0 1 2 2c0 .74-.4 1.39-1 1.73V7h1a7 7 0 0 1 7 7h1a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-1v1a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1H2a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1h1a7 7 0 0 1 7-7h1V5.73c-.6-.34-1-.99-1-1.73a2 2 0 0 1 2-2z"/>
      <circle cx="8" cy="14" r="1"/>
      <circle cx="16" cy="14" r="1"/>
    </svg>
  );
}

// 检查是否需要显示动画
export function shouldShowWelcome(): boolean {
  if (typeof window === 'undefined') return false;
  const version = '3.0.0';
  const storedVersion = localStorage.getItem('welcome_version');
  return storedVersion !== version;
}

// 标记动画已显示
function markWelcomeShown(): void {
  const version = '3.0.0';
  localStorage.setItem('welcome_version', version);
}

// 检查splash是否已禁用
function isSplashDisabled(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const userSettingsStr = localStorage.getItem('user_settings');
    if (userSettingsStr) {
      const userSettings = JSON.parse(userSettingsStr);
      return !userSettings.splashEnabled || userSettings.splashType === 'none';
    }
    return false;
  } catch {
    return false;
  }
}

// 第一阶段：iOS风格的Hello动画
function HelloAnimation({ onComplete }: { onComplete: () => void }) {
  const [phase, setPhase] = useState(0);
  
  useEffect(() => {
    const timers = [
      setTimeout(() => setPhase(1), 100),    // Logo出现
      setTimeout(() => setPhase(2), 600),    // Hello出现
      setTimeout(() => setPhase(3), 2000),   // 淡出
      setTimeout(() => onComplete(), 2800), // 完成
    ];
    return () => timers.forEach(clearTimeout);
  }, [onComplete]);

  return (
    <div 
      className="fixed inset-0 z-[200] flex flex-col items-center justify-center"
      style={{ 
        background: '#FFFFFF',
        opacity: phase >= 3 ? 0 : 1,
        transition: 'opacity 0.8s ease-out',
      }}
    >
      {/* Apple Logo */}
      <div 
        className="text-[#f9fafb]"
        style={{
          opacity: phase >= 1 ? 1 : 0,
          transform: phase >= 1 ? 'scale(1)' : 'scale(0.5)',
          transition: 'all 0.6s cubic-bezier(0.34, 1.56, 0.64, 1)',
        }}
      >
        <AppleLogo size={80} />
      </div>
      
      {/* Hello Text */}
      <div 
        className="mt-8"
        style={{
          opacity: phase >= 2 ? 1 : 0,
          transform: phase >= 2 ? 'translateY(0)' : 'translateY(20px)',
          transition: 'all 0.8s cubic-bezier(0.34, 1.56, 0.64, 1)',
        }}
      >
        <span 
          className="text-[#f9fafb] font-medium"
          style={{ 
            fontSize: '48px',
            letterSpacing: '-1px',
            fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", Roboto, sans-serif',
          }}
        >
          Hello!
        </span>
      </div>
    </div>
  );
}

// 第二阶段：OriginOS风格的欢迎动画
function WelcomeAnimation({ onComplete }: { onComplete: () => void }) {
  const [phase, setPhase] = useState(0);
  
  useEffect(() => {
    const timers = [
      setTimeout(() => setPhase(1), 100),    // 背景渐变
      setTimeout(() => setPhase(2), 400),    // 火焰Logo出现
      setTimeout(() => setPhase(3), 800),    // 文字第一行
      setTimeout(() => setPhase(4), 1200),   // 文字第二行
      setTimeout(() => setPhase(5), 3000),   // 淡出
      setTimeout(() => onComplete(), 3800),  // 完成
    ];
    return () => timers.forEach(clearTimeout);
  }, [onComplete]);

  return (
    <div 
      className="fixed inset-0 z-[200] flex flex-col items-center justify-center overflow-hidden"
      style={{ 
        background: phase >= 1 
          ? 'linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f0f23 100%)'
          : '#FFFFFF',
        opacity: phase >= 5 ? 0 : 1,
        transition: 'background 0.6s ease, opacity 0.8s ease-out',
      }}
    >
      {/* 背景装饰粒子 */}
      <div className="absolute inset-0 overflow-hidden">
        {[...Array(20)].map((_, i) => (
          <div
            key={i}
            className="absolute rounded-full"
            style={{
              width: Math.random() * 4 + 2,
              height: Math.random() * 4 + 2,
              background: `rgba(255, ${Math.floor(Math.random() * 100 + 107)}, ${Math.floor(Math.random() * 100 + 53)}, ${Math.random() * 0.3 + 0.1})`,
              left: `${Math.random() * 100}%`,
              top: `${Math.random() * 100}%`,
              animation: `float ${Math.random() * 3 + 2}s ease-in-out infinite`,
              animationDelay: `${Math.random() * 2}s`,
            }}
          />
        ))}
      </div>

      {/* 火焰Logo */}
      <div 
        style={{
          opacity: phase >= 2 ? 1 : 0,
          transform: phase >= 2 ? 'scale(1) rotate(0deg)' : 'scale(0.3) rotate(-180deg)',
          transition: 'all 1s cubic-bezier(0.34, 1.56, 0.64, 1)',
          filter: 'drop-shadow(0 0 30px rgba(255, 107, 53, 0.5))',
        }}
      >
        <FlameLogo size={120} />
      </div>
      
      {/* 欢迎文字 */}
      <div className="mt-10 text-center">
        <div 
          className="overflow-hidden"
          style={{
            opacity: phase >= 3 ? 1 : 0,
            transform: phase >= 3 ? 'translateY(0)' : 'translateY(30px)',
            transition: 'all 0.8s cubic-bezier(0.34, 1.56, 0.64, 1)',
          }}
        >
          <span 
            className="text-white/80 font-light tracking-wider"
            style={{ fontSize: '18px' }}
          >
            欢迎您来到
          </span>
        </div>
        
        <div 
          className="mt-2 overflow-hidden"
          style={{
            opacity: phase >= 4 ? 1 : 0,
            transform: phase >= 4 ? 'translateY(0)' : 'translateY(30px)',
            transition: 'all 0.8s cubic-bezier(0.34, 1.56, 0.64, 1)',
          }}
        >
          <span 
            className="font-bold bg-gradient-to-r from-orange-400 via-rose-400 to-amber-400 bg-clip-text text-transparent"
            style={{ fontSize: '36px', letterSpacing: '2px' }}
          >
            烬火社区OL
          </span>
        </div>
      </div>

      <style jsx>{`
        @keyframes float {
          0%, 100% { transform: translateY(0) scale(1); }
          50% { transform: translateY(-20px) scale(1.1); }
        }
      `}</style>
    </div>
  );
}

// 第三阶段：新功能介绍
function FeaturesAnimation({ onComplete }: { onComplete: () => void }) {
  const [phase, setPhase] = useState(0);
  
  const features = [
    { icon: <VideoIcon size={28} />, title: '视频发布', desc: '支持上传和分享精彩视频', color: '#FF6B6B' },
    { icon: <MusicIcon size={28} />, title: '音乐播放', desc: '全新音乐播放器，沉浸体验', color: '#4ECDC4' },
    { icon: <VoteIcon size={28} />, title: '投票互动', desc: '发起投票，收集社区意见', color: '#A855F7' },
    { icon: <LocationIcon size={28} />, title: '位置分享', desc: '标记位置，发现附近精彩', color: '#3B82F6' },
    { icon: <AIIcon size={28} />, title: 'AI助手', desc: '智能总结，高效阅读', color: '#10B981' },
  ];

  useEffect(() => {
    const timers = [
      setTimeout(() => setPhase(1), 100),    // 标题出现
      setTimeout(() => setPhase(2), 500),    // 功能卡片逐个出现
      setTimeout(() => setPhase(3), 4500),   // 淡出
      setTimeout(() => onComplete(), 5200),  // 完成
    ];
    return () => timers.forEach(clearTimeout);
  }, [onComplete]);

  return (
    <div 
      className="fixed inset-0 z-[200] flex flex-col items-center justify-center overflow-hidden"
      style={{ 
        background: 'linear-gradient(180deg, #0f0f23 0%, #1a1a2e 100%)',
        opacity: phase >= 3 ? 0 : 1,
        transition: 'opacity 0.7s ease-out',
      }}
    >
      {/* 版本号标签 */}
      <div 
        className="absolute top-16"
        style={{
          opacity: phase >= 1 ? 1 : 0,
          transform: phase >= 1 ? 'translateY(0)' : 'translateY(-20px)',
          transition: 'all 0.6s cubic-bezier(0.34, 1.56, 0.64, 1)',
        }}
      >
        <div 
          className="px-4 py-1.5 rounded-full"
          style={{ 
            background: 'linear-gradient(135deg, rgba(255,107,53,0.2) 0%, rgba(255,142,83,0.1) 100%)',
            border: '1px solid rgba(255,107,53,0.3)',
          }}
        >
          <span className="text-orange-400 text-sm font-medium">Version 3.0</span>
        </div>
      </div>

      {/* 标题 */}
      <div 
        className="text-center mb-8"
        style={{
          opacity: phase >= 1 ? 1 : 0,
          transform: phase >= 1 ? 'translateY(0)' : 'translateY(20px)',
          transition: 'all 0.6s cubic-bezier(0.34, 1.56, 0.64, 1)',
        }}
      >
        <h2 className="text-white text-2xl font-bold mb-2">新版本功能</h2>
        <p className="text-white/50 text-sm">探索更多精彩功能</p>
      </div>

      {/* 功能卡片 */}
      <div className="flex flex-wrap justify-center gap-3 px-6 max-w-md">
        {features.map((feature, index) => (
          <div
            key={index}
            className="flex items-center gap-3 px-4 py-3 rounded-2xl"
            style={{
              background: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.1)',
              opacity: phase >= 2 ? 1 : 0,
              transform: phase >= 2 ? 'translateY(0) scale(1)' : 'translateY(30px) scale(0.9)',
              transition: `all 0.5s cubic-bezier(0.34, 1.56, 0.64, 1) ${index * 0.1}s`,
              minWidth: '140px',
            }}
          >
            <div 
              className="p-2 rounded-xl"
              style={{ background: `${feature.color}20` }}
            >
              <div style={{ color: feature.color }}>{feature.icon}</div>
            </div>
            <div>
              <div className="text-white text-sm font-medium">{feature.title}</div>
              <div className="text-white/40 text-xs mt-0.5">{feature.desc}</div>
            </div>
          </div>
        ))}
      </div>

      {/* 底部装饰 */}
      <div 
        className="absolute bottom-20"
        style={{
          opacity: phase >= 2 ? 1 : 0,
          transition: 'opacity 0.6s ease 0.5s',
        }}
      >
        <div className="flex items-center gap-1.5">
          {[0, 1, 2].map(i => (
            <div
              key={i}
              className="rounded-full"
              style={{
                width: i === 2 ? 24 : 6,
                height: 6,
                background: i === 2 ? '#FF6B35' : 'rgba(255,255,255,0.3)',
                animation: i === 2 ? 'pulse 1.5s ease-in-out infinite' : 'none',
              }}
            />
          ))}
        </div>
      </div>

      <style jsx>{`
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.5; }
        }
      `}</style>
    </div>
  );
}

// 主组件
export default function WelcomeScreen() {
  const [stage, setStage] = useState<'waiting' | 'hello' | 'welcome' | 'features' | 'hidden'>('waiting');
  const [visible, setVisible] = useState(true);

  // 检查是否需要显示
  useEffect(() => {
    if (!shouldShowWelcome()) {
      setVisible(false);
      return;
    }

    // 检查splash是否已禁用，如果禁用则直接显示
    if (isSplashDisabled()) {
      setStage('hello');
      return;
    }

    // 监听splash完成事件
    const handleSplashComplete = () => {
      console.log('[WelcomeScreen] Splash完成，开始显示欢迎动画');
      setStage('hello');
    };

    // 添加超时保护：如果3秒内没有收到事件，也显示（防止splash被禁用但设置未保存的情况）
    const timeoutId = setTimeout(() => {
      console.log('[WelcomeScreen] 超时，直接显示欢迎动画');
      setStage('hello');
    }, 4000);

    window.addEventListener('splash:complete', handleSplashComplete);

    return () => {
      window.removeEventListener('splash:complete', handleSplashComplete);
      clearTimeout(timeoutId);
    };
  }, []);

  const handleHelloComplete = useCallback(() => {
    setStage('welcome');
  }, []);

  const handleWelcomeComplete = useCallback(() => {
    setStage('features');
  }, []);

  const handleFeaturesComplete = useCallback(() => {
    markWelcomeShown();
    setStage('hidden');
    setVisible(false);
  }, []);

  if (!visible || stage === 'waiting' || stage === 'hidden') return null;

  return (
    <>
      {stage === 'hello' && <HelloAnimation onComplete={handleHelloComplete} />}
      {stage === 'welcome' && <WelcomeAnimation onComplete={handleWelcomeComplete} />}
      {stage === 'features' && <FeaturesAnimation onComplete={handleFeaturesComplete} />}
    </>
  );
}
