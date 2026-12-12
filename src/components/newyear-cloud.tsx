'use client';

import { useState, useEffect } from 'react';

interface NewYearCloudProps {
  className?: string;
  position?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
}

export default function NewYearCloud({ className = '', position = 'top-left' }: NewYearCloudProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  const getPositionStyles = () => {
    switch (position) {
      case 'top-left':
        return 'top-20 left-10';
      case 'top-right':
        return 'top-20 right-10';
      case 'bottom-left':
        return 'bottom-20 left-10';
      case 'bottom-right':
        return 'bottom-20 right-10';
      default:
        return 'top-20 left-10';
    }
  };

  const getAnimationDelay = () => {
    switch (position) {
      case 'top-left':
        return '0s';
      case 'top-right':
        return '2s';
      case 'bottom-left':
        return '4s';
      case 'bottom-right':
        return '6s';
      default:
        return '0s';
    }
  };

  return (
    <div
      className={`fixed pointer-events-none ${getPositionStyles()} ${className}`}
      style={{
        animation: `cloudFloat 8s ease-in-out infinite`,
        animationDelay: getAnimationDelay(),
        zIndex: 44,
      }}
    >
      <style>{`
        @keyframes cloudFloat {
          0%, 100% {
            transform: translateY(0) translateX(0);
            opacity: 0.8;
          }
          25% {
            transform: translateY(-15px) translateX(10px);
            opacity: 1;
          }
          50% {
            transform: translateY(-10px) translateX(-5px);
            opacity: 0.9;
          }
          75% {
            transform: translateY(-20px) translateX(5px);
            opacity: 1;
          }
        }
      `}</style>
      <svg
        className="w-24 h-16 sm:w-32 sm:h-20 md:w-40 md:h-24"
        viewBox="0 0 200 120"
        style={{
          filter: 'drop-shadow(2px 4px 8px rgba(0, 0, 0, 0.15))',
        }}
      >
        <defs>
          <linearGradient id="cloudGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" style={{ stopColor: '#FF6B6B', stopOpacity: 0.9 }} />
            <stop offset="50%" style={{ stopColor: '#FF8E53', stopOpacity: 0.8 }} />
            <stop offset="100%" style={{ stopColor: '#FFD93D', stopOpacity: 0.7 }} />
          </linearGradient>
          <linearGradient id="cloudStroke" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" style={{ stopColor: '#FFD700', stopOpacity: 0.8 }} />
            <stop offset="100%" style={{ stopColor: '#FFA500', stopOpacity: 0.6 }} />
          </linearGradient>
        </defs>

        {/* 祥云主体 */}
        <g fill="url(#cloudGradient)" stroke="url(#cloudStroke)" strokeWidth="2">
          {/* 主云朵 */}
          <ellipse cx="60" cy="70" rx="45" ry="30" />
          <ellipse cx="100" cy="55" rx="50" ry="35" />
          <ellipse cx="140" cy="70" rx="45" ry="30" />
          <ellipse cx="80" cy="85" rx="35" ry="25" />
          <ellipse cx="120" cy="85" rx="35" ry="25" />
          {/* 小云朵装饰 */}
          <ellipse cx="50" cy="55" rx="25" ry="18" />
          <ellipse cx="150" cy="55" rx="25" ry="18" />
        </g>

        {/* 金色装饰点 */}
        <circle cx="70" cy="50" r="4" fill="#FFD700" opacity="0.8">
          <animate
            attributeName="r"
            values="4;5;4"
            dur="2s"
            repeatCount="indefinite"
          />
        </circle>
        <circle cx="130" cy="50" r="3" fill="#FFD700" opacity="0.8">
          <animate
            attributeName="r"
            values="3;4;3"
            dur="2.5s"
            repeatCount="indefinite"
          />
        </circle>
        <circle cx="100" cy="70" r="3.5" fill="#FFD700" opacity="0.8">
          <animate
            attributeName="r"
            values="3.5;4.5;3.5"
            dur="3s"
            repeatCount="indefinite"
          />
        </circle>
      </svg>
    </div>
  );
}
