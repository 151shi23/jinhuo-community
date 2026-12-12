'use client';

import { useState, useEffect } from 'react';
import { getNewYearThemeConfig } from '@/lib/newyear-theme';

interface ActivityButtonProps {
  onClick?: () => void;
  className?: string;
}

export default function ActivityButton({ onClick, className = '' }: ActivityButtonProps) {
  const [themeConfig, setThemeConfig] = useState(getNewYearThemeConfig());
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setThemeConfig(getNewYearThemeConfig());
  }, []);

  const iconColor = themeConfig.isActive ? '#D32F2F' : '#7B1FA2';
  const borderColor = themeConfig.isActive ? '#FFD700' : '#9C27B0';
  const bgColor = themeConfig.isActive ? '#FFF8E1' : '#F3E5F5';
  const hoverGradient = themeConfig.isActive
    ? 'from-red-400/30 to-orange-400/30'
    : 'from-blue-400/30 to-purple-400/30';

  return (
    <div className={`fixed bottom-10 left-10 z-40 ${className}`}>
      {/* 提示文字 */}
      <div className={`absolute -top-8 left-0 ${
        themeConfig.isActive
          ? 'bg-gradient-to-r from-red-600 to-orange-500'
          : 'bg-gradient-to-r from-blue-600 to-purple-500'
      } text-white text-xs px-3 py-1 rounded-full whitespace-nowrap opacity-0 hover:opacity-100 transition-opacity pointer-events-none`}>
        点击进入活动中心
      </div>

      {/* 活动按钮 */}
      <button
        className="relative w-16 h-16 sm:w-20 sm:h-20 cursor-pointer transition-transform hover:scale-110 active:scale-95 focus:outline-none shadow-lg hover:shadow-xl"
        onClick={onClick}
        title="点击进入活动中心"
      >
        <svg viewBox="0 0 1024 1024" className="w-full h-full">
          {/* 按钮外圈 */}
          <circle
            cx="512"
            cy="512"
            r="480"
            fill="none"
            stroke={borderColor}
            strokeWidth="40"
          />
          <circle
            cx="512"
            cy="512"
            r="440"
            fill={bgColor}
            stroke={borderColor}
            strokeWidth="30"
          />

          {/* 礼物盒图标 */}
          <path
            d="M836.345598 257.721713l-28.427446 0c14.415314-24.441669 20.741393-47.75463 18.720364-69.379137-1.677199-18.098193-10.254551-43.982724-41.686425-64.611553-26.059516-17.143449-59.57177-21.348214-96.751554-12.059664-60.292178 15.137769-131.649366 67.180052-178.566932 130.073474C462.687386 178.852434 391.387503 126.809127 331.096349 111.671359c-37.210483-9.348925-70.751391-5.114484-96.807836 12.059664-31.404244 20.62883-39.983643 46.51336-41.659819 64.611553-2.02103 21.624507 4.246721 44.937468 18.720364 69.379137l-28.427446 0c-43.043329 0-78.073146 35.056424-78.073146 78.132498l0 100.636025c0 34.075073 22.474874 64.190975 54.991452 74.30431-3.090385 8.550747-4.708232 17.390066-4.708232 26.347065l0 301.923424c0 43.046399 35.069727 78.117149 78.117149 78.117149l552.85857 0c43.044352 0 78.05882-35.069727 78.05882-78.117149L864.166223 537.140587c0-9.014304-1.558495-17.882276-4.649903-26.376741 32.468482-10.169617 54.890144-40.285518 54.890144-74.274634l0-100.609419C914.405441 292.806789 879.390973 257.721713 836.345598 257.721713M786.10638 861.540931 537.426601 861.540931 537.426601 514.636037l248.680802 0c12.394285 0 22.445198 10.110265 22.445198 22.50455l0 301.923424C808.551578 851.459319 798.500665 861.540931 786.10638 861.540931M568.049039 257.721713c39.549761-45.61899 91.462085-81.468476 133.614114-92.043323 21.896706-5.487991 39.807634-3.985778 52.780087 4.565992 13.781888 9.055237 16.23373 17.129122 16.785292 23.227004 2.192945 22.35924-21.784142 52.504818-33.108049 64.250326L568.049039 257.721713zM858.763167 335.880817l0 100.609419c0 12.394285-10.024308 22.473851-22.417569 22.473851L537.426601 458.964086 537.426601 313.390593l298.918997 0C848.738859 313.390593 858.763167 323.488579 858.763167 335.880817M481.812979 514.636037l0 346.904894L233.24781 861.540931c-12.423961 0-22.477944-10.082636-22.477944-22.476921L210.769866 537.140587c0-12.394285 10.053983-22.50455 22.477944-22.50455L481.812979 514.636037zM248.039701 193.471386c0.547469-6.097882 3.03308-14.172791 16.756639-23.227004 12.882402-8.55177 30.794353-10.127661 52.809763-4.565992 41.917692 10.515494 93.773733 46.36805 133.410476 92.043323L281.088398 257.721713C270.948457 247.451812 245.81401 216.366839 248.039701 193.471386M160.445714 335.880817c0-12.391215 10.053983-22.490224 22.474874-22.490224l298.891368 0 0 145.573493L182.920588 458.964086c-12.420891 0-22.474874-10.079566-22.474874-22.473851L160.445714 335.880817z"
            fill={iconColor}
          />
        </svg>

        {/* 悬停光晕 */}
        <div className={`absolute -inset-1 bg-gradient-to-br ${hoverGradient} rounded-full blur-xl opacity-0 hover:opacity-100 transition-opacity`}></div>
      </button>
    </div>
  );
}
