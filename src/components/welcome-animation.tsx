'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';

const WELCOME_SHOWN_KEY = 'jinhuo_v2_welcome_shown';
const MAINTENANCE_CHECK_KEY = 'jinhuo_maintenance_skip';

interface Feature {
  icon: string;
  title: string;
  desc: string;
  color: string;
}

const features: Feature[] = [
  { icon: '🔥', title: '火币系统', desc: '观看广告赚取火币，兑换专属权益', color: '#ff6b35' },
  { icon: '📺', title: '视频广告', desc: '看视频领奖励，轻松获取火币', color: '#f72585' },
  { icon: '🎨', title: '主题商店', desc: '个性化装扮，打造专属风格', color: '#7209b7' },
  { icon: '⭐', title: '频道系统', desc: '创建专属频道，聚集志同道合', color: '#4361ee' },
  { icon: '🏆', title: '等级成长', desc: '签到升级，解锁更多特权', color: '#4cc9f0' },
  { icon: '💎', title: '贡献点体系', desc: '优质贡献获得奖励', color: '#06d6a0' },
];

interface WelcomeAnimationProps {
  show: boolean;
  onComplete: () => void;
}

// 火焰粒子组件
function FireParticle({ delay, size, left, duration }: { delay: number; size: number; left: number; duration: number }) {
  return (
    <div
      className="absolute bottom-0 pointer-events-none"
      style={{
        left: `${left}%`,
        width: `${size}px`,
        height: `${size}px`,
        background: `radial-gradient(circle, rgba(255,200,50,0.9) 0%, rgba(255,100,0,0.6) 50%, transparent 100%)`,
        borderRadius: '50%',
        filter: `blur(${size > 8 ? 2 : 1}px)`,
        animation: `fireRise ${duration}s ease-out ${delay}s infinite`,
        boxShadow: `0 0 ${size * 2}px rgba(255,150,0,0.8), 0 0 ${size * 4}px rgba(255,100,0,0.4)`,
      }}
    />
  );
}

// 能量波纹组件
function EnergyRing({ delay, size }: { delay: number; size: number }) {
  return (
    <div
      className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full pointer-events-none"
      style={{
        width: `${size}px`,
        height: `${size}px`,
        border: '2px solid rgba(255,120,50,0.6)',
        animation: `energyExpand 3s ease-out ${delay}s infinite`,
        boxShadow: '0 0 20px rgba(255,120,50,0.3), inset 0 0 20px rgba(255,120,50,0.1)',
      }}
    />
  );
}

// 闪烁星星组件
function Sparkle({ x, y, delay }: { x: number; y: number; delay: number }) {
  return (
    <div
      className="absolute pointer-events-none"
      style={{
        left: `${x}%`,
        top: `${y}%`,
        width: '4px',
        height: '4px',
        background: 'white',
        borderRadius: '50%',
        animation: `sparkle 2s ease-in-out ${delay}s infinite`,
        boxShadow: '0 0 6px #fff, 0 0 12px rgba(255,200,100,0.8)',
      }}
    />
  );
}

export default function WelcomeAnimation({ show, onComplete }: WelcomeAnimationProps) {
  const [phase, setPhase] = useState(0);
  const [currentFeature, setCurrentFeature] = useState(-1);
  const [isFading, setIsFading] = useState(false);
  const [showBurst, setShowBurst] = useState(false);

  // 生成随机粒子
  const particles = useMemo(() => 
    Array.from({ length: 40 }, (_, i) => ({
      id: i,
      delay: Math.random() * 3,
      size: Math.random() * 12 + 4,
      left: Math.random() * 100,
      duration: Math.random() * 2 + 2,
    })), []);

  // 生成星星
  const sparkles = useMemo(() =>
    Array.from({ length: 25 }, (_, i) => ({
      id: i,
      x: Math.random() * 100,
      y: Math.random() * 100,
      delay: Math.random() * 3,
    })), []);

  // 结束动画
  const endAnimation = useCallback(() => {
    markWelcomeShown();
    onComplete();
  }, [onComplete]);

  useEffect(() => {
    if (!show) return;
    
    // Phase 1: 爆发效果 + Logo显现 (1.5秒后)
    const timer1 = setTimeout(() => {
      setShowBurst(true);
    }, 500);

    const timer2 = setTimeout(() => {
      setPhase(1);
    }, 1200);

    // Phase 2: 开始展示特性 (2.5秒后)
    const timer3 = setTimeout(() => {
      setPhase(2);
      setCurrentFeature(0);
    }, 2500);

    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
    };
  }, [show]);

  // 逐个展示特性
  useEffect(() => {
    if (!show || phase !== 2) return;
    
    if (currentFeature >= 0 && currentFeature < features.length) {
      const timer = setTimeout(() => {
        setCurrentFeature(prev => prev + 1);
      }, 400);
      return () => clearTimeout(timer);
    } else if (currentFeature >= features.length) {
      // 所有特性展示完毕，准备结束
      const timer = setTimeout(() => {
        setIsFading(true);
        setTimeout(endAnimation, 1000);
      }, 800);
      return () => clearTimeout(timer);
    }
  }, [show, phase, currentFeature, endAnimation]);

  // 点击跳过
  const handleSkip = () => {
    setIsFading(true);
    setTimeout(endAnimation, 600);
  };

  if (!show) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden cursor-pointer"
      style={{
        background: 'radial-gradient(ellipse at center, #1a0a00 0%, #0a0a0a 50%, #000 100%)',
        opacity: isFading ? 0 : 1,
        transition: 'opacity 0.6s ease-out',
      }}
      onClick={handleSkip}
    >
      {/* 背景火焰粒子 */}
      <div className="absolute inset-0 overflow-hidden">
        {particles.map(p => (
          <FireParticle key={p.id} {...p} />
        ))}
      </div>

      {/* 星星闪烁 */}
      <div className="absolute inset-0">
        {sparkles.map(s => (
          <Sparkle key={s.id} {...s} />
        ))}
      </div>

      {/* 能量波纹 */}
      <EnergyRing delay={0} size={200} />
      <EnergyRing delay={0.5} size={300} />
      <EnergyRing delay={1} size={400} />

      {/* 中心爆发效果 */}
      {showBurst && (
        <div
          className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none"
          style={{
            width: '100vmax',
            height: '100vmax',
            background: 'radial-gradient(circle, rgba(255,150,50,0.4) 0%, rgba(255,100,0,0.1) 30%, transparent 60%)',
            animation: 'burstExpand 1.5s ease-out forwards',
          }}
        />
      )}

      {/* 主内容区域 */}
      <div className="relative z-10 flex flex-col items-center px-6 max-w-lg">
        {/* Logo 火焰图标 */}
        <div
          className="relative mb-6"
          style={{
            opacity: phase >= 1 ? 1 : 0,
            transform: phase >= 1 ? 'scale(1)' : 'scale(0.3)',
            transition: 'all 0.8s cubic-bezier(0.34, 1.56, 0.64, 1)',
          }}
        >
          {/* 外层光晕 */}
          <div
            className="absolute -inset-8 rounded-full"
            style={{
              background: 'radial-gradient(circle, rgba(255,120,50,0.3) 0%, transparent 70%)',
              animation: 'glowPulse 2s ease-in-out infinite',
            }}
          />
          {/* 火焰图标 */}
          <div
            className="text-7xl"
            style={{
              filter: 'drop-shadow(0 0 20px rgba(255,150,50,0.8)) drop-shadow(0 0 40px rgba(255,100,0,0.6))',
              animation: 'fireFloat 3s ease-in-out infinite',
            }}
          >
            🔥
          </div>
        </div>

        {/* 主标题 - 燃烧效果 */}
        <h1
          className="text-5xl font-black mb-4 tracking-widest"
          style={{
            opacity: phase >= 1 ? 1 : 0,
            transform: phase >= 1 ? 'translateY(0)' : 'translateY(30px)',
            transition: 'all 0.8s ease-out 0.2s',
          }}
        >
          {'烬火社区'.split('').map((char, i) => (
            <span
              key={i}
              className="inline-block"
              style={{
                background: 'linear-gradient(180deg, #fff 0%, #ffcc00 30%, #ff6600 60%, #ff3300 100%)',
                WebkitBackgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                filter: 'drop-shadow(0 0 10px rgba(255,150,50,0.8))',
                animation: `textBurn 2s ease-in-out ${i * 0.15}s infinite alternate`,
              }}
            >
              {char}
            </span>
          ))}
        </h1>

        {/* 版本标签 */}
        <div
          className="flex items-center gap-3 mb-6"
          style={{
            opacity: phase >= 1 ? 1 : 0,
            transform: phase >= 1 ? 'scale(1)' : 'scale(0.5)',
            transition: 'all 0.6s ease-out 0.4s',
          }}
        >
          <div className="h-px w-12 bg-gradient-to-r from-transparent via-orange-500 to-orange-500" />
          <span
            className="px-4 py-1.5 rounded-full text-sm font-bold tracking-wider"
            style={{
              background: 'linear-gradient(135deg, rgba(255,120,50,0.3) 0%, rgba(255,80,30,0.2) 100%)',
              border: '1px solid rgba(255,150,100,0.5)',
              color: '#ffaa66',
              boxShadow: '0 0 20px rgba(255,120,50,0.3), inset 0 0 10px rgba(255,150,100,0.1)',
            }}
          >
            v2.0
          </span>
          <div className="h-px w-12 bg-gradient-to-l from-transparent via-orange-500 to-orange-500" />
        </div>

        {/* 副标题 */}
        <p
          className="text-[#6b7280] text-sm tracking-wide mb-8"
          style={{
            opacity: phase >= 1 ? 1 : 0,
            transform: phase >= 1 ? 'translateY(0)' : 'translateY(20px)',
            transition: 'all 0.6s ease-out 0.6s',
          }}
        >
          全新升级 · 更多精彩等你探索
        </p>

        {/* 功能特性卡片 */}
        <div
          className="w-full grid grid-cols-2 gap-3"
          style={{
            opacity: phase >= 2 ? 1 : 0,
            transition: 'opacity 0.5s ease-out',
          }}
        >
          {features.slice(0, currentFeature + 1).map((feature, index) => (
            <div
              key={index}
              className="flex items-center gap-3 p-3.5 rounded-2xl backdrop-blur-md transition-all duration-300 hover:scale-105"
              style={{
                background: 'rgba(255,255,255,0.03)',
                border: `1px solid ${feature.color}30`,
                boxShadow: `0 0 20px ${feature.color}15, inset 0 0 20px ${feature.color}05`,
                opacity: index <= currentFeature ? 1 : 0,
                transform: index <= currentFeature ? 'translateX(0) scale(1)' : 'translateX(-30px) scale(0.8)',
                transition: 'all 0.5s cubic-bezier(0.34, 1.56, 0.64, 1)',
                transitionDelay: `${index * 0.05}s`,
              }}
            >
              <span
                className="text-2xl"
                style={{
                  filter: `drop-shadow(0 0 8px ${feature.color})`,
                }}
              >
                {feature.icon}
              </span>
              <div className="flex-1 min-w-0">
                <div
                  className="text-sm font-semibold truncate"
                  style={{ color: feature.color }}
                >
                  {feature.title}
                </div>
                <div className="text-[#9ca3af] text-xs truncate mt-0.5">
                  {feature.desc}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* 跳过提示 */}
        {phase >= 2 && (
          <div
            className="mt-8 text-[#9ca3af] text-xs tracking-wider"
            style={{
              animation: 'fadeInUp 0.5s ease-out',
            }}
          >
            点击任意位置跳过
          </div>
        )}
      </div>

      {/* 全局动画 */}
      <style jsx global>{`
        @keyframes fireRise {
          0% {
            transform: translateY(0) scale(1);
            opacity: 0;
          }
          10% {
            opacity: 1;
          }
          80% {
            opacity: 0.8;
          }
          100% {
            transform: translateY(-100vh) scale(0.3);
            opacity: 0;
          }
        }
        
        @keyframes energyExpand {
          0% {
            transform: translate(-50%, -50%) scale(0.5);
            opacity: 0.8;
          }
          100% {
            transform: translate(-50%, -50%) scale(2);
            opacity: 0;
          }
        }
        
        @keyframes sparkle {
          0%, 100% {
            opacity: 0;
            transform: scale(0.5);
          }
          50% {
            opacity: 1;
            transform: scale(1);
          }
        }
        
        @keyframes burstExpand {
          0% {
            transform: translate(-50%, -50%) scale(0);
            opacity: 1;
          }
          100% {
            transform: translate(-50%, -50%) scale(1);
            opacity: 0;
          }
        }
        
        @keyframes glowPulse {
          0%, 100% {
            transform: scale(1);
            opacity: 0.3;
          }
          50% {
            transform: scale(1.2);
            opacity: 0.5;
          }
        }
        
        @keyframes fireFloat {
          0%, 100% {
            transform: translateY(0) rotate(-2deg);
          }
          50% {
            transform: translateY(-8px) rotate(2deg);
          }
        }
        
        @keyframes textBurn {
          0% {
            filter: drop-shadow(0 0 10px rgba(255,150,50,0.8)) brightness(1);
          }
          100% {
            filter: drop-shadow(0 0 20px rgba(255,100,0,1)) brightness(1.2);
          }
        }
        
        @keyframes fadeInUp {
          0% {
            opacity: 0;
            transform: translateY(10px);
          }
          100% {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </div>
  );
}

// 检查是否需要显示欢迎动画
export function shouldShowWelcome(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return !localStorage.getItem(WELCOME_SHOWN_KEY);
  } catch {
    return false;
  }
}

// 标记欢迎动画已显示
export function markWelcomeShown(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(WELCOME_SHOWN_KEY, 'true');
  } catch {
    // localStorage might be full or disabled
  }
}
