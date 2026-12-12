'use client';

import { useState, useEffect } from 'react';

interface NewYearFirecrackersProps {
  className?: string;
  position?: 'left' | 'right';
}

export default function NewYearFirecrackers({ className = '', position = 'left' }: NewYearFirecrackersProps) {
  const [mounted, setMounted] = useState(false);
  const [sparkles, setSparkles] = useState<Array<{ id: number; x: number; y: number; delay: number }>>([]);

  useEffect(() => {
    setMounted(true);
    // 创建火花效果
    const newSparkles = Array.from({ length: 8 }, (_, i) => ({
      id: i,
      x: Math.random() * 100,
      y: Math.random() * 100,
      delay: Math.random() * 2,
    }));
    setSparkles(newSparkles);
  }, []);

  if (!mounted) return null;

  const getPositionStyles = () => {
    switch (position) {
      case 'left':
        return 'left-4 top-40';
      case 'right':
        return 'right-4 top-40';
      default:
        return 'left-4 top-40';
    }
  };

  const getDirection = () => {
    switch (position) {
      case 'left':
        return -1;
      case 'right':
        return 1;
      default:
        return -1;
    }
  };

  const direction = getDirection();

  return (
    <div className={`fixed pointer-events-none ${getPositionStyles()} ${className}`} style={{ zIndex: 45 }}>
      <style>{`
        @keyframes firecrackerShake {
          0%, 100% { transform: translateX(0) rotate(0deg); }
          10% { transform: translateX(${direction * 2}px) rotate(${direction * 1}deg); }
          20% { transform: translateX(${direction * -2}px) rotate(${direction * -1}deg); }
          30% { transform: translateX(${direction * 1}px) rotate(${direction * 0.5}deg); }
          40% { transform: translateX(${direction * -1}px) rotate(${direction * -0.5}deg); }
          50% { transform: translateX(0) rotate(0deg); }
        }
        @keyframes sparkle {
          0%, 100% { opacity: 0; transform: scale(0); }
          50% { opacity: 1; transform: scale(1); }
        }
        .firecrackers-container {
          animation: firecrackerShake 3s ease-in-out infinite;
        }
      `}</style>

      <svg
        className="firecrackers-container w-16 h-48 sm:w-20 sm:h-56"
        viewBox="0 0 80 240"
        style={{
          filter: 'drop-shadow(2px 4px 6px rgba(0, 0, 0, 0.3))',
        }}
      >
        <defs>
          <linearGradient id="firecrackerRed" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" style={{ stopColor: '#E63946', stopOpacity: 1 }} />
            <stop offset="50%" style={{ stopColor: '#FF6B6B', stopOpacity: 1 }} />
            <stop offset="100%" style={{ stopColor: '#E63946', stopOpacity: 1 }} />
          </linearGradient>
          <linearGradient id="firecrackerGold" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" style={{ stopColor: '#FFD700', stopOpacity: 1 }} />
            <stop offset="100%" style={{ stopColor: '#FFA500', stopOpacity: 1 }} />
          </linearGradient>
        </defs>

        {/* 鞭炮绳索 */}
        <line x1="40" y1="0" x2="40" y2="230" stroke="#8B4513" strokeWidth="3" />

        {/* 鞭炮串 */}
        {[0, 1, 2, 3, 4, 5].map((i) => {
          const yOffset = 20 + i * 35;
          const xOffset = Math.sin(i * 0.5) * 5;
          return (
            <g key={i} transform={`translate(${xOffset}, ${yOffset})`}>
              {/* 鞭炮主体 */}
              <rect
                x="15"
                y="0"
                width="50"
                height="25"
                fill="url(#firecrackerRed)"
                stroke="#D32F2F"
                strokeWidth="1"
                rx="3"
              />
              {/* 金色装饰线 */}
              <rect
                x="15"
                y="10"
                width="50"
                height="2"
                fill="url(#firecrackerGold)"
              />
              <rect
                x="15"
                y="20"
                width="50"
                height="2"
                fill="url(#firecrackerGold)"
              />
              {/* 引信 */}
              <rect
                x="38"
                y="-8"
                width="4"
                height="8"
                fill="#8B4513"
              />
              {/* 引信头 */}
              <circle
                cx="40"
                cy="-10"
                r="3"
                fill="#FFD700"
              >
                <animate
                  attributeName="opacity"
                  values="0.5;1;0.5"
                  dur="0.5s"
                  repeatCount="indefinite"
                />
              </circle>
            </g>
          );
        })}

        {/* 底部鞭炮 */}
        <g transform="translate(20, 230)">
          <rect
            x="0"
            y="0"
            width="40"
            height="30"
            fill="url(#firecrackerRed)"
            stroke="#D32F2F"
            strokeWidth="1"
            rx="3"
          />
          <rect
            x="0"
            y="12"
            width="40"
            height="2"
            fill="url(#firecrackerGold)"
          />
          <rect
            x="0"
            y="24"
            width="40"
            height="2"
            fill="url(#firecrackerGold)"
          />
          {/* 引信 */}
          <rect
            x="18"
            y="-10"
            width="4"
            height="10"
            fill="#8B4513"
          />
          <circle
            cx="20"
            cy="-12"
            r="4"
            fill="#FFD700"
          >
            <animate
              attributeName="opacity"
              values="0.5;1;0.5"
              dur="0.4s"
              repeatCount="indefinite"
            />
          </circle>
        </g>

        {/* 火花效果 */}
        {sparkles.map((sparkle) => (
          <circle
            key={sparkle.id}
            cx={sparkle.x}
            cy={sparkle.y}
            r="2"
            fill="#FFD700"
            style={{
              animation: `sparkle 0.6s ease-in-out infinite`,
              animationDelay: `${sparkle.delay}s`,
            }}
          />
        ))}
      </svg>

      {/* 爆炸闪光效果 */}
      <div
        className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2"
        style={{
          animation: 'sparkle 1s ease-in-out infinite',
        }}
      >
        <svg
          className="w-32 h-32"
          viewBox="0 0 100 100"
          style={{ opacity: 0.6 }}
        >
          {[...Array(6)].map((_, i) => {
            const angle = (i * 60) * (Math.PI / 180);
            const x1 = 50 + Math.cos(angle) * 10;
            const y1 = 50 + Math.sin(angle) * 10;
            const x2 = 50 + Math.cos(angle) * 40;
            const y2 = 50 + Math.sin(angle) * 40;
            const colors = ['#FFD700', '#FF6B6B', '#FFA500', '#FF4500'];
            const color = colors[i % colors.length];

            return (
              <line
                key={i}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={color}
                strokeWidth="2"
                strokeLinecap="round"
                opacity="0.8"
              >
                <animate
                  attributeName="strokeOpacity"
                  values="0.3;1;0.3"
                  dur="0.8s"
                  begin={`${i * 0.1}s`}
                  repeatCount="indefinite"
                />
              </line>
            );
          })}
        </svg>
      </div>
    </div>
  );
}
