'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { getActivityButtonConfig } from '@/lib/activities';
import { getNewYearThemeConfig } from '@/lib/newyear-theme';

interface NewYearDecorationProps {
  type: 'lantern-left' | 'lantern-right' | 'firework' | 'coins';
  className?: string;
  onOpenLive?: () => void; // 已废弃：保留用于向后兼容
  onOpenActivities?: () => void; // 新增：打开活动页面的回调
}

export default function NewYearDecoration({ type, className = '', onOpenLive, onOpenActivities }: NewYearDecorationProps) {
  const [themeConfig, setThemeConfig] = useState(getNewYearThemeConfig());
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setThemeConfig(getNewYearThemeConfig());
  }, []);

  if (!mounted) return null;
  if (type === 'lantern-left') {
    return (
      <div className={`fixed left-0 top-0 pointer-events-none ${className}`} style={{ marginTop: '10px', marginLeft: '-5px', zIndex: 46 }}>
        <svg
          className="newyear-lantern w-20 h-28 sm:w-28 sm:h-40 md:w-32 md:h-44"
          viewBox="0 0 100 160"
          style={{
            filter: 'drop-shadow(3px 6px 8px rgba(0, 0, 0, 0.4))',
            animation: 'lanternSwing 3s ease-in-out infinite',
            transformOrigin: 'top center',
          }}
        >
          <style>{`
            @keyframes lanternSwing {
              0%, 100% { transform: rotate(-3deg); }
              50% { transform: rotate(3deg); }
            }
            @keyframes lanternGlow {
              0%, 100% { filter: brightness(1); }
              50% { filter: brightness(1.2); }
            }
            @keyframes tasselSwing {
              0%, 100% { transform: rotate(-5deg); }
              50% { transform: rotate(5deg); }
            }
            .lantern-body {
              animation: lanternGlow 2s ease-in-out infinite;
            }
            .tassel {
              transform-origin: top center;
              animation: tasselSwing 2.5s ease-in-out infinite;
            }
          `}</style>
          {/* 灯笼主体 */}
          <defs>
            <radialGradient id="lanternGradientLeft" cx="30%" cy="30%" r="70%">
              <stop offset="0%" style={{ stopColor: '#FF6B35', stopOpacity: 1 }} />
              <stop offset="50%" style={{ stopColor: '#E63946', stopOpacity: 1 }} />
              <stop offset="100%" style={{ stopColor: '#9D0208', stopOpacity: 1 }} />
            </radialGradient>
            <linearGradient id="goldGradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" style={{ stopColor: '#FFD700', stopOpacity: 1 }} />
              <stop offset="100%" style={{ stopColor: '#FFA500', stopOpacity: 1 }} />
            </linearGradient>
          </defs>

          {/* 挂绳 */}
          <line x1="50" y1="0" x2="50" y2="15" stroke="#8B4513" strokeWidth="3" />

          {/* 灯笼顶部装饰 */}
          <rect x="28" y="12" width="44" height="10" fill="url(#goldGradient)" rx="2" />
          <rect x="30" y="15" width="40" height="4" fill="#DAA520" rx="1" />

          {/* 灯笼主体 */}
          <ellipse cx="50" cy="60" rx="40" ry="50" fill="url(#lanternGradientLeft)" className="lantern-body" />

          {/* 灯笼骨架 */}
          <ellipse cx="50" cy="60" rx="40" ry="50" fill="none" stroke="#8B4513" strokeWidth="2" />
          <line x1="50" y1="20" x2="50" y2="100" stroke="#8B4513" strokeWidth="2" />
          <line x1="28" y1="60" x2="72" y2="60" stroke="#8B4513" strokeWidth="1.5" />
          <ellipse cx="50" cy="60" rx="30" ry="38" fill="none" stroke="#8B4513" strokeWidth="1" />
          <ellipse cx="50" cy="60" rx="20" ry="25" fill="none" stroke="#8B4513" strokeWidth="1" />

          {/* 福 - 金色大字 */}
          <text
            x="50"
            y="68"
            fontSize="32"
            fontWeight="bold"
            fill="url(#goldGradient)"
            textAnchor="middle"
            fontFamily="'KaiTi', 'STKaiti', '楷体', serif"
            style={{ textShadow: '2px 2px 4px rgba(0,0,0,0.3)' }}
          >
            福
          </text>

          {/* 灯笼底部装饰 */}
          <rect x="23" y="105" width="54" height="10" fill="url(#goldGradient)" rx="2" />
          <rect x="25" y="108" width="50" height="4" fill="#DAA520" rx="1" />

          {/* 流苏 */}
          <g className="tassel">
            <line x1="50" y1="115" x2="50" y2="155" stroke="#FFD700" strokeWidth="2" />
            <circle cx="50" cy="158" r="4" fill="#FFD700" />
            <circle cx="46" cy="154" r="3" fill="#FFA500" />
            <circle cx="54" cy="154" r="3" fill="#FFA500" />
            <circle cx="44" cy="150" r="2.5" fill="#FFD700" />
            <circle cx="56" cy="150" r="2.5" fill="#FFD700" />
            <circle cx="42" cy="146" r="2" fill="#FFA500" />
            <circle cx="58" cy="146" r="2" fill="#FFA500" />
          </g>
        </svg>
      </div>
    );
  }

  if (type === 'lantern-right') {
    return (
      <div className={`fixed right-0 top-0 pointer-events-none ${className}`} style={{ marginTop: '10px', marginRight: '-5px', zIndex: 46 }}>
        <svg
          className="newyear-lantern w-20 h-28 sm:w-28 sm:h-40 md:w-32 md:h-44"
          viewBox="0 0 100 160"
          style={{
            filter: 'drop-shadow(3px 6px 8px rgba(0, 0, 0, 0.4))',
            animation: 'lanternSwingRight 3s ease-in-out infinite',
            animationDelay: '0.5s',
            transformOrigin: 'top center',
          }}
        >
          <style>{`
            @keyframes lanternSwingRight {
              0%, 100% { transform: rotate(3deg); }
              50% { transform: rotate(-3deg); }
            }
            @keyframes lanternGlow {
              0%, 100% { filter: brightness(1); }
              50% { filter: brightness(1.2); }
            }
            @keyframes tasselSwing {
              0%, 100% { transform: rotate(5deg); }
              50% { transform: rotate(-5deg); }
            }
            .lantern-body-right {
              animation: lanternGlow 2s ease-in-out infinite;
              animation-delay: 0.3s;
            }
            .tassel-right {
              transform-origin: top center;
              animation: tasselSwing 2.5s ease-in-out infinite;
              animation-delay: 0.3s;
            }
          `}</style>
          <defs>
            <radialGradient id="lanternGradientRight" cx="30%" cy="30%" r="70%">
              <stop offset="0%" style={{ stopColor: '#FF6B35', stopOpacity: 1 }} />
              <stop offset="50%" style={{ stopColor: '#E63946', stopOpacity: 1 }} />
              <stop offset="100%" style={{ stopColor: '#9D0208', stopOpacity: 1 }} />
            </radialGradient>
            <linearGradient id="goldGradient" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" style={{ stopColor: '#FFD700', stopOpacity: 1 }} />
              <stop offset="100%" style={{ stopColor: '#FFA500', stopOpacity: 1 }} />
            </linearGradient>
          </defs>

          {/* 挂绳 */}
          <line x1="50" y1="0" x2="50" y2="15" stroke="#8B4513" strokeWidth="3" />

          {/* 灯笼顶部装饰 */}
          <rect x="28" y="12" width="44" height="10" fill="url(#goldGradient)" rx="2" />
          <rect x="30" y="15" width="40" height="4" fill="#DAA520" rx="1" />

          {/* 灯笼主体 */}
          <ellipse cx="50" cy="60" rx="40" ry="50" fill="url(#lanternGradientRight)" className="lantern-body-right" />

          {/* 灯笼骨架 */}
          <ellipse cx="50" cy="60" rx="40" ry="50" fill="none" stroke="#8B4513" strokeWidth="2" />
          <line x1="50" y1="20" x2="50" y2="100" stroke="#8B4513" strokeWidth="2" />
          <line x1="28" y1="60" x2="72" y2="60" stroke="#8B4513" strokeWidth="1.5" />
          <ellipse cx="50" cy="60" rx="30" ry="38" fill="none" stroke="#8B4513" strokeWidth="1" />
          <ellipse cx="50" cy="60" rx="20" ry="25" fill="none" stroke="#8B4513" strokeWidth="1" />

          {/* 吉 - 金色大字 */}
          <text
            x="50"
            y="68"
            fontSize="32"
            fontWeight="bold"
            fill="url(#goldGradient)"
            textAnchor="middle"
            fontFamily="'KaiTi', 'STKaiti', '楷体', serif"
            style={{ textShadow: '2px 2px 4px rgba(0,0,0,0.3)' }}
          >
            吉
          </text>

          {/* 灯笼底部装饰 */}
          <rect x="23" y="105" width="54" height="10" fill="url(#goldGradient)" rx="2" />
          <rect x="25" y="108" width="50" height="4" fill="#DAA520" rx="1" />

          {/* 流苏 */}
          <g className="tassel-right">
            <line x1="50" y1="115" x2="50" y2="155" stroke="#FFD700" strokeWidth="2" />
            <circle cx="50" cy="158" r="4" fill="#FFD700" />
            <circle cx="46" cy="154" r="3" fill="#FFA500" />
            <circle cx="54" cy="154" r="3" fill="#FFA500" />
            <circle cx="44" cy="150" r="2.5" fill="#FFD700" />
            <circle cx="56" cy="150" r="2.5" fill="#FFD700" />
            <circle cx="42" cy="146" r="2" fill="#FFA500" />
            <circle cx="58" cy="146" r="2" fill="#FFA500" />
          </g>
        </svg>
      </div>
    );
  }

  if (type === 'firework') {
    return (
      <div className={`fixed top-20 right-10 pointer-events-none ${className}`} style={{ zIndex: 47 }}>
        <svg
          className="newyear-firework w-20 h-20 sm:w-32 sm:h-32"
          viewBox="0 0 100 100"
          style={{
            animationDelay: '0.5s',
          }}
        >
          {/* 烟花中心 */}
          <circle cx="50" cy="50" r="8" fill="#FFD700">
            <animate
              attributeName="r"
              values="8;12;8"
              dur="2s"
              repeatCount="indefinite"
            />
            <animate
              attributeName="opacity"
              values="1;0.5;1"
              dur="2s"
              repeatCount="indefinite"
            />
          </circle>

          {/* 烟花粒子 */}
          {[...Array(12)].map((_, i) => {
            const angle = (i * 30) * (Math.PI / 180);
            const x1 = 50 + Math.cos(angle) * 15;
            const y1 = 50 + Math.sin(angle) * 15;
            const x2 = 50 + Math.cos(angle) * 40;
            const y2 = 50 + Math.sin(angle) * 40;
            const colors = ['#FF5722', '#FFC107', '#D32F2F', '#FF8A65'];
            const color = colors[i % colors.length];

            return (
              <g key={i}>
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={color}
                  strokeWidth="3"
                  strokeLinecap="round"
                >
                  <animate
                    attributeName="strokeOpacity"
                    values="1;0.3;1"
                    dur="1.5s"
                    begin={`${i * 0.1}s`}
                    repeatCount="indefinite"
                  />
                </line>
                <circle cx={x2} cy={y2} r="4" fill={color}>
                  <animate
                    attributeName="r"
                    values="4;6;4"
                    dur="1.5s"
                    begin={`${i * 0.1}s`}
                    repeatCount="indefinite"
                  />
                  <animate
                    attributeName="opacity"
                    values="1;0.5;1"
                    dur="1.5s"
                    begin={`${i * 0.1}s`}
                    repeatCount="indefinite"
                  />
                </circle>
              </g>
            );
          })}
        </svg>
      </div>
    );
  }

  if (type === 'coins') {
    const buttonConfig = getActivityButtonConfig();
    const iconColor = themeConfig.isActive ? '#D32F2F' : '#7B1FA2';

    return (
      <div className={`fixed bottom-10 left-10 ${className}`} style={{ zIndex: 44 }}>
        {/* 提示文字 */}
        <div className={`absolute -top-8 left-0 ${themeConfig.isActive ? 'bg-gradient-to-r from-red-600 to-orange-500' : 'bg-gradient-to-r from-blue-600 to-purple-500'} text-white text-xs px-3 py-1 rounded-full whitespace-nowrap opacity-0 hover:opacity-100 transition-opacity pointer-events-none`}>
          点击进入活动中心
        </div>

        {/* 单个活动按钮 */}
        <button
          className="newyear-coin relative w-16 h-16 sm:w-20 sm:h-20 cursor-pointer transition-transform hover:scale-110 active:scale-95 focus:outline-none shadow-lg hover:shadow-xl"
          onClick={onOpenActivities || onOpenLive}
          title="点击进入活动中心"
        >
          <svg viewBox="0 0 1024 1024" className="w-full h-full">
            {/* 按钮外圈 */}
            <circle
              cx="512"
              cy="512"
              r="480"
              fill="none"
              stroke={themeConfig.isActive ? '#FFD700' : '#9C27B0'}
              strokeWidth="40"
            />
            <circle
              cx="512"
              cy="512"
              r="440"
              fill={themeConfig.isActive ? '#FFF8E1' : '#F3E5F5'}
              stroke={themeConfig.isActive ? '#FFC107' : '#9C27B0'}
              strokeWidth="30"
            />

            {/* 礼物盒图标 */}
            <path
              d="M836.345598 257.721713l-28.427446 0c14.415314-24.441669 20.741393-47.75463 18.720364-69.379137-1.677199-18.098193-10.254551-43.982724-41.686425-64.611553-26.059516-17.143449-59.57177-21.348214-96.751554-12.059664-60.292178 15.137769-131.649366 67.180052-178.566932 130.073474C462.687386 178.852434 391.387503 126.809127 331.096349 111.671359c-37.210483-9.348925-70.751391-5.114484-96.807836 12.059664-31.404244 20.62883-39.983643 46.51336-41.659819 64.611553-2.02103 21.624507 4.246721 44.937468 18.720364 69.379137l-28.427446 0c-43.043329 0-78.073146 35.056424-78.073146 78.132498l0 100.636025c0 34.075073 22.474874 64.190975 54.991452 74.30431-3.090385 8.550747-4.708232 17.390066-4.708232 26.347065l0 301.923424c0 43.046399 35.069727 78.117149 78.117149 78.117149l552.85857 0c43.044352 0 78.05882-35.069727 78.05882-78.117149L864.166223 537.140587c0-9.014304-1.558495-17.882276-4.649903-26.376741 32.468482-10.169617 54.890144-40.285518 54.890144-74.274634l0-100.609419C914.405441 292.806789 879.390973 257.721713 836.345598 257.721713M786.10638 861.540931 537.426601 861.540931 537.426601 514.636037l248.680802 0c12.394285 0 22.445198 10.110265 22.445198 22.50455l0 301.923424C808.551578 851.459319 798.500665 861.540931 786.10638 861.540931M568.049039 257.721713c39.549761-45.61899 91.462085-81.468476 133.614114-92.043323 21.896706-5.487991 39.807634-3.985778 52.780087 4.565992 13.781888 9.055237 16.23373 17.129122 16.785292 23.227004 2.192945 22.35924-21.784142 52.504818-33.108049 64.250326L568.049039 257.721713zM858.763167 335.880817l0 100.609419c0 12.394285-10.024308 22.473851-22.417569 22.473851L537.426601 458.964086 537.426601 313.390593l298.918997 0C848.738859 313.390593 858.763167 323.488579 858.763167 335.880817M481.812979 514.636037l0 346.904894L233.24781 861.540931c-12.423961 0-22.477944-10.082636-22.477944-22.476921L210.769866 537.140587c0-12.394285 10.053983-22.50455 22.477944-22.50455L481.812979 514.636037zM248.039701 193.471386c0.547469-6.097882 3.03308-14.172791 16.756639-23.227004 12.882402-8.55177 30.794353-10.127661 52.809763-4.565992 41.917692 10.515494 93.773733 46.36805 133.410476 92.043323L281.088398 257.721713C270.948457 247.451812 245.81401 216.366839 248.039701 193.471386M160.445714 335.880817c0-12.391215 10.053983-22.490224 22.474874-22.490224l298.891368 0 0 145.573493L182.920588 458.964086c-12.420891 0-22.474874-10.079566-22.474874-22.473851L160.445714 335.880817z"
              fill={iconColor}
            />
          </svg>

          {/* 悬停光晕 */}
          <div className={`absolute -inset-1 bg-gradient-to-br ${themeConfig.isActive ? 'from-red-400/30 to-orange-400/30' : 'from-blue-400/30 to-purple-400/30'} rounded-full blur-xl opacity-0 hover:opacity-100 transition-opacity`}></div>
        </button>
      </div>
    );
  }

  return null;
}
