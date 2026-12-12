'use client';

import { useEffect, useState } from 'react';

interface Petal {
  id: number;
  x: number;
  size: number;
  duration: number;
  delay: number;
  rotationSpeed: number;
  swayAmount: number;
  type: 'peach' | 'plum' | 'gold' | 'silver';
  color: string;
}

export default function NewYearFallingPetals() {
  const [petals, setPetals] = useState<Petal[]>([]);

  useEffect(() => {
    // 创建30个多样化的花瓣
    const newPetals: Petal[] = Array.from({ length: 30 }, (_, i) => {
      const type = ['peach', 'plum', 'gold', 'silver'][Math.floor(Math.random() * 4)] as Petal['type'];
      let color = '';
      switch (type) {
        case 'peach':
          color = `hsl(${350 + Math.random() * 20}, 80%, 60%)`; // 红粉色
          break;
        case 'plum':
          color = `hsl(${260 + Math.random() * 30}, 70%, 70%)`; // 紫色
          break;
        case 'gold':
          color = `hsl(${40 + Math.random() * 20}, 90%, 60%)`; // 金色
          break;
        case 'silver':
          color = `hsl(0, 0%, ${70 + Math.random() * 20}%)`; // 银白色
          break;
      }

      return {
        id: i,
        x: Math.random() * 100,
        size: Math.random() * 18 + 8,
        duration: Math.random() * 6 + 6,
        delay: Math.random() * 8,
        rotationSpeed: (Math.random() - 0.5) * 2,
        swayAmount: Math.random() * 50 + 20,
        type,
        color,
      };
    });
    setPetals(newPetals);
  }, []);

  if (petals.length === 0) return null;

  const getPetalShape = (petal: Petal) => {
    switch (petal.type) {
      case 'peach':
        // 桃花瓣形状
        return (
          <path
            d="M50 0 C25 0 15 25 15 45 C15 65 30 85 50 100 C70 85 85 65 85 45 C85 25 75 0 50 0 Z"
            fill={petal.color}
            opacity="0.85"
          />
        );
      case 'plum':
        // 梅花瓣形状（五瓣）
        return (
          <g fill={petal.color} opacity="0.8">
            {[...Array(5)].map((_, i) => {
              const angle = (i * 72) * (Math.PI / 180);
              const x = 50 + Math.cos(angle) * 25;
              const y = 50 + Math.sin(angle) * 25;
              return (
                <ellipse
                  key={i}
                  cx={50}
                  cy={50}
                  rx={12}
                  ry={20}
                  transform={`rotate(${i * 72} 50 50) translate(${Math.cos(angle) * 15} ${Math.sin(angle) * 15})`}
                />
              );
            })}
            <circle cx="50" cy="50" r="8" fill="#FFD700" />
          </g>
        );
      case 'gold':
      case 'silver':
        // 金币/银币形状
        return (
          <g>
            <circle cx="50" cy="50" r="40" fill={petal.color} opacity="0.9" />
            <circle cx="50" cy="50" r="35" fill="none" stroke={petal.type === 'gold' ? '#DAA520' : '#C0C0C0'} strokeWidth="3" />
            <text
              x="50"
              y="58"
              fontSize="32"
              fontWeight="bold"
              fill={petal.type === 'gold' ? '#B8860B' : '#808080'}
              textAnchor="middle"
              fontFamily="'SimKai', 'KaiTi', serif"
            >
              财
            </text>
          </g>
        );
      default:
        return null;
    }
  };

  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden" style={{ zIndex: 43 }}>
      {petals.map((petal) => (
        <div
          key={petal.id}
          className="absolute"
          style={{
            left: `${petal.x}%`,
            top: '-50px',
            width: `${petal.size}px`,
            height: `${petal.size}px`,
            animation: `falling${petal.id} ${petal.duration}s ease-in-out ${petal.delay}s infinite, swaying${petal.id} ${petal.duration * 0.6}s ease-in-out ${petal.delay}s infinite`,
          }}
        >
          <style>{`
            @keyframes falling${petal.id} {
              0% {
                transform: translateY(-50px) rotate(0deg) translateX(0);
                opacity: 0;
              }
              10% {
                opacity: 1;
              }
              90% {
                opacity: 1;
              }
              100% {
                transform: translateY(110vh) rotate(${petal.rotationSpeed * 360}deg) translateX(${petal.swayAmount}px);
                opacity: 0;
              }
            }
            @keyframes swaying${petal.id} {
              0%, 100% {
                transform: translateX(0);
              }
              25% {
                transform: translateX(${petal.swayAmount * 0.3}px);
              }
              50% {
                transform: translateX(${-petal.swayAmount * 0.3}px);
              }
              75% {
                transform: translateX(${petal.swayAmount * 0.2}px);
              }
            }
          `}</style>
          <svg
            viewBox="0 0 100 100"
            className="w-full h-full"
            style={{
              filter: 'drop-shadow(0 3px 6px rgba(0, 0, 0, 0.15))',
            }}
          >
            {getPetalShape(petal)}
          </svg>
        </div>
      ))}
    </div>
  );
}
